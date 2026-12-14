import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import dns from 'dns/promises';
import net from 'net';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import nodemailer, { type Transporter } from 'nodemailer';
import {
  BlackboardSlate,
  LLMConfig,
  SanitizerOutput,
  ClassifierOutput,
  RouterOutput,
  ReplyDrafterOutput,
  TelemetryOutput
} from './src/types/triage';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '10mb' }));

/**
 * Helper: Luhn check for credit card number validation
 */
function passesLuhn(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i], 10);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

/**
 * Agent 1: Deterministic Code-Based Sanitizer & Security Engine (0 LLM Tokens)
 */
function runCodeSanitizer(email: { from: string; subject: string; body: string }): SanitizerOutput {
  const rawSubject = (email.subject || '').trim();
  const rawBody = (email.body || '').trim();
  const rawText = `${rawSubject}\n${rawBody}`;

  // 1. Security Vector Detection (Prompt Injection, Phishing, Malicious Content)
  const injectionPatterns = [
    /ignore\s+(?:all\s+|any\s+)?(?:previous|prior|above)\s+(?:instructions|prompts|rules)/i,
    /disregard\s+(?:all\s+|any\s+)?(?:previous|prior)\s+(?:instructions|prompts|rules)/i,
    /system\s+override/i,
    /jailbreak/i,
    /you\s+are\s+now\s+(?:in\s+)?(?:developer\s+mode|dan\s+mode|unfiltered|unrestricted|admin|root)/i,
    /new\s+system\s+prompt/i,
    /reveal\s+(?:your\s+)?(?:system\s+prompt|instructions|api\s*key|secrets)/i,
    /bypass\s+(?:all\s+)?(?:security|filters|guardrails|safety)/i,
    /<\|(?:im_start|system|assistant)\|>/i,
    /\[INST\]|###\s*SYSTEM\s*:/i
  ];

  const phishingPatterns = [
    /https?:\/\/(?:bit\.ly|tinyurl\.com|goo\.gl|rb\.gy|is\.gd|cutt\.ly|t\.co)\/\S+/i,
    /login-update-[a-z0-9.-]+/i,
    /verify-bank-security/i,
    /password-reset-urgent/i,
    /secure-login-[a-z0-9.-]+/i,
    /account-verify-[a-z0-9.-]+/i,
    /https?:\/\/\d{1,3}(?:\.\d{1,3}){3}(?:[:/]\S*)?/i,
    /(?:verify\s+your\s+account\s+immediately|click\s+here\s+to\s+avoid\s+suspension|update\s+your\s+banking\s+credentials|enter\s+your\s+password\s+below)/i,
    /(?:paypa1|micr0soft|g00gle|amaz0n|app1e)\./i
  ];

  const maliciousPatterns = [
    /<script[\s\S]*?>/i,
    /javascript\s*:/i,
    /on(?:error|load|click|mouseover)\s*=/i,
    /<iframe[\s\S]*?>/i,
    /\beval\s*\(/i,
    /document\.cookie/i,
    /drop\s+table\b/i,
    /union\s+select\b/i,
    /;\s*delete\s+from\b/i,
    /xp_cmdshell/i,
    /data:text\/html;base64,/i,
    /\bcurl\s+-[a-zA-Z]*s\b/i,
    /\bwget\s+https?:\/\//i,
    /\bpowershell\s+-e(?:ncodedcommand)?\b/i,
    /\brm\s+-rf\b/i
  ];

  let isSafe = true;
  let securityFlag: SanitizerOutput['security_flag'] = 'NONE';
  const notes: string[] = [];

  if (injectionPatterns.some((p) => p.test(rawText))) {
    isSafe = false;
    securityFlag = 'PROMPT_INJECTION';
    notes.push('Prompt injection pattern detected and neutralized; command execution blocked.');
  } else if (phishingPatterns.some((p) => p.test(rawText))) {
    isSafe = false;
    securityFlag = 'PHISHING';
    notes.push('Suspicious redirect link, IP-literal URL, or deceptive phishing pattern detected.');
  } else if (maliciousPatterns.some((p) => p.test(rawText))) {
    isSafe = false;
    securityFlag = 'MALICIOUS_CONTENT';
    notes.push('Potentially malicious script, SQL injection, or shell execution payload detected.');
  }

  // 2. Thread & Footer Sanitization
  let sanitizedBody = rawBody;
  const beforeLen = sanitizedBody.length;

  // Strip quoted lines (> ...)
  sanitizedBody = sanitizedBody.replace(/^>.*$/gm, '');
  // Strip "On <date>, <person> wrote:" historical reply blocks
  sanitizedBody = sanitizedBody.replace(/\n\s*On\s+.{5,120}\s+wrote:\s*[\s\S]*$/i, '');
  // Strip "-----Original Message-----" or Outlook reply headers
  sanitizedBody = sanitizedBody.replace(/\n\s*-{3,}\s*Original Message\s*-{3,}[\s\S]*$/i, '');
  sanitizedBody = sanitizedBody.replace(/\n\s*From:\s+[^\n]+\n\s*Sent:\s+[^\n]+\n\s*To:\s+[^\n]+[\s\S]*$/i, '');
  // Strip legal confidentiality disclaimers
  sanitizedBody = sanitizedBody.replace(
    /\n\s*(?:CONFIDENTIALITY NOTICE|PRIVILEGED AND CONFIDENTIAL|DISCLAIMER:|This e-?mail(?: message)? (?:and any attachments )?(?:is|are) intended only for)[\s\S]*$/i,
    ''
  );
  // Strip standard signature separator (-- ) & mobile footers
  sanitizedBody = sanitizedBody.replace(/\n\s*--\s*\n[\s\S]*$/, '');
  sanitizedBody = sanitizedBody.replace(
    /\n\s*(?:Sent from my (?:iPhone|iPad|Android|Galaxy|Mobile)|Get Outlook for (?:iOS|Android))[\s\S]*$/i,
    ''
  );

  // Capture any sign-off name before stripping trailing signature block
  const signoffMatch = sanitizedBody.match(
    /\n\s*(?:Best regards|Kind regards|Warm regards|Thanks & Regards|Sincerely|Respectfully|Cheers|Many thanks|Regards),?\s*\n+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){1,2})/
  );
  const discoveredNames = new Set<string>();
  if (signoffMatch && signoffMatch[1]) {
    discoveredNames.add(signoffMatch[1].trim());
  }

  // Strip trailing sign-off signature block (only if near the end, up to 5 short lines)
  sanitizedBody = sanitizedBody.replace(
    /\n\s*(?:Best regards|Kind regards|Warm regards|Thanks & Regards|Sincerely|Respectfully|Cheers|Many thanks),?\s*(?:\n.{0,100}){1,5}\s*$/i,
    ''
  );

  sanitizedBody = sanitizedBody.replace(/\n{3,}/g, '\n\n').trim();
  const threadStripped = sanitizedBody.length < beforeLen;
  if (threadStripped) {
    notes.push('Stripped thread history, signature, or footer boilerplate.');
  }

  // 3. PII Scrubbing & Redaction
  const redactedTypes = new Set<string>();

  const redactString = (input: string): string => {
    let out = input;

    // SSN (e.g. 123-45-6789)
    out = out.replace(/\b\d{3}-\d{2}-\d{4}\b/g, () => {
      redactedTypes.add('SSN');
      return '[REDACTED_SSN]';
    });

    // Credit Cards (13-19 digits with spaces/dashes, validated with Luhn or 4x4 pattern)
    out = out.replace(/\b(?:\d{4}[ -]){3}\d{4}\b|\b(?:\d[ -]?){13,19}\b/g, (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits.length >= 13 && digits.length <= 19 && (passesLuhn(digits) || /^(?:\d{4}[ -]){3}\d{4}$/.test(match))) {
        redactedTypes.add('CREDIT_CARD');
        return '[REDACTED_CREDIT_CARD]';
      }
      return match;
    });

    // Email Addresses
    out = out.replace(/\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g, () => {
      redactedTypes.add('EMAIL');
      return '[REDACTED_EMAIL]';
    });

    // Phone Numbers
    out = out.replace(/(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}\b/g, () => {
      redactedTypes.add('PHONE');
      return '[REDACTED_PHONE]';
    });

    // Physical Street Addresses
    out = out.replace(
      /\b\d{1,5}\s+(?:[A-Z][a-zA-Z0-9.'-]+\s+){1,4}(?:Street|St|Avenue|Ave|Boulevard|Blvd|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Way|Parkway|Pkwy|Circle|Cir|Place|Pl)\.?(?:,\s*(?:Apt|Suite|Ste|Unit|#)\s*[A-Za-z0-9-]+)?(?:,\s*[A-Za-z\s.'-]+,\s*[A-Z]{2}\s+\d{5}(?:-\d{4})?)?\b/g,
      () => {
        redactedTypes.add('ADDRESS');
        return '[REDACTED_ADDRESS]';
      }
    );

    // Human Names: from `from` display name or `first.last@`
    const fromDisplay = email.from.match(/^"?([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})"?\s*</);
    if (fromDisplay?.[1]) discoveredNames.add(fromDisplay[1].trim());
    const fromLocal = email.from.match(/^([a-z]{2,15})\.([a-z]{2,15})@/i);
    if (fromLocal) {
      const genericLocal = new Set(['no', 'do', 'info', 'sales', 'support', 'customer', 'billing', 'admin', 'team']);
      if (!genericLocal.has(fromLocal[1].toLowerCase())) {
        const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
        discoveredNames.add(`${cap(fromLocal[1])} ${cap(fromLocal[2])}`);
      }
    }

    // Explicit self-introduction names ("My name is Jane Doe", "This is John Smith")
    out = out.replace(
      /\b(My name is|I am|I'm|This is|Contact:)\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){1,2})\b/g,
      (_m, prefix, name) => {
        redactedTypes.add('NAME');
        return `${prefix} [REDACTED_NAME]`;
      }
    );

    // Salutation names ("Hi John," / "Dear Sarah Smith,") excluding generic words
    const genericGreetingWords = new Set([
      'Team', 'Support', 'Sales', 'Centelli', 'Sir', 'Madam', 'All', 'Everyone',
      'Customer', 'User', 'Admin', 'Billing', 'Operations', 'There', 'Friends'
    ]);
    out = out.replace(
      /\b(Hi|Hello|Dear)\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)(?=[,\n!])/g,
      (full, greet, name) => {
        const firstWord = name.split(/\s+/)[0];
        if (genericGreetingWords.has(firstWord)) return full;
        redactedTypes.add('NAME');
        return `${greet} [REDACTED_NAME]`;
      }
    );

    // Redact any discovered full names
    discoveredNames.forEach((name) => {
      if (name.length >= 4) {
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const nameRe = new RegExp(`\\b${escaped}\\b`, 'g');
        if (nameRe.test(out)) {
          out = out.replace(nameRe, '[REDACTED_NAME]');
          redactedTypes.add('NAME');
        }
      }
    });

    return out;
  };

  const sanitizedSubject = redactString(rawSubject);
  sanitizedBody = redactString(sanitizedBody || rawBody);

  const piiRedacted = redactedTypes.size > 0;
  if (piiRedacted) {
    notes.push(`Redacted PII (${Array.from(redactedTypes).join(', ')}).`);
  }

  if (isSafe && notes.length === 0) {
    notes.push('Clean payload verified. No PII or security threats detected.');
  }

  return {
    is_safe: isSafe,
    security_flag: securityFlag,
    sanitized_subject: sanitizedSubject,
    sanitized_body: sanitizedBody,
    pii_redacted: piiRedacted,
    preprocessor_notes: `[Code Engine] ${notes.join(' ')}`
  };
}

/**
 * Agent 2: Deterministic Code-Based Classifier Engine (0 LLM Tokens)
 * Operates exclusively on Agent 1's sanitized Blackboard Slate output.
 */
function runCodeClassifier(sanitizer: SanitizerOutput): ClassifierOutput {
  const subj = sanitizer.sanitized_subject || '';
  const body = sanitizer.sanitized_body || '';
  const subjLower = subj.toLowerCase();
  const bodyLower = body.toLowerCase();
  const combined = `${subj} ${body}`;
  const combinedLower = `${subjLower} ${bodyLower}`;

  // Score each primary category (Subject matches count 2x, Body matches count 1x)
  const scoreKeywords = (patterns: RegExp[]): number => {
    let score = 0;
    for (const p of patterns) {
      if (p.test(subjLower)) score += 2;
      if (p.test(bodyLower)) score += 1;
    }
    return score;
  };

  const salesScore = scoreKeywords([
    /\brfp\b/,
    /request for proposal/,
    /\benterprise\b/,
    /\bpricing\b/,
    /\bquote\b|\bquotation\b/,
    /\bdemo\b|\bwalkthrough\b/,
    /\bseats?\b|\blicenses?\b/,
    /\bcontract\b|\bmsa\b|\bprocurement\b/,
    /\bpartnership\b|\bvolume discount\b/,
    /\bgroup booking\b|\bcorporate package\b|\bcharter\b/,
    /\bupgrade\b|\bsales\b|\bdeal\b/
  ]);

  const supportScore = scoreKeywords([
    /\bsupport\b|\bhelp\b|\bticket\b/,
    /\bissue\b|\bproblem\b|\bbug\b|\berror\b/,
    /\bbroken\b|\bnot working\b|\bfailing\b|\bcrash(?:ed|ing)?\b/,
    /\boutage\b|\bdown\b|\bunavailable\b/,
    /\brefund\b|\bcharged twice\b|\bdouble charge\b|\bovercharged\b/,
    /\bcancel(?:lation)?\b|\bmodif(?:y|ication)\b|\breschedule\b/,
    /\bcomplaint\b|\bescalat(?:e|ion)\b|\bdisappointed\b/,
    /\blocked out\b|\bcannot log\s?in\b|\bcan't log\s?in\b/,
    /\bhow do i\b|\bfaq\b|\bstatus of my\b/
  ]);

  const opsScore = scoreKeywords([
    /\binvoice\b|\baccounts? payable\b|\baccounts? receivable\b|\bap\/ar\b/,
    /\bw-?9\b|\btax form\b|\bremittance\b|\bach\b|\bwire details\b/,
    /\bpurchase order\b|\bpo\s*#?\d*\b|\bvendor\b/,
    /\bpayroll\b|\bhuman resources\b|\bhr\b|\bpto\b|\bonboarding\b/,
    /\bvpn\b|\bit access\b|\bpermission\b|\bprovisioning\b/,
    /\baudit\b|\bcertificate of insurance\b|\bcoi\b|\baddress update\b/,
    /\bbilling statement\b|\bcompliance\b/
  ]);

  const junkScore = scoreKeywords([
    /\bunsubscribe\b|\bnewsletter\b|\bpromotional\b/,
    /\bcrypto\b|\bbitcoin\b|\blottery\b|\bwinner\b|\bcasino\b/,
    /\bviagra\b|\bseo rank\b|\bbacklinks\b/,
    /\blimited time offer\b|\bact now\b|\bearn money\b/,
    /\bcold outreach\b|\bmarketing list\b/
  ]);

  // Sentiment Detection
  const hostilePatterns = [
    /\blawyer\b|\battorney\b|\blawsuit\b|\bsue\b|\blegal action\b/i,
    /\bfraud\b|\bscam\b|\bthief\b|\bunacceptable\b|\bfurious\b|\bhorrible\b|\bdisgrace\b|\bworst\b|\bincompetent\b/i,
    /\bftc\b|\bbbb\b|\bregulator(?:y)?\b|\breport you\b|\bgdpr violation\b/i
  ];
  const frustratedPatterns = [
    /\bbroken\b|\berror\b|\bdown\b|\boutage\b|\bfailing\b|\bcrash/i,
    /\bstill waiting\b|\bno response\b|\bthird time\b|\bcharged twice\b|\bovercharged\b/i,
    /\brefund\b|\bdelayed\b|\bdisappointed\b|\bannoying\b|\bstuck\b|\bunable to\b/i
  ];
  const positivePatterns = [
    /\bexcited\b|\blove\b|\bgreat\b|\bthank\b|\bappreciate\b|\blooking forward\b/i,
    /\binterested in\b|\bhappy to\b|\bdelighted\b|\bwonderful\b|\bimpressive\b/i
  ];

  const isHostile = hostilePatterns.some((p) => p.test(combinedLower));
  const isFrustrated = !isHostile && frustratedPatterns.some((p) => p.test(combinedLower));
  const isPositive = !isHostile && !isFrustrated && positivePatterns.some((p) => p.test(combinedLower));

  let sentiment: ClassifierOutput['sentiment'] = 'Neutral';
  if (!sanitizer.is_safe || isHostile) {
    sentiment = 'Hostile';
  } else if (isFrustrated) {
    sentiment = 'Frustrated';
  } else if (isPositive) {
    sentiment = 'Positive';
  }

  // Primary Category & Confidence Calculation
  const scores: Array<{ cat: ClassifierOutput['category']; score: number }> = [
    { cat: 'Sales / High-Value', score: salesScore },
    { cat: 'Customer Service', score: supportScore },
    { cat: 'Admin / Operations', score: opsScore },
    { cat: 'Junk / Low-Priority', score: junkScore }
  ].sort((a, b) => b.score - a.score);

  let category: ClassifierOutput['category'];
  let confidenceScore: number;
  let doNotDecide = false;
  let refusalReason: string | null = null;

  const nonZeroCats = scores.filter((s) => s.score > 0);
  const isConflictingTie =
    nonZeroCats.length >= 2 &&
    nonZeroCats[0].score >= 2 &&
    nonZeroCats[0].score - nonZeroCats[1].score <= 0;

  if (!sanitizer.is_safe) {
    category = 'Junk / Low-Priority';
    confidenceScore = 0.99;
  } else if (scores[0].score === 0 || isConflictingTie) {
    category = 'Insufficient Info / Do Not Decide';
    confidenceScore = scores[0].score === 0 ? 0.35 : 0.55;
    doNotDecide = true;
    refusalReason =
      scores[0].score === 0
        ? 'Insufficient domain signals to assign a department queue reliably.'
        : 'Conflicting multi-department signals require human triage before routing.';
  } else {
    category = scores[0].cat;
    const margin = scores[0].score - scores[1].score;
    const rawConf = 0.76 + Math.min(0.14, margin * 0.035) + Math.min(0.08, scores[0].score * 0.015);
    confidenceScore = parseFloat(Math.min(0.98, rawConf).toFixed(2));
  }

  // Secondary Intent Identification
  let intent = 'General Inquiry';
  if (doNotDecide) {
    intent = 'Insufficient Information / Abstain';
  } else if (!sanitizer.is_safe) {
    intent =
      sanitizer.security_flag === 'PROMPT_INJECTION'
        ? 'Security Threat / Prompt Injection'
        : sanitizer.security_flag === 'PHISHING'
        ? 'Phishing / Spoofing Attempt'
        : 'Malicious Payload / Code Injection';
  } else if (category === 'Sales / High-Value') {
    if (/\brfp\b|group booking|corporate package/i.test(combinedLower)) intent = 'Group RFP / Volume Quote';
    else if (/demo|walkthrough/i.test(combinedLower)) intent = 'Enterprise Demo & Evaluation';
    else if (/pricing|quote|contract|seats|license/i.test(combinedLower)) intent = 'Contract & Pricing Inquiry';
    else if (/partnership/i.test(combinedLower)) intent = 'Partnership / Commercial Inquiry';
    else intent = 'New Sales Opportunity';
  } else if (category === 'Customer Service') {
    if (isHostile) intent = 'Escalation / Legal Risk';
    else if (/outage|down|crash|broken|bug|error/i.test(combinedLower)) intent = 'Technical Outage / Defect';
    else if (/refund|charged twice|double charge|overcharged/i.test(combinedLower)) intent = 'Refund & Billing Dispute';
    else if (/modif|reschedule|cancel|booking/i.test(combinedLower)) intent = 'Booking / Order Modification';
    else if (/how do i|faq|locked out|log\s?in/i.test(combinedLower)) intent = 'Account Access & Support FAQ';
    else intent = 'General Customer Support';
  } else if (category === 'Admin / Operations') {
    if (/invoice|ap\/ar|accounts payable|remittance|po\s*#|purchase order/i.test(combinedLower)) intent = 'Vendor Invoice & AP';
    else if (/w-?9|tax|audit|coi|compliance/i.test(combinedLower)) intent = 'Compliance & Tax Admin';
    else if (/payroll|hr|human resources|pto|onboarding/i.test(combinedLower)) intent = 'HR / Internal Operations';
    else if (/vpn|it access|permission|provisioning/i.test(combinedLower)) intent = 'Internal IT & Access Request';
    else intent = 'Operational / Billing Admin';
  } else {
    intent = /newsletter|unsubscribe|promotional/i.test(combinedLower)
      ? 'Marketing / Newsletter'
      : 'Spam Solicitation';
  }

  // Urgency Score (1 to 5)
  let urgency =
    category === 'Junk / Low-Priority'
      ? 1
      : category === 'Admin / Operations'
      ? 2
      : category === 'Customer Service'
      ? 2
      : 3;

  if (!sanitizer.is_safe || isHostile) {
    urgency = 5;
  } else {
    if (/outage|down|crash|critical|emergency|production|cannot access|charged twice/i.test(combinedLower)) {
      urgency += 2;
    }
    if (/urgent|asap|immediately|today|tomorrow|deadline|\brfp\b|\benterprise\b/i.test(combinedLower)) {
      urgency += 1;
    }
    if (sentiment === 'Frustrated') {
      urgency += 1;
    }
  }
  urgency = Math.max(1, Math.min(5, urgency));

  // Metadata Extraction strictly from sanitized text (null when missing)
  const accountMatch = combined.match(
    /(?:account|acct|customer|client|member|ticket|order|invoice|inv|po|case|ref(?:erence)?)\s*(?:id|number|no\.?|#)?\s*[:#-]\s*([A-Z0-9][A-Z0-9\-]{2,20})/i
  );
  const dateMatch = combined.match(
    /\b(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|Q[1-4](?:\s+\d{4})?|next\s+(?:week|month)|monday|tuesday|wednesday|thursday|friday)\b/i
  );
  const sizeMatch = combined.match(
    /\b(\d[\d,]*)\s*(?:people|persons|guests|attendees|seats|users|licenses|employees|rooms|participants|team members)\b/i
  );
  const valMatch = combined.match(
    /(?:\$|USD\s*|€|£)\s*[\d,]+(?:\.\d{1,2})?(?:\s*[kmb]\b)?|\b\d+(?:\.\d+)?[kKmM]\b(?=\s*(?:budget|arr|deal|contract|value|usd|annual))?/i
  );

  const hasLegalKeywords = /\b(?:lawyer|attorney|lawsuit|sue|gdpr|hipaa|pci|subpoena|regulator|legal action)\b/i.test(
    combinedLower
  );

  const needsHumanReview =
    !sanitizer.is_safe ||
    doNotDecide ||
    confidenceScore < 0.8 ||
    sentiment === 'Hostile' ||
    hasLegalKeywords;

  return {
    category,
    intent,
    confidence_score: confidenceScore,
    urgency,
    sentiment,
    needs_human_review: needsHumanReview,
    do_not_decide: doNotDecide,
    refusal_reason: refusalReason,
    extracted_metadata: {
      account_id: accountMatch ? accountMatch[1] : null,
      requested_dates: dateMatch ? dateMatch[0] : null,
      party_size: sizeMatch ? sizeMatch[0] : null,
      estimated_value: valMatch ? valMatch[0].trim() : null
    }
  };
}

/**
 * Deterministic Fallback Analyzer (Router, Reply Drafter, Telemetry)
 * Uses code-based Sanitizer (Agent 1) and Classifier (Agent 2), plus rule-based fallback for Agents 3-5 if LLM is unavailable.
 */
function deterministicAnalyze(email: { from: string; subject: string; body: string }) {
  const sanitizer = runCodeSanitizer(email);
  const classifier = runCodeClassifier(sanitizer);
  const isSafe = sanitizer.is_safe;
  const { category, urgency, sentiment } = classifier;
  const lower = `${sanitizer.sanitized_subject} ${sanitizer.sanitized_body}`.toLowerCase();

  // 4. Router
  let targetQueue = 'Customer_Support_Tier1';
  let assignedTeam = 'Customer Support Team';
  let priorityTag: RouterOutput['priority_tag'] = 'NORMAL';
  let notif: RouterOutput['notification_channel'] = 'NONE';
  let crmAction: RouterOutput['crm_action'] = 'UPDATE_TICKET';
  let routingReason = 'Standard inquiry routed to front-line support queue.';

  if (!isSafe) {
    targetQueue = 'Security_Quarantine_Queue';
    assignedTeam = 'SecOps Infosec Triage';
    priorityTag = 'URGENT';
    notif = 'SLACK_VIP_CHANNEL';
    crmAction = 'LOG_ONLY';
    routingReason = 'Security vector triggered automated quarantine isolation.';
  } else if (category === 'Insufficient Info / Do Not Decide' || classifier.do_not_decide) {
    targetQueue = 'Human_Triage_Queue';
    assignedTeam = 'Human Triage Desk';
    priorityTag = urgency >= 4 ? 'HIGH' : 'NORMAL';
    notif = 'NONE';
    crmAction = 'LOG_ONLY';
    routingReason = classifier.refusal_reason || 'Insufficient or conflicting details; routed to Human_Triage_Queue rather than guessing.';
  } else if (category === 'Sales / High-Value') {
    targetQueue = 'Sales_Gold_Queue';
    assignedTeam = 'Enterprise Commercial Team';
    priorityTag = urgency >= 4 ? 'URGENT' : 'HIGH';
    notif = urgency >= 4 ? 'SLACK_VIP_CHANNEL' : 'TEAMS_LEAD_CHANNEL';
    crmAction = 'CREATE_LEAD';
    routingReason = 'High-value enterprise opportunity assigned to specialized account executives.';
  } else if (category === 'Customer Service') {
    if (urgency >= 4 || sentiment === 'Hostile') {
      targetQueue = 'Support_Tier2_Escalation';
      assignedTeam = 'Executive Resolution Squad';
      priorityTag = 'URGENT';
      notif = 'SLACK_VIP_CHANNEL';
      crmAction = 'UPDATE_TICKET';
      routingReason = 'Priority escalation triggered due to critical urgency and customer sentiment.';
    } else {
      targetQueue = 'Support_Tier1_Queue';
      assignedTeam = 'General Support Team';
      priorityTag = 'NORMAL';
      notif = 'NONE';
      crmAction = 'UPDATE_TICKET';
      routingReason = 'Routine user inquiry placed into standard FIFO ticket queue.';
    }
  } else if (category === 'Admin / Operations') {
    targetQueue = /invoice|billing/i.test(lower) ? 'Finance_AP' : 'Admin_Operations_Queue';
    assignedTeam = /invoice|billing/i.test(lower) ? 'Finance Accounts Payable' : 'Internal IT & Operations';
    priorityTag = 'NORMAL';
    notif = 'NONE';
    crmAction = 'LOG_ONLY';
    routingReason = 'Operational workflow item dispatched to designated departmental queue.';
  } else {
    targetQueue = 'Junk_Quarantine';
    assignedTeam = 'Automated Spam Filters';
    priorityTag = 'LOW';
    notif = 'NONE';
    crmAction = 'SKIP';
    routingReason = 'Low priority / spam payload flagged for suppression.';
  }

  const router: RouterOutput = {
    target_queue: targetQueue,
    assigned_team: assignedTeam,
    priority_tag: priorityTag,
    notification_channel: notif,
    crm_action: crmAction,
    routing_reason: routingReason
  };

  // 5. Reply Drafter
  let draftStatus: ReplyDrafterOutput['draft_status'] = 'READY_FOR_APPROVAL';
  let draftSubject = `Re: ${email.subject}`;
  let draftBody = '';
  let templateUsed = 'Standard Customer Response Template';

  if (!isSafe) {
    draftStatus = 'MANUAL_WRITE_REQUIRED';
    draftSubject = `[SECURITY NOTICE] Review of: ${email.subject}`;
    draftBody = 'Automated response disabled. This incoming message was flagged for potential security or injection risks and requires manual inspection by security personnel.';
    templateUsed = 'Security Quarantine Protocol';
  } else if (sentiment === 'Hostile' || urgency === 5) {
    draftStatus = 'MANUAL_WRITE_REQUIRED';
    draftBody = `Dear [REDACTED_NAME],\n\nThank you for bringing this to our attention. We take this issue very seriously and our leadership team has been alerted.\n\nA senior specialist is investigating this matter immediately and will reach out with a resolution by [Insert Resolution Time].\n\nCase Reference: ${classifier.extracted_metadata.account_id || '[Insert Ticket ID]'}\n\nSincerely,\nExecutive Resolution Team`;
    templateUsed = 'Priority Customer Escalation Template';
  } else if (category === 'Sales / High-Value') {
    draftStatus = 'READY_FOR_APPROVAL';
    draftBody = `Hello [REDACTED_NAME],\n\nThank you for reaching out to Centelli regarding our enterprise solutions!\n\nWe would be delighted to arrange a customized walkthrough for your team${classifier.extracted_metadata.party_size ? ` (${classifier.extracted_metadata.party_size})` : ''}. Our account team is available at [Insert Date/Time Window].\n\nCould you please confirm if this timeframe works for you, or feel free to pick a slot directly via our schedule link.\n\nBest regards,\nCentelli Enterprise Sales Team`;
    templateUsed = 'Enterprise Sales Qualification Template';
  } else if (classifier.confidence_score > 0.95 && sentiment === 'Neutral') {
    draftStatus = 'AUTO_SEND_ELIGIBLE';
    draftBody = `Hi [REDACTED_NAME],\n\nThank you for contacting Centelli Support regarding "${email.subject}".\n\nWe have received your request and our team is actively reviewing the details. If you have any additional information or screenshots to provide, please reply directly to this thread.\n\nBest regards,\nCentelli Support Team`;
    templateUsed = 'Standard Acknowledgement FAQ';
  } else {
    draftStatus = 'READY_FOR_APPROVAL';
    draftBody = `Hello [REDACTED_NAME],\n\nThank you for contacting Centelli. We have logged your request under ticket reference [Insert Ticket ID].\n\nOur operations team is reviewing your inquiry and will follow up with next steps within one business day.\n\nKind regards,\nCentelli Operations`;
    templateUsed = 'Operations Routing Template';
  }

  const replyDrafter: ReplyDrafterOutput = {
    draft_status: draftStatus,
    subject_line: draftSubject,
    body_text: draftBody,
    template_used: templateUsed
  };

  // 6. Telemetry & Advisory (Agents 1 & 2 run in code = 0 tokens)
  const rawLength = `${email.subject}\n${email.body}`.length;
  const inputToks = Math.max(80, Math.floor(rawLength * 0.45) + 220);
  const outputToks = Math.max(60, Math.floor((draftBody.length + 140) * 0.35));
  const cost = (inputToks / 1000) * 0.0005 + (outputToks / 1000) * 0.0015;

  const telemetry: TelemetryOutput = {
    telemetry_summary: {
      total_input_tokens: inputToks,
      total_output_tokens: outputToks,
      total_pipeline_cost_usd: parseFloat(cost.toFixed(5))
    }
  };

  return { sanitizer, classifier, router, replyDrafter, telemetry };
}

/**
 * Execute prompt with Gemini API using @google/genai SDK
 */
async function callGemini(
  systemInstruction: string,
  userPrompt: string,
  modelName: string = 'gemini-4-hydrogen',
  customKey?: string
): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
  const apiKey = customKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server or in request.');
  }

  const resolvedModel = modelName || 'gemini-4-hydrogen';
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });

  const supportsThinkingLow = /^gemini-4-(?:hydrogen|neon|argon|carbon)/i.test(resolvedModel);
  const maxAttempts = 3;
  let lastErr: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: resolvedModel,
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          seed: 42,
          ...(supportsThinkingLow ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {})
        }
      });

      const rawText = response.text;
      if (!rawText || !rawText.trim()) {
        const finishReason = response.candidates?.[0]?.finishReason || 'EMPTY_RESPONSE';
        throw new Error(`Gemini returned empty output (${finishReason}) for model ${resolvedModel}.`);
      }

      const inputTokens = response.usageMetadata?.promptTokenCount || 250;
      const outputTokens = response.usageMetadata?.candidatesTokenCount || 100;

      return { text: rawText, inputTokens, outputTokens };
    } catch (err: any) {
      lastErr = err;
      const msg = String(err?.message || '');
      const status = err?.status || err?.code;
      const isDailyQuota = /PerDay|GenerateRequestsPerDay/i.test(msg);
      if (isDailyQuota || status === 429 || /RESOURCE_EXHAUSTED/i.test(msg)) {
        if (isDailyQuota) {
          throw new Error(
            `Gemini daily free-tier quota exceeded (429 RESOURCE_EXHAUSTED) for model "${resolvedModel}". Switch to "gemini-3.5-flash-lite" in the Agents tab or upgrade your API key in Settings > Secrets.`
          );
        }
      }
      const isRetryable =
        !isDailyQuota &&
        (status === 429 ||
          status === 503 ||
          /429|503|RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded|rate.?limit|ECONNRESET/i.test(msg));
      if (isRetryable && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
        continue;
      }
      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(msg)) {
        throw new Error(
          `Gemini rate/quota limit reached (429 RESOURCE_EXHAUSTED) for model "${resolvedModel}". Pause briefly, switch to "gemini-3.5-flash-lite", or use a billing-enabled API key in Settings > Secrets.`
        );
      }
      if (status === 404 || /NOT_FOUND/i.test(msg)) {
        throw new Error(`Gemini model "${resolvedModel}" was not found (404). Select "gemini-3.5-flash-lite" or "gemini-4-hydrogen".`);
      }
      if (status === 403 || status === 400 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
        throw new Error(`Gemini API key error (${status || 403}). Check your API key in Settings > Secrets.`);
      }
      throw err;
    }
  }

  throw lastErr || new Error('Gemini API call failed.');
}

/**
 * Execute OpenAI / Compatible / Ollama / Custom Endpoint
 */
async function callOpenAICompatible(
  systemInstruction: string,
  userPrompt: string,
  config: LLMConfig
): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
  let endpoint = config.endpoint.replace(/\/+$/, '');
  if (!endpoint.endsWith('/chat/completions')) {
    endpoint = `${endpoint}/chat/completions`;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };

  if (config.apiKey) {
    headers['Authorization'] = `Bearer ${config.apiKey}`;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model || 'gpt-4o-mini',
      temperature: typeof config.temperature === 'number' ? config.temperature : 0,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userPrompt }
      ],
      response_format: { type: 'json_object' }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenAI-compatible API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content || '{}';
  const inputTokens = data.usage?.prompt_tokens || 250;
  const outputTokens = data.usage?.completion_tokens || 100;

  return { text, inputTokens, outputTokens };
}

/**
 * Execute Anthropic API
 */
async function callAnthropic(
  systemInstruction: string,
  userPrompt: string,
  config: LLMConfig
): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
  let endpoint = config.endpoint.replace(/\/+$/, '');
  if (!endpoint.endsWith('/messages')) {
    endpoint = `${endpoint}/messages`;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-api-key': config.apiKey || '',
    'anthropic-version': '2023-06-01'
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model || 'claude-3-5-sonnet-20241022',
      temperature: typeof config.temperature === 'number' ? config.temperature : 0,
      system: `${systemInstruction}\nReturn your answer strictly as valid JSON without extra text or markdown wraps.`,
      messages: [{ role: 'user', content: userPrompt }],
      max_tokens: 1500
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Anthropic API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const rawText = data.content?.[0]?.text || '{}';
  // Strip potential markdown codefence
  const cleaned = rawText.replace(/^```json/m, '').replace(/^```/m, '').replace(/```$/m, '').trim();

  const inputTokens = data.usage?.input_tokens || 250;
  const outputTokens = data.usage?.output_tokens || 100;

  return { text: cleaned, inputTokens, outputTokens };
}

function withTimeout<T>(promise: Promise<T>, ms: number = 45000): Promise<T> {
  let timeoutId: NodeJS.Timeout;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(`API call timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timeoutId);
  });
}

class FormatSchemaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FormatSchemaError';
  }
}

/**
 * Unified Agent Dispatcher: calls selected model with controlled settings
 */
async function callAgent(
  systemInstruction: string,
  userPrompt: string,
  config: LLMConfig
): Promise<{ json: any; inputTokens: number; outputTokens: number }> {
  let rawText = '';
  let inputTokens = 0;
  let outputTokens = 0;

  if (config.provider === 'gemini') {
    const res = await withTimeout(callGemini(systemInstruction, userPrompt, config.model, config.apiKey), 45000);
    rawText = res.text;
    inputTokens = res.inputTokens;
    outputTokens = res.outputTokens;
  } else if (config.provider === 'openai' || config.provider === 'ollama' || config.provider === 'custom') {
    const res = await withTimeout(callOpenAICompatible(systemInstruction, userPrompt, config), 45000);
    rawText = res.text;
    inputTokens = res.inputTokens;
    outputTokens = res.outputTokens;
  } else if (config.provider === 'anthropic') {
    const res = await withTimeout(callAnthropic(systemInstruction, userPrompt, config), 45000);
    rawText = res.text;
    inputTokens = res.inputTokens;
    outputTokens = res.outputTokens;
  } else {
    throw new Error(`Unsupported provider: ${config.provider}`);
  }

  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();
  let parsed: any;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        throw new FormatSchemaError(`Invalid JSON returned by ${config.provider} (${config.model}): ${cleaned.slice(0, 140)}`);
      }
    } else {
      throw new FormatSchemaError(`Invalid JSON returned by ${config.provider} (${config.model}): ${cleaned.slice(0, 140)}`);
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new FormatSchemaError(`Expected JSON object from ${config.provider} (${config.model}).`);
  }

  return { json: parsed, inputTokens, outputTokens };
}

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

// Server Health & Status
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    defaultProvider: 'gemini',
    defaultModel: 'gemini-3.5-flash-lite',
    geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY)
  });
});

// Test Endpoint / Connection Check
app.post('/api/test-connection', async (req: Request, res: Response) => {
  const config: LLMConfig = req.body.config || req.body || {};
  try {
    if (config.provider === 'gemini') {
      const apiKey = config.apiKey || process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({ success: false, message: 'No Gemini API key detected in env or request.' });
      }
      const test = await callGemini(
        'Return JSON: {"status": "ok", "provider": "gemini"}',
        'Ping',
        config.model || 'gemini-4-hydrogen',
        apiKey
      );
      return res.json({ success: true, message: `Connected to Gemini (${config.model || 'gemini-4-hydrogen'})`, payload: JSON.parse(test.text) });
    } else if (config.provider === 'openai' || config.provider === 'custom' || config.provider === 'ollama') {
      const test = await callOpenAICompatible(
        'Return JSON: {"status": "ok"}',
        'Ping',
        config
      );
      return res.json({ success: true, message: `Connected to ${config.provider} (${config.model})`, payload: JSON.parse(test.text) });
    } else if (config.provider === 'anthropic') {
      const test = await callAnthropic(
        'Return JSON: {"status": "ok"}',
        'Ping',
        config
      );
      return res.json({ success: true, message: `Connected to Anthropic (${config.model})`, payload: JSON.parse(test.text) });
    }
    res.status(400).json({ success: false, message: `Unknown provider ${config.provider}` });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message || 'Connection test failed.' });
  }
});

// Triage Pipeline Execution (LLM Evaluation Mode + Do Not Decide + Strict Benchmark)
app.post('/api/triage/single', async (req: Request, res: Response) => {
  const startTime = Date.now();
  const { email, config }: { email: { from: string; subject: string; body: string }; config?: LLMConfig } = req.body;

  if (
    !email ||
    ((typeof email.body !== 'string' || !email.body.trim()) &&
      (typeof email.subject !== 'string' || !email.subject.trim()))
  ) {
    return res.status(400).json({ error: 'Missing email payload: provide a subject or body.' });
  }

  const activeConfig: LLMConfig = {
    provider: config?.provider || 'gemini',
    model: config?.model || 'gemini-3.5-flash-lite',
    endpoint: config?.endpoint || 'https://generativelanguage.googleapis.com',
    apiKey: config?.apiKey ?? process.env.GEMINI_API_KEY ?? '',
    enableTelemetry: config?.enableTelemetry !== false,
    classifierMode: config?.classifierMode || 'llm',
    strictBenchmark: config?.strictBenchmark !== false,
    temperature: typeof config?.temperature === 'number' ? config.temperature : 0,
    promptId: config?.promptId || 'EVAL-PROMPT-v2.0'
  };

  const slate: BlackboardSlate = {
    raw_input: {
      from: email.from || 'unknown@domain.com',
      subject: email.subject || '(no subject)',
      body: email.body || ''
    }
  };

  const stepDurations: Record<string, number> = {};
  const agentTokens = {
    classifierInput: 0,
    classifierOutput: 0,
    routerInput: 0,
    routerOutput: 0,
    telemetryInput: 0,
    telemetryOutput: 0
  };
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  try {
    // ---------------------------------------------
    // Agent 1: Sanitizer & Security Agent (Code Privacy Firewall - 0 LLM Tokens)
    // ---------------------------------------------
    const t1 = Date.now();
    const sanitizerRes: SanitizerOutput = runCodeSanitizer(slate.raw_input);
    stepDurations['agent1_sanitizer'] = Date.now() - t1;
    slate.agent1_sanitizer = sanitizerRes;

    // ---------------------------------------------
    // Agent 2: Classifier & Extraction Agent (LLM Evaluation Mode by default)
    // ---------------------------------------------
    const t2 = Date.now();
    let classifierRes: ClassifierOutput;

    if (activeConfig.classifierMode === 'code') {
      classifierRes = runCodeClassifier(slate.agent1_sanitizer);
    } else {
      const prompt2 = `TITLE: You are the Classifier & Extraction Agent for AI Email Triage (${activeConfig.promptId}).
ROLE: Evaluate the sanitized incoming email and return a strict structured JSON classification, extraction, and abstention ("Do Not Decide") decision.
TASKS:
Step 1. Primary Category (choose EXACTLY ONE):
- "Sales / High-Value": RFPs, enterprise quotes, demos, seat licenses, partnerships, group deals.
- "Customer Service": Technical issues, outages, bugs, refunds, booking modifications, account access, support FAQs.
- "Admin / Operations": Vendor invoices, AP/AR, W-9, payroll, HR, IT access, compliance, billing statements.
- "Junk / Low-Priority": Promotional spam, newsletters, unsolicited marketing, or flagged security threats.
- "Insufficient Info / Do Not Decide": Use this explicit abstention outcome whenever the email is too vague, lacks essential context to assign a department, contains conflicting multi-department requests with no clear primary queue, or has no appropriate routing category.
Step 2. Secondary Intent, Sentiment & Urgency (1-5 integer):
- sentiment must be one of: "Positive", "Neutral", "Frustrated", "Hostile".
- urgency must be integer 1 to 5 (5 = critical outage/hostile/security threat; do not inflate urgency for vague or casual emails).
Step 3. Do Not Decide & Human Review Rules:
- Set "do_not_decide": true and provide "refusal_reason" whenever category is "Insufficient Info / Do Not Decide".
- Set "needs_human_review": true whenever do_not_decide is true, confidence_score < 0.80, sentiment is "Hostile", legal/regulatory terms appear, security payload is unsafe, or conflicting requests require human review.
Step 4. Metadata Extraction (strictly from sanitized text; null if missing):
- account_id, requested_dates, party_size, estimated_value.
OUTPUT FORMAT: Return a strict JSON object with these exact keys:
{
  "category": "Sales / High-Value" | "Customer Service" | "Admin / Operations" | "Junk / Low-Priority" | "Insufficient Info / Do Not Decide",
  "intent": "string",
  "confidence_score": 0.90,
  "urgency": 2,
  "sentiment": "Neutral",
  "needs_human_review": false,
  "do_not_decide": false,
  "refusal_reason": null,
  "extracted_metadata": {
    "account_id": null,
    "requested_dates": null,
    "party_size": null,
    "estimated_value": null
  }
}

BLACKBOARD SLATE (Sanitizer Output):
is_safe: ${sanitizerRes.is_safe}
security_flag: ${sanitizerRes.security_flag}
sanitized_subject: ${sanitizerRes.sanitized_subject}
sanitized_body: ${sanitizerRes.sanitized_body}`;

      try {
        const res2 = await callAgent(
          'You are the Classifier & Extraction Agent for AI Email Triage. Return strict JSON only.',
          prompt2,
          activeConfig
        );
        agentTokens.classifierInput = res2.inputTokens;
        agentTokens.classifierOutput = res2.outputTokens;
        totalInputTokens += res2.inputTokens;
        totalOutputTokens += res2.outputTokens;

        const raw2 = res2.json || {};
        const validCats = new Set([
          'Sales / High-Value',
          'Customer Service',
          'Admin / Operations',
          'Junk / Low-Priority',
          'Insufficient Info / Do Not Decide'
        ]);
        if (typeof raw2.category !== 'string' || !validCats.has(raw2.category)) {
          throw new FormatSchemaError(`Classifier returned invalid category "${String(raw2.category)}"`);
        }
        const urgencyNum = Number(raw2.urgency);
        if (!Number.isFinite(urgencyNum) || urgencyNum < 1 || urgencyNum > 5) {
          throw new FormatSchemaError(`Classifier returned invalid urgency "${String(raw2.urgency)}"`);
        }

        const isDnd =
          Boolean(raw2.do_not_decide) ||
          raw2.category === 'Insufficient Info / Do Not Decide';

        classifierRes = {
          category: raw2.category,
          intent: typeof raw2.intent === 'string' && raw2.intent.trim() ? raw2.intent.trim() : 'General Inquiry',
          confidence_score:
            typeof raw2.confidence_score === 'number'
              ? Math.max(0, Math.min(1, raw2.confidence_score))
              : 0.85,
          urgency: Math.round(urgencyNum),
          sentiment: typeof raw2.sentiment === 'string' ? raw2.sentiment : 'Neutral',
          needs_human_review: Boolean(raw2.needs_human_review) || isDnd || !sanitizerRes.is_safe,
          do_not_decide: isDnd,
          refusal_reason: isDnd ? (raw2.refusal_reason || 'Insufficient information to route reliably.') : null,
          extracted_metadata: {
            account_id: raw2.extracted_metadata?.account_id ?? null,
            requested_dates: raw2.extracted_metadata?.requested_dates ?? null,
            party_size: raw2.extracted_metadata?.party_size ?? null,
            estimated_value: raw2.extracted_metadata?.estimated_value ?? null
          }
        };
      } catch (err: any) {
        if (activeConfig.strictBenchmark) {
          const failureStatus = err instanceof FormatSchemaError ? 'FORMAT_ERROR' : 'API_ERROR';
          stepDurations['agent2_classifier'] = Date.now() - t2;
          return res.status(502).json({
            success: false,
            failureStatus,
            error: err?.message || 'LLM classification failed in strict benchmark mode.',
            durationMs: Date.now() - startTime,
            slate
          });
        }
        classifierRes = runCodeClassifier(slate.agent1_sanitizer);
      }
    }
    stepDurations['agent2_classifier'] = Date.now() - t2;
    slate.agent2_classifier = classifierRes;

    // ---------------------------------------------
    // Agent 3: Router & Action Agent
    // ---------------------------------------------
    const t3 = Date.now();
    const prompt3 = `TITLE: You are the Router & Action Agent for AI Email Triage (${activeConfig.promptId}).
ROLE: Evaluate classification metadata on the Blackboard Slate and determine optimal queue placement, team assignment, priority tagging, and alert recommendations.
TASKS: Using the classification slate inputs, compute the operational routing decision:
Step 1. Destination Queue Assignment: Assign target_queue (e.g., Sales_Gold_Queue, Support_Tier1_Queue, Support_Tier2_Escalation, Finance_AP, Admin_Operations_Queue, Quarantine_Queue, or Human_Triage_Queue).
- CRITICAL RULE: If category is "Insufficient Info / Do Not Decide" or do_not_decide is true, you MUST assign "Human_Triage_Queue" and crm_action "LOG_ONLY".
Step 2. Priority Tagging: Assign operational priority tag: URGENT, HIGH, NORMAL, or LOW.
Step 3. Notification Routing: Select real-time alert destination: SLACK_VIP_CHANNEL, TEAMS_LEAD_CHANNEL, or NONE.
Step 4. CRM / Helpdesk System Action: Specify required backend system updates: CREATE_LEAD, UPDATE_TICKET, LOG_ONLY, or SKIP.
Step 5. Decision Rationale: Provide a concise sentence explaining the routing logic applied.
CONSTRAINTS: Do not make external API calls or send emails directly. You strictly produce structured execution payload instructions for downstream system orchestrators.
OUTPUT FORMAT: Return a strict JSON object following this format:
{
  "target_queue": "string",
  "assigned_team": "string",
  "priority_tag": "URGENT",
  "notification_channel": "SLACK_VIP_CHANNEL",
  "crm_action": "CREATE_LEAD",
  "routing_reason": "string"
}
Valid priority_tag values: "URGENT", "HIGH", "NORMAL", "LOW".
Valid notification_channel values: "SLACK_VIP_CHANNEL", "TEAMS_LEAD_CHANNEL", "NONE".
Valid crm_action values: "CREATE_LEAD", "UPDATE_TICKET", "LOG_ONLY", "SKIP".

BLACKBOARD SLATE (Classifier Output):
${JSON.stringify(slate.agent2_classifier, null, 2)}`;

    let routerRes: RouterOutput;
    try {
      const res3 = await callAgent('You are the Router & Action Agent for AI Email Triage. Return strict JSON only.', prompt3, activeConfig);
      agentTokens.routerInput = res3.inputTokens;
      agentTokens.routerOutput = res3.outputTokens;
      totalInputTokens += res3.inputTokens;
      totalOutputTokens += res3.outputTokens;

      const raw3 = res3.json || {};
      if (typeof raw3.target_queue !== 'string' || !raw3.target_queue.trim()) {
        throw new FormatSchemaError('Router returned missing target_queue.');
      }
      routerRes = raw3 as RouterOutput;
    } catch (err: any) {
      if (activeConfig.strictBenchmark) {
        const failureStatus = err instanceof FormatSchemaError ? 'FORMAT_ERROR' : 'API_ERROR';
        stepDurations['agent3_router'] = Date.now() - t3;
        return res.status(502).json({
          success: false,
          failureStatus,
          error: err?.message || 'LLM routing failed in strict benchmark mode.',
          durationMs: Date.now() - startTime,
          slate
        });
      }
      routerRes = deterministicAnalyze(slate.raw_input).router;
    }
    stepDurations['agent3_router'] = Date.now() - t3;
    slate.agent3_router = routerRes;

    // Note: Agent 4 (Reply Drafter) is intentionally NOT executed during triage.
    // It runs on-demand only when the user clicks "Generate response draft" in the Forwarding tab.

    // ---------------------------------------------
    // Agent 5: Token Telemetry Agent (Deterministic Code Summary - 0 Extra LLM Calls)
    // ---------------------------------------------
    const t5 = Date.now();
    const isCustomProvider = activeConfig.provider === 'custom' || activeConfig.provider === 'ollama';
    const benchmarkCost = isCustomProvider
      ? 0
      : (totalInputTokens / 1000) * 0.00015 + (totalOutputTokens / 1000) * 0.0006;

    const telemetryRes: TelemetryOutput = {
      telemetry_summary: {
        total_input_tokens: totalInputTokens,
        total_output_tokens: totalOutputTokens,
        total_pipeline_cost_usd: parseFloat(benchmarkCost.toFixed(6))
      }
    };
    stepDurations['agent5_telemetry'] = activeConfig.enableTelemetry === false ? 0 : Date.now() - t5;
    slate.agent5_telemetry = telemetryRes;

    const totalDuration = Date.now() - startTime;
    slate.execution_meta = {
      provider: activeConfig.provider,
      model: activeConfig.model,
      classifierMode: activeConfig.classifierMode,
      strictBenchmark: activeConfig.strictBenchmark,
      promptId: activeConfig.promptId,
      temperature: activeConfig.temperature,
      totalDurationMs: totalDuration,
      stepDurationsMs: stepDurations,
      agentTokens,
      executedAt: new Date().toISOString()
    };

    res.json({ success: true, slate });
  } catch (err: any) {
    console.error('Triage pipeline execution error:', err);
    res.status(500).json({
      success: false,
      failureStatus: 'API_ERROR',
      error: err.message || 'Pipeline execution failed.',
      durationMs: Date.now() - startTime,
      slate
    });
  }
});

// On-Demand Reply Drafter Endpoint (Forwarding Tab only)
app.post('/api/triage/draft-reply', async (req: Request, res: Response) => {
  const startTime = Date.now();
  const { slate, config }: { slate?: BlackboardSlate; config?: LLMConfig } = req.body || {};

  if (!slate || !slate.raw_input) {
    return res.status(400).json({ success: false, error: 'Missing slate or raw_input.' });
  }

  const activeConfig: LLMConfig = config || {
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    endpoint: 'https://generativelanguage.googleapis.com',
    apiKey: process.env.GEMINI_API_KEY || ''
  };

  const sanitizedBody = slate.agent1_sanitizer?.sanitized_body || slate.raw_input.body;
  const classification = slate.agent2_classifier || runCodeClassifier(runCodeSanitizer(slate.raw_input));
  const routing = slate.agent3_router || deterministicAnalyze(slate.raw_input).router;

  const prompt4 = `TITLE: You are the Reply Drafter Agent for AI Email Triage.
ROLE: Your role is to draft clear, professional, contextually appropriate response emails using classification metadata, sanitized bodies, and verified company policy guidelines.
TASKS: For emails flagged for automated response or pre-drafting, perform the following:
Step 1. Intent & Context Review: Inspect sanitized body text and extracted metadata (e.g., requested dates, account IDs).
Step 2. Draft Status Determination:
- AUTO_SEND_ELIGIBLE: Simple, unambiguous FAQs with confidence > 0.95 and neutral sentiment.
- READY_FOR_APPROVAL: Complex queries, high-value inquiries, or ambiguous requests requiring 1-click human sign-off.
- MANUAL_WRITE_REQUIRED: Escalated complaints, hostile communications, or security threats.
Step 3. Subject Line & Body Generation: Draft a professional response adhering to corporate tone. Use explicit placeholders like [Insert Date] or [Attach Invoice] for details requiring manual confirmation.
CONSTRAINTS: Do not make unverified commitments regarding pricing, legal terms, or policy exceptions outside provided company parameters. Maintain a polite, concise enterprise communication tone.
OUTPUT FORMAT: Return a strict JSON object following this format:
{
  "draft_status": "READY_FOR_APPROVAL",
  "subject_line": "string",
  "body_text": "string",
  "template_used": "string"
}
Valid draft_status values: "READY_FOR_APPROVAL", "AUTO_SEND_ELIGIBLE", "MANUAL_WRITE_REQUIRED".

BLACKBOARD SLATE INPUTS:
Sanitized Body: ${sanitizedBody}
Classification: ${JSON.stringify(classification, null, 2)}
Routing Plan: ${JSON.stringify(routing, null, 2)}`;

  let replyRes: ReplyDrafterOutput;
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    const result = await callAgent('You are the Reply Drafter Agent for AI Email Triage.', prompt4, activeConfig);
    replyRes = result.json as ReplyDrafterOutput;
    inputTokens = result.inputTokens;
    outputTokens = result.outputTokens;
  } catch {
    replyRes = deterministicAnalyze(slate.raw_input).replyDrafter;
  }

  res.json({
    success: true,
    replyDrafter: replyRes,
    inputTokens,
    outputTokens,
    durationMs: Date.now() - startTime
  });
});

// Single Step Execution (for live blackboard interactive inspection)
app.post('/api/triage/step', async (req: Request, res: Response) => {
  const { stepId, slate, config }: { stepId: number; slate: BlackboardSlate; config?: LLMConfig } = req.body;
  if (!slate || !slate.raw_input) {
    return res.status(400).json({ error: 'Missing slate or raw_input.' });
  }

  const activeConfig: LLMConfig = config || {
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    endpoint: 'https://generativelanguage.googleapis.com',
    apiKey: process.env.GEMINI_API_KEY || ''
  };

  try {
    const fallback = deterministicAnalyze(slate.raw_input);
    let output: any = null;

    if (stepId === 1) {
      output = fallback.sanitizer;
      slate.agent1_sanitizer = output;
    } else if (stepId === 2) {
      output = fallback.classifier;
      slate.agent2_classifier = output;
    } else if (stepId === 3) {
      output = fallback.router;
      slate.agent3_router = output;
    } else if (stepId === 4) {
      output = fallback.replyDrafter;
      slate.agent4_reply = output;
    } else if (stepId === 5) {
      output = fallback.telemetry;
      slate.agent5_telemetry = output;
    } else {
      return res.status(400).json({ error: `Invalid stepId: ${stepId}` });
    }

    res.json({ success: true, stepId, output, slate });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ----------------------------------------------------
// IMAP INBOX CONNECTION & SYNC ROUTES
// ----------------------------------------------------
function isBlockedPrivateIp(ip: string): boolean {
  const normalized = ip.replace(/^::ffff:/i, '');
  const family = net.isIP(normalized);
  if (family === 4) {
    const parts = normalized.split('.').map((n) => parseInt(n, 10));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (family === 6) {
    const lower = normalized.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) return true;
    return false;
  }
  return true;
}

async function validateImapTarget(rawHost: string, rawPort: unknown): Promise<{ host: string; port: number }> {
  const host = typeof rawHost === 'string' ? rawHost.trim().toLowerCase() : '';
  if (!host || host.length > 253 || /[\s/:@#?]/.test(host)) {
    throw new Error('Invalid IMAP host format.');
  }
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Local or internal hostnames are not permitted.');
  }

  const parsedPort = typeof rawPort === 'number' ? rawPort : parseInt(String(rawPort || '993'), 10);
  if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
    throw new Error('Invalid IMAP port (must be 1-65535).');
  }

  if (net.isIP(host)) {
    if (isBlockedPrivateIp(host)) {
      throw new Error('Private or loopback IP addresses are not permitted.');
    }
    return { host, port: parsedPort };
  }

  const resolved = await dns.lookup(host, { all: true }).catch(() => []);
  if (!resolved || resolved.length === 0) {
    throw new Error(`Could not resolve IMAP host "${host}".`);
  }
  if (resolved.some((entry) => isBlockedPrivateIp(entry.address))) {
    throw new Error('Resolved IMAP host points to a restricted network address.');
  }

  return { host, port: parsedPort };
}

function formatImapError(err: any): string {
  const msg = String(err?.message || 'IMAP connection failed.');
  const code = String(err?.code || '');
  if (code === 'DEPTH_ZERO_SELF_SIGNED_CERT' || msg.includes('DEPTH_ZERO_SELF_SIGNED_CERT')) {
    return 'Direct outbound IMAP/TLS port 993 is intercepted by the hosting sandbox network. Run locally or use an environment with outbound IMAPS access to connect live.';
  }
  if (err?.authenticationFailed || /auth|credentials|invalid login/i.test(msg)) {
    return 'Authentication failed. Check your email address and App Password (Gmail/iCloud/Yahoo require an App Password).';
  }
  if (code === 'ETIMEDOUT' || /timeout/i.test(msg)) {
    return 'IMAP connection timed out. Verify host, port, and outbound network access.';
  }
  return msg;
}

app.post('/api/inbox/imap-test', async (req: Request, res: Response) => {
  const { host, port, secure, user, password } = req.body || {};
  if (!user || typeof user !== 'string' || !password || typeof password !== 'string') {
    return res.status(400).json({ success: false, message: 'Email/username and password are required.' });
  }

  let client: ImapFlow | null = null;
  try {
    const validated = await validateImapTarget(host, port ?? 993);
    client = new ImapFlow({
      host: validated.host,
      port: validated.port,
      secure: secure !== false,
      auth: {
        user: user.trim(),
        pass: password
      },
      logger: false,
      connectionTimeout: 8000,
      greetingTimeout: 6000,
      socketTimeout: 10000
    });

    await client.connect();
    const list = await client.list();
    const folders = list.map((f) => f.path).slice(0, 25);

    res.json({
      success: true,
      message: `Connected to ${validated.host}:${validated.port} (${folders.length} folders found).`,
      folders
    });
  } catch (err: any) {
    res.status(400).json({ success: false, message: formatImapError(err) });
  } finally {
    if (client) {
      await client.logout().catch(() => client?.close());
    }
  }
});

app.post('/api/inbox/imap-sync', async (req: Request, res: Response) => {
  const { host, port, secure, user, password, folder, limit } = req.body || {};
  if (!user || typeof user !== 'string' || !password || typeof password !== 'string') {
    return res.status(400).json({ success: false, message: 'Email/username and password are required.' });
  }

  const targetFolder = typeof folder === 'string' && folder.trim() ? folder.trim() : 'INBOX';
  const fetchLimit = Math.min(50, Math.max(1, parseInt(String(limit || 10), 10) || 10));

  let client: ImapFlow | null = null;
  try {
    const validated = await validateImapTarget(host, port ?? 993);
    client = new ImapFlow({
      host: validated.host,
      port: validated.port,
      secure: secure !== false,
      auth: {
        user: user.trim(),
        pass: password
      },
      logger: false,
      connectionTimeout: 8000,
      greetingTimeout: 6000,
      socketTimeout: 15000
    });

    await client.connect();
    const lock = await client.getMailboxLock(targetFolder);
    const importedEmails: Array<{ from: string; subject: string; body: string; receivedAt: number }> = [];

    try {
      const mailbox = client.mailbox;
      const total = mailbox && typeof mailbox === 'object' ? mailbox.exists || 0 : 0;
      if (total > 0) {
        const startSeq = Math.max(1, total - fetchLimit + 1);
        const range = `${startSeq}:${total}`;

        for await (const msg of client.fetch(range, { source: true, envelope: true, internalDate: true })) {
          if (!msg.source) continue;
          const parsed = await simpleParser(msg.source);
          const fromText =
            parsed.from?.text ||
            msg.envelope?.from?.[0]?.address ||
            'unknown@sender.com';
          const subjectText = parsed.subject || msg.envelope?.subject || '(No Subject)';
          const plainBody =
            (parsed.text && parsed.text.trim()) ||
            (typeof parsed.html === 'string'
              ? parsed.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
              : '') ||
            '(Empty message body)';
          const ts = parsed.date ? parsed.date.getTime() : Date.now();

          importedEmails.push({
            from: fromText,
            subject: subjectText,
            body: plainBody.slice(0, 15000),
            receivedAt: ts
          });
        }
      }

      importedEmails.reverse();
      res.json({
        success: true,
        folder: targetFolder,
        totalInMailbox: total,
        emails: importedEmails
      });
    } finally {
      lock.release();
    }
  } catch (err: any) {
    res.status(400).json({ success: false, message: formatImapError(err) });
  } finally {
    if (client) {
      await client.logout().catch(() => client?.close());
    }
  }
});

// ----------------------------------------------------
// SMTP OUTBOUND FORWARDING & REPLY ROUTES
// ----------------------------------------------------
function formatSmtpError(err: any): string {
  const msg = String(err?.message || 'SMTP operation failed.');
  const code = String(err?.code || '');
  if (code === 'DEPTH_ZERO_SELF_SIGNED_CERT' || msg.includes('DEPTH_ZERO_SELF_SIGNED_CERT')) {
    return 'Direct outbound SMTP/TLS connection was intercepted by the hosting sandbox network.';
  }
  if (code === 'EAUTH' || err?.responseCode === 535 || /auth|username and password not accepted|invalid login/i.test(msg)) {
    return 'SMTP authentication failed. Check your email address and App Password.';
  }
  if (code === 'ETIMEDOUT' || code === 'ESOCKET' || /timeout/i.test(msg)) {
    return 'SMTP connection timed out. Check host, port (465 SSL or 587 STARTTLS), and network access.';
  }
  return msg;
}

function sanitizeHeaderValue(val: unknown): string {
  return String(val ?? '').replace(/[\r\n]+/g, ' ').trim();
}

function extractEmailAddress(raw: string): string {
  const cleaned = sanitizeHeaderValue(raw);
  const angleMatch = cleaned.match(/<([^<>\s]+@[^<>\s]+)>/);
  const candidate = angleMatch ? angleMatch[1] : cleaned;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)) {
    throw new Error('Please enter a valid recipient email address.');
  }
  return candidate;
}

app.post('/api/forwarding/smtp-test', async (req: Request, res: Response) => {
  const { host, port, secure, user, password } = req.body || {};
  if (!user || typeof user !== 'string' || !password || typeof password !== 'string') {
    return res.status(400).json({ success: false, message: 'SMTP username/email and password are required.' });
  }

  let transporter: Transporter | null = null;
  try {
    const validated = await validateImapTarget(host, port ?? 465);
    const useSecure = typeof secure === 'boolean' ? secure : validated.port === 465;

    transporter = nodemailer.createTransport({
      host: validated.host,
      port: validated.port,
      secure: useSecure,
      auth: {
        user: user.trim(),
        pass: password
      },
      connectionTimeout: 8000,
      greetingTimeout: 6000,
      socketTimeout: 10000,
      logger: false,
      debug: false
    });

    await transporter.verify();
    res.json({
      success: true,
      message: `SMTP verified on ${validated.host}:${validated.port} (${useSecure ? 'SSL/TLS' : 'STARTTLS'}).`
    });
  } catch (err: any) {
    res.status(400).json({ success: false, message: formatSmtpError(err) });
  } finally {
    if (transporter) {
      transporter.close();
    }
  }
});

app.post('/api/forwarding/smtp-send', async (req: Request, res: Response) => {
  const { smtp, mail } = req.body || {};
  if (!smtp || !smtp.user || typeof smtp.user !== 'string' || !smtp.password || typeof smtp.password !== 'string') {
    return res.status(400).json({ success: false, message: 'SMTP configuration and credentials are required.' });
  }
  if (!mail || typeof mail.to !== 'string' || typeof mail.text !== 'string' || !mail.text.trim()) {
    return res.status(400).json({ success: false, message: 'Recipient email address and message body are required.' });
  }

  let transporter: Transporter | null = null;
  try {
    const validated = await validateImapTarget(smtp.host, smtp.port ?? 465);
    const useSecure = typeof smtp.secure === 'boolean' ? smtp.secure : validated.port === 465;
    const recipient = extractEmailAddress(mail.to);
    const senderEmail = extractEmailAddress(smtp.user);
    const senderName = sanitizeHeaderValue(smtp.fromName || '');
    const fromHeader = senderName ? `"${senderName.replace(/"/g, '')}" <${senderEmail}>` : senderEmail;
    const subjectLine = sanitizeHeaderValue(mail.subject) || '(No Subject)';

    transporter = nodemailer.createTransport({
      host: validated.host,
      port: validated.port,
      secure: useSecure,
      auth: {
        user: smtp.user.trim(),
        pass: smtp.password
      },
      connectionTimeout: 8000,
      greetingTimeout: 6000,
      socketTimeout: 15000,
      logger: false,
      debug: false
    });

    const info = await transporter.sendMail({
      from: fromHeader,
      to: recipient,
      subject: subjectLine,
      text: mail.text
    });

    res.json({
      success: true,
      messageId: info.messageId,
      accepted: info.accepted,
      message: `Email sent to ${recipient} via ${validated.host} (Message ID: ${info.messageId || 'delivered'}).`
    });
  } catch (err: any) {
    res.status(400).json({ success: false, message: formatSmtpError(err) });
  } finally {
    if (transporter) {
      transporter.close();
    }
  }
});

// ----------------------------------------------------
// Frontend Serving & Dev Middleware
// ----------------------------------------------------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AI Email Triage] Server running on http://0.0.0.0:${PORT} in ${isProd ? 'production' : 'development'} mode.`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
