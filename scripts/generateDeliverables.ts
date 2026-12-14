import fs from 'fs';
import path from 'path';
import PptxGenJS from 'pptxgenjs';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType
} from 'docx';
import {
  AUDIT_COMPARISON_ROWS,
  COST_SCALABILITY_ROWS,
  PRESENTATION_SLIDES,
  REPORT_METADATA,
  TEST_GROUP_ROWS,
  WEIGHTED_SCORECARD_ROWS
} from '../src/constants/capstoneWrapUpData';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'deliverables');
fs.mkdirSync(OUT_DIR, { recursive: true });

// ============================================================================
// 1. WORD DOCUMENT HELPERS (Updated Final Report v2.0 + Audit Comparison)
// ============================================================================
const NAVY = '0F2744';
const INDIGO = '3730A3';
const LIGHT_BG = 'F1F5F9';
const SOFT_BLUE = 'EFF6FF';
const BORDER_COLOR = 'CBD5E1';
const TEXT_DARK = '0F172A';
const TEXT_MUTED = '475569';

function p(text: string, opts?: { bold?: boolean; italic?: boolean; color?: string; size?: number; spaceAfter?: number; spaceBefore?: number }) {
  return new Paragraph({
    spacing: { after: opts?.spaceAfter ?? 120, before: opts?.spaceBefore ?? 0, line: 276 },
    children: [
      new TextRun({
        text,
        bold: opts?.bold,
        italics: opts?.italic,
        color: opts?.color ?? TEXT_DARK,
        size: opts?.size ?? 21, // 10.5pt
        font: 'Calibri'
      })
    ]
  });
}

function bullet(lead: string, body: string) {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 80, line: 264 },
    children: [
      new TextRun({ text: lead, bold: true, color: TEXT_DARK, size: 21, font: 'Calibri' }),
      new TextRun({ text: body, color: TEXT_DARK, size: 21, font: 'Calibri' })
    ]
  });
}

function h1(text: string) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 240, after: 120 },
    border: { bottom: { color: INDIGO, size: 8, style: BorderStyle.SINGLE } },
    children: [
      new TextRun({
        text,
        bold: true,
        color: NAVY,
        size: 28, // 14pt
        font: 'Calibri'
      })
    ]
  });
}

function callout(title: string, body: string) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: SOFT_BLUE, type: ShadingType.CLEAR },
            margins: { top: 120, bottom: 120, left: 180, right: 180 },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: '93C5FD' },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: '93C5FD' },
              left: { style: BorderStyle.SINGLE, size: 18, color: INDIGO },
              right: { style: BorderStyle.SINGLE, size: 4, color: '93C5FD' }
            },
            children: [
              new Paragraph({
                spacing: { after: 40 },
                children: [new TextRun({ text: title, bold: true, color: NAVY, size: 20, font: 'Calibri' })]
              }),
              new Paragraph({
                spacing: { after: 0 },
                children: [new TextRun({ text: body, color: TEXT_DARK, size: 20, font: 'Calibri' })]
              })
            ]
          })
        ]
      })
    ]
  });
}

function styledTable(headers: string[], rows: string[][], colWidths?: number[]) {
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map((h, i) =>
      new TableCell({
        shading: { fill: NAVY, type: ShadingType.CLEAR },
        margins: { top: 90, bottom: 90, left: 110, right: 110 },
        width: colWidths ? { size: colWidths[i], type: WidthType.PERCENTAGE } : undefined,
        borders: {
          top: { style: BorderStyle.SINGLE, size: 4, color: NAVY },
          bottom: { style: BorderStyle.SINGLE, size: 4, color: NAVY },
          left: { style: BorderStyle.SINGLE, size: 4, color: NAVY },
          right: { style: BorderStyle.SINGLE, size: 4, color: NAVY }
        },
        children: [
          new Paragraph({
            spacing: { after: 0 },
            children: [new TextRun({ text: h, bold: true, color: 'FFFFFF', size: 19, font: 'Calibri' })]
          })
        ]
      })
    )
  });

  const dataRows = rows.map(
    (r, rIdx) =>
      new TableRow({
        children: r.map((cellText, cIdx) =>
          new TableCell({
            shading: { fill: rIdx % 2 === 1 ? LIGHT_BG : 'FFFFFF', type: ShadingType.CLEAR },
            margins: { top: 80, bottom: 80, left: 110, right: 110 },
            width: colWidths ? { size: colWidths[cIdx], type: WidthType.PERCENTAGE } : undefined,
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
              left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
              right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR }
            },
            children: [
              new Paragraph({
                spacing: { after: 0 },
                children: [
                  new TextRun({
                    text: cellText,
                    bold: cIdx === 0,
                    color: TEXT_DARK,
                    size: 18,
                    font: 'Calibri'
                  })
                ]
              })
            ]
          })
        )
      })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...dataRows]
  });
}

async function buildUpdatedReportDocx() {
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 900, bottom: 900, left: 950, right: 950 }
          }
        },
        children: [
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: 'IS 4545 • ARTIFICIAL INTELLIGENCE CAPSTONE  |  CENTELLI INDUSTRY PARTNER PROJECT  |  FALL 2026',
                bold: true,
                color: INDIGO,
                size: 18,
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: 'IS 4545 Capstone Final Report — Team TriageIQ (Updated v2.0)',
                bold: true,
                color: NAVY,
                size: 36,
                font: 'Calibri'
              })
            ]
          }),
          p(
            'Reconciled against the Centelli CommsIQ Email Triage Dashboard codebase, held-out benchmark logs, and separate OpenAI GPT-4o evaluation.',
            { italic: true, color: TEXT_MUTED, size: 20, spaceAfter: 180 }
          ),

          styledTable(
            ['Project', 'Details'],
            [
              ['Team name', REPORT_METADATA.teamName],
              ['Platform built', REPORT_METADATA.platformName],
              ['Team members', REPORT_METADATA.teamMembers],
              ['Selected use case', REPORT_METADATA.selectedUseCase],
              ['Models evaluated', REPORT_METADATA.modelsEvaluated],
              ['Submission date', REPORT_METADATA.submissionDate]
            ],
            [26, 74]
          ),

          // Section 1
          h1('1 Executive Recommendation'),
          p(
            'We recommend Google Gemini 3.5 Flash-Lite (gemini-3.5-flash-lite) inside the Centelli CommsIQ Blackboard pipeline as a first-pass triage assistant with mandatory deterministic rule-based escalation and human review for higher-risk mail. It should not run unattended. On the held-out 104-email benchmark, Gemini achieved an 89.2% weighted score (91 completed emails) compared with 79.1% for local Qwen3.5-9b (98 completed emails); across the 88 test rows both models completed, the scores were 88.8% vs. 77.6%.'
          ),
          p(
            'The deciding difference is human-review escalation rather than raw urgency scoring. Gemini missed 10 of 51 emails requiring human review (20%) and 0 of 12 Critical-urgency emails, whereas Qwen missed 31 of 57 required reviews (54%) and 10 of 14 Critical emails (71%). At published list rates ($0.30/1M input, $2.50/1M output), Gemini costs $0.00099 per email ($99 per 100,000 emails); at the dashboard’s configured rate ($0.075/1M input, $0.30/1M output in src/constants/agents.ts), cost is $0.00017 per email ($17.16 per 100,000). OpenAI GPT-4o was tested separately and logged only category and latency (75.2% overall category accuracy across 101 emails; 77.6% on the 85 shared emails vs. 88.2% for Gemini and 75.3% for Qwen), so its weighted score cannot be computed.'
          ),
          styledTable(
            ['Decision item', 'Recommendation'],
            [
              ['Recommended model or strategy', 'Gemini 3.5 Flash-Lite with deterministic PII scrubbing, rule-based escalation, and mandatory human review'],
              ['Main reason', 'Highest weighted score (89.2%), 100% repeat consistency, 0/12 missed Critical alerts, and 6x lower cost than GPT-4o'],
              ['Automation boundary', 'Normal-priority support FAQs, sales inquiries, and quote requests passing JSON schema validation with confidence ≥ 0.80 and zero security, payment, or privacy flags'],
              ['Human review trigger', 'Security/phishing threats, payment or bank changes, privacy/data deletion, account access, Critical urgency, confidence < 0.80, Hostile sentiment, or Do Not Decide cases']
            ],
            [30, 70]
          ),

          // Section 2
          h1('2 Business Task and Evaluation Question'),
          p(
            'Shared corporate customer-service inboxes receive high volumes of unstructured email—ranging from routine questions and enterprise sales inquiries to urgent outages, phishing, and vague messages. Manual triage creates routing bottlenecks, inconsistent prioritization, and slow SLA response times. Built on Centelli’s CommsIQ framework, our TriageIQ platform serves customer service operations teams and triage coordinators by automating first-pass sanitization, 5-way classification, urgency scoring (1–5), sentiment detection, metadata extraction (account_id, requested_dates, party_size, estimated_value), and destination queue assignment.'
          ),
          p(
            'For every message, deterministic code (Agent 1) scrubs PII and scans for threats before any LLM call, while LLM Agents 2 and 3 populate a structured JSON Blackboard Slate containing the assigned queue, priority tag, confidence score, do_not_decide abstention status, and needs_human_review flag. Project boundaries explicitly exclude sending unapproved outbound replies (Agent 4 Reply Drafter runs on-demand with human SMTP sign-off), transmitting unredacted PII to cloud APIs, and automating security threats or incomplete inquiries.'
          ),
          p(
            'Evaluation Question: Within a Blackboard Slate pipeline, which model or tiered strategy among Gemini 3.5 Flash-Lite, Qwen3.5-9b (local), and OpenAI GPT-4o achieves the highest weighted accuracy, 3-run consistency, and failure resilience on held-out email triage cases while remaining cost-effective and privacy-compliant at scale?'
          ),

          // Section 3
          h1('3 Final Evaluation Method'),
          p(
            'All three candidate models were evaluated against the same 104-email held-out dataset using prompt ID EVAL-PROMPT-v2.0, LLM Classifier mode, Strict Benchmark enforcement (no silent fallback to code heuristics), and strict JSON output schema requirements. Unavoidable differences across environments were documented: (1) local Qwen3.5-9b ran in LM Studio with thinking turned off and temperature=0, whereas Gemini cloud calls fixed seed=42 with SDK default temperature (the dashboard does not override cloud temperature); (2) OpenAI GPT-4o was evaluated in a separate cloud run with seed=25 and logged only primary category and latency rather than Agent 3 queue, escalation, urgency, or token counts; and (3) each model left some rows unlogged due to phishing/content filtering or processing drops (Gemini 13, Qwen 6, GPT-4o 3). Nine extra dashboard test runs (3 gemini-4-hydrogen, 6 custom-model) were excluded as insufficient sample size.'
          ),
          styledTable(
            ['Method item', 'Final approach (verified against dashboard codebase)'],
            [
              ['Models and versions', 'Gemini 3.5 Flash-Lite (gemini-3.5-flash-lite, Google Cloud API); Qwen3.5-9b (qwen/qwen3.5-9b, local LM Studio via Cloudflare Tunnel); OpenAI GPT-4o (openai-GPT-4o, separate OpenAI Cloud API run)'],
              ['Final test set', '104 held-out emails (52 unique messages appearing twice) across 4 post-assigned groups: Common/Simple, Difficult/Complex, Ambiguous, and Insufficient Information (~10% Do Not Decide)'],
              ['Repeat procedure', 'Each email was tested 3 times on unique sessions (matching the dashboard Run 3x Benchmark workflow), plus 52 in-file duplicate pairs for cross-pair consistency auditing'],
              ['Prompt and output', 'EVAL-PROMPT-v2.0 strict JSON Blackboard Slate (Appendix 1); Agent 1 & Agent 5 execute deterministically in TypeScript (0 LLM tokens); Agents 2 & 3 return strict JSON'],
              ['Scoring & thresholds', 'Primary category 30%, destination queue 25%, Do Not Decide / escalation 20%, urgency within ±1 of key 15%, JSON format 10% (100% total). Scored via script & dashboard rubric (evaluation.ts) using Appendix 2 crosswalk. Production acceptance target: ≥85% weighted, ≥95% repeat consistency, ≤10% critical FN']
            ],
            [28, 72]
          ),

          // Section 4
          h1('4 Final Results'),
          p(
            'Gemini 3.5 Flash-Lite led on all three measures that govern where an email goes and whether a human sees it: Primary Category (89.0% vs. 76.5% for Qwen), Destination Queue (82.4% vs. 75.5%), and Escalation / Do Not Decide (89.0% vs. 62.2%). Qwen led on Urgency ±1 (98.8% vs. 93.7%), and both achieved 100% valid JSON formatting. Gemini finished with an 89.2% weighted total versus 79.1% for Qwen (88.8% vs. 77.6% on the 88 rows completed by both models).'
          ),
          p(
            'This 10.1-point difference is operationally decisive. Qwen frequently assigned a plausible department queue while marking critical emails—including production outages—as not requiring human review, causing its weighted score to overstate its readiness for automation. On the clean app-mapped categories (Support, Sales, Unclassified), Gemini’s category/queue accuracy (81.0%) slightly trailed Qwen (84.1%), yet Gemini still won overall (87.6% vs. 81.2%) because of its superior escalation judgment.'
          ),
          p(
            'OpenAI GPT-4o achieved 75.2% category accuracy across 101 logged emails (77.6% on the 85 emails completed by all three models, compared with 88.2% for Gemini and 75.3% for Qwen). GPT-4o scored 100% category accuracy on all 28 Difficult/Complex emails and led on Ambiguous emails (72.7%), but recognized only 2 of 10 Insufficient-Information emails (20%), typically guessing Customer Service on vague messages. Because queue, escalation, and urgency (60% of the rubric) were not logged in GPT-4o’s separate test, an overall weighted score cannot be computed.'
          ),
          styledTable(
            ['Measure', 'Weight', 'Gemini 3.5 Flash-Lite', 'Qwen3.5-9b (Local)', 'OpenAI GPT-4o (Separate)'],
            WEIGHTED_SCORECARD_ROWS.map((r) => [r.measure, r.weight, r.gemini, r.qwen, r.gpt4o]),
            [28, 10, 20, 20, 22]
          ),
          p('', { spaceAfter: 60 }),
          styledTable(
            ['Test group', 'Gemini 3.5 Flash-Lite', 'Qwen3.5-9b (Local)', 'OpenAI GPT-4o*', 'Key observation'],
            TEST_GROUP_ROWS.map((r) => [r.group, r.gemini, r.qwen, r.gpt4o, r.observation]),
            [18, 18, 18, 16, 30]
          ),
          p('*GPT-4o test-group percentages reflect primary category accuracy only.', { italic: true, color: TEXT_MUTED, size: 18 }),

          // Section 5
          h1('5 Reliability and Failure Analysis'),
          p(
            'Across identical test settings, repeat runs showed 100% consistency for Gemini across all 40 complete pairs (identical category, queue, urgency, and human-review flag), 100% category consistency for GPT-4o across 49 pairs, and 97.8% (45/46) for Qwen (one expense-report reminder shifted between Admin and Human Triage). However, consistency does not guarantee correctness—misclassifications repeated reliably.'
          ),
          p(
            'For email triage, false negatives (failing to escalate an email that needs human review) carry far greater business risk than false positives (flagging a routine email for review). Gemini produced 10 false negatives out of 51 required reviews (20%) and 0 false positives out of 40. Qwen produced 31 false negatives out of 57 (54%) and 6 false positives out of 41—critically missing 10 of 14 Critical-priority emails (71%), while Gemini missed 0 of 12.'
          ),
          callout(
            'Code-Level Discovery from Dashboard (server.ts — runCodeSanitizer)',
            'All models logged security_flag = NONE in the dashboard because Agent 1’s regex rules check for URL shorteners (bit.ly, tinyurl), IP-literal URLs, HTML/script tags, SQLi, and prompt-injection strings—not social-engineering invoice or bank-change fraud (BEC). As a result, phishing invoices E075 and E089 bypassed Agent 1 and Gemini routed E075 to Finance AP. In its separate run, GPT-4o flagged all 5 logged fraud rows as "not safe."'
          ),
          p('', { spaceAfter: 40 }),
          styledTable(
            ['Item', 'Gemini 3.5 Flash-Lite', 'Qwen3.5-9b (Local)', 'OpenAI GPT-4o (Separate)'],
            [
              ['Cases consistent across repeat pairs', '100% (40/40)', '97.8% (45/46)', '100% (49/49), category only'],
              ['False positives / False negatives', '0 FP / 10 FN (of 51)', '6 FP / 31 FN (of 57)', 'Not logged'],
              ['Most important failure type', 'Missed human review', 'Missed human review', 'Vague email not recognized (8/10)'],
              ['Failure with highest business impact', 'Phishing invoice routed to Finance AP (E075)', 'Critical cases not escalated: 10/14 (71%)', 'Unclear; escalation not logged']
            ],
            [28, 24, 24, 24]
          ),
          p('', { spaceAfter: 60 }),
          styledTable(
            ['Failure type', 'Frequency', 'Business impact', 'Example case', 'Required control'],
            [
              ['Missed human review', 'Gemini 10/51; Qwen 31/57', 'High: access, privacy, or outages proceed unchecked', 'E041 (data deletion), E001 (outage)', 'Deterministic rule forcing Human Review on privacy, access, security, and Critical cases'],
              ['BEC / payment fraud not flagged', 'security_flag=NONE on all dashboard runs; GPT-4o caught 5/5', 'High: credential theft or fraudulent wire transfer', 'E075, E089', 'Add dedicated BEC/bank-change detector + mandatory out-of-band phone verification'],
              ['Wrong queue on ambiguous ownership', 'Queue errors: Gemini 45%, Qwen 64%', 'Medium: routing delays and internal handoffs', 'E019, E025', 'Add dedicated Security, HR, Legal/Privacy, and Engineering queues'],
              ['Vague email not recognized', 'GPT-4o 8/10; Gemini 0/8; Qwen 0/8', 'Medium: routing based on guesses', 'E101, E103', 'Retain mandatory Insufficient Info / Do Not Decide abstention path']
            ],
            [18, 18, 22, 14, 28]
          ),

          // Section 6
          h1('6 Cost, Scalability, and Sensitivity Analysis'),
          p(
            'Gemini averaged 1,348 input and 235 output tokens per email (mean latency 5.8s, median 3.9s). Reconciling the dashboard against published pricing explains the two Gemini figures observed during testing: the dashboard’s DEFAULT_MODEL_PRICING table (src/constants/agents.ts) configures gemini-3.5-flash-lite at $0.000075/1k input ($0.075/1M) and $0.0003/1k output ($0.30/1M), yielding $0.00017 per email ($17.16 per 100k / $171.60 per 1M). Using conservative published list pricing ($0.30/1M input, $2.50/1M output via models.litellm.ai), Gemini costs $0.00099 per email ($99 per 100k / $992 per 1M). We evaluate scalability against the conservative published figure.'
          ),
          p(
            'Local Qwen3.5-9b incurs $0 API fees (computed as $0.00 in the dashboard) and ~$0.0003/email in estimated electricity (assuming a 200W workstation at $0.15/kWh), but its 36.2s mean latency makes 1M serial emails require ~10,000 machine-hours (>1 machine-year). GPT-4o matches the dashboard’s $0.0025/1k input and $0.01/1k output pricing ($2.50 / $10 per 1M), costing ~$0.0059/email ($590/100k; $5,900/1M) assuming ~1,350 input and 250 output tokens—roughly 6x Gemini’s published cost (and 34x its dashboard cost).'
          ),
          styledTable(
            ['Model', 'Rate basis', 'Cost / txn', '100,000 txns / yr', '1,000,000 txns / yr', 'Operating considerations'],
            COST_SCALABILITY_ROWS.map((r) => [r.model, r.rateBasis, r.costPerTxn, r.cost100k, r.cost1M, r.latencyAndNotes]),
            [20, 18, 10, 13, 13, 26]
          ),
          p('', { spaceAfter: 40 }),
          p(
            'Sensitivity Analysis: Our recommendation does not change with transaction volume (at 1M emails/year, Gemini costs under $700 more than Qwen’s estimated electricity while delivering 10.1 points higher weighted accuracy and 6x lower latency, whereas GPT-4o costs ~$4,900/year more than Gemini). Increasing weight on category or escalation widens Gemini’s lead; only an extreme weighting on urgency alone would favor Qwen. Under a strict "zero cloud egress" rule, Qwen is the only tested local option and would require mandatory human review on all high-risk mail. Using the dashboard’s Tiered Strategy Simulator (e.g., 85% Gemini / 15% GPT-4o second-pass on ambiguous cases) remains viable at ~$0.00173/email ($173 per 100k).'
          ),

          // Section 7
          h1('7 Operating Recommendation and Human Review'),
          p(
            'TriageIQ recommends a three-zone operating model implemented directly through the CommsIQ Forwarding queue architecture (Sales_Gold_Queue, Support_Tier1_Queue, Support_Tier2_Escalation, Finance_AP, Admin_Operations_Queue, Human_Triage_Queue, and Security_Quarantine_Queue). Routine emails that pass strict JSON validation, meet the confidence threshold (≥0.80), and contain zero security, payment, or privacy flags route directly to their department queue. Complex, ambiguous, hostile, or Do Not Decide emails escalate to Human_Triage_Queue. Suspected phishing, BEC payment/bank-change requests, and data deletion requests bypass AI automation entirely.'
          ),
          p(
            'In the dashboard’s Forwarding tab, Agent 4 (Reply Drafter) executes strictly on-demand rather than automatically during triage. Drafts are tagged AUTO_SEND_ELIGIBLE (only simple FAQs with confidence > 0.95 and Neutral sentiment), READY_FOR_APPROVAL (1-click staff review), or MANUAL_WRITE_REQUIRED (Hostile sentiment, urgency 5, or security flag), and outbound SMTP delivery requires explicit human confirmation. Customer service supervisors own the exception queue, audit a 5–10% weekly sample of auto-routed emails, log misroutes monthly, and rerun the 104-email test suite after any prompt or model update.'
          ),
          styledTable(
            ['Operating zone', 'Cases', 'Action & dashboard workflow'],
            [
              ['Automate', 'Normal-priority how-to support questions, sales inquiries, and quotes with confidence ≥ 0.80 and zero security, payment, or PII flags', 'Route directly to Sales_Gold_Queue or Support_Tier1_Queue; audit 5–10% weekly'],
              ['AI plus human review', 'Outages, account access, privacy, legal, contract threats, ambiguous multi-department emails, Do Not Decide / vague messages', 'Model suggests queue or routes to Human_Triage_Queue; staff confirm before action and approve Agent 4 draft'],
              ['Human only', 'Bank or payment changes, suspected phishing/BEC, data deletion requests, deceased-owner account access', 'Route to Security_Quarantine_Queue / Finance verification; staff verify identity out-of-band without relying on AI output']
            ],
            [20, 40, 40]
          ),

          // Section 8
          h1('8 Privacy, Security, and Limitations'),
          p(
            'Gemini 3.5 Flash-Lite and OpenAI GPT-4o were accessed via cloud APIs, meaning sanitized email text leaves the organization; production deployment requires enterprise zero-retention and zero-training agreements. Qwen3.5-9b ran locally in LM Studio accessed through a temporary Cloudflare tunnel and proxy, which was strictly for testing and is not a production security boundary. Within the CommsIQ application (server.ts), only Agent 2 (Classifier), Agent 3 (Router), and on-demand Agent 4 (Reply Drafter) call LLMs—Agent 1 (PII scrubbing & threat regex firewall) and Agent 5 (Token Telemetry Summary) execute 100% deterministically in code at zero LLM token cost. Server IMAP/SMTP routes enforce SSRF private-IP blocking and CRLF header sanitization, and API keys belong in protected server environment variables.'
          ),
          p(
            'The primary limitation of this evaluation is the use of 104 synthetic emails (52 duplicate pairs), which under-represent noisy real-world forwarding threads, attachments, and novel BEC phrasing; additionally, 13 Gemini and 6 Qwen rows went unlogged (largely phishing cases), and GPT-4o’s separate benchmark omitted queue, escalation, urgency, and token telemetry. Before full production rollout, TriageIQ recommends: (1) testing live IMAP/SMTP connectivity outside sandbox TLS interception, (2) adding deterministic BEC/bank-change and privacy keyword escalation rules to server.ts, and (3) running a two-week shadow-mode pilot on approved live traffic.'
          ),

          // Section 9
          h1('9 Final Decision'),
          bullet('Which model or model strategy should the organization use, and why? ', 'Deploy Gemini 3.5 Flash-Lite with deterministic PII scrubbing and rule-based escalation; it earned the highest weighted score (89.2%), 100% repeat consistency, and missed zero Critical alerts while costing ~6x less than GPT-4o.'),
          bullet('What are its most important strengths and weaknesses? ', 'Strengths are high accuracy on routine/complex mail (96.4%/91.9%), fast latency (5.8s mean), and strong Do Not Decide abstention (100%). Weaknesses are ambiguous multi-department routing (70.6%) and missing social-engineering BEC invoices that bypass regex checks.'),
          bullet('Where does it fail, and what is the business consequence? ', 'It missed 10/51 human-review cases and routed phishing invoice E075 to Finance AP, creating data-exposure or fraudulent-payment risk unless paired with deterministic escalation rules.'),
          bullet('Which cases may be automated, and which require human review? ', 'Automate only routine, normal-priority support and sales inquiries passing schema and confidence (≥0.80) checks; mandate human review for security, payment/bank changes, privacy, account access, Critical urgency, and vague emails.'),
          bullet('Does the decision change with volume, cost, or risk tolerance? ', 'Volume and cost do not change the choice; only a strict zero-cloud-egress mandate forces local Qwen3.5-9b, which would require tighter human-review rules and parallel GPU hardware.'),
          bullet('What should be validated before production use? ', 'Validate live IMAP/SMTP inbox syncing outside the sandbox, deploy deterministic BEC/privacy escalation rules, and complete a controlled shadow-mode pilot.'),
          callout(
            'Final Capstone Decision Statement',
            'Deploy Centelli CommsIQ powered by Gemini 3.5 Flash-Lite as a first-pass email triage assistant with deterministic PII scrubbing, rule-based BEC/privacy escalation, and mandatory human sign-off on all high-risk and low-confidence communications.'
          ),

          // Appendix Checklist
          h1('Appendix Submission Checklist'),
          p('☑  Appendix 1: Final prompt template (EVAL-PROMPT-v2.0), Router prompt, and deterministic Agent 1/5 specifications.'),
          p('☑  Section 3 & evaluation.ts: Evaluation measures, 30/25/20/15/10 scoring rubric, and acceptance thresholds.'),
          p('☑  104-email held-out test asset with reference answer keys (submitted separately / importable via dashboard CSV/JSON).'),
          p('☑  Auditable run log (one row per run with output, score, and failure classification; exportable via 6-sheet .xlsx in Analytics).'),
          p('☑  Representative successful and failed cases (E001, E019, E025, E041, E075, E089, E101, E103).'),
          p('☑  15-minute Final Presentation Deck (TriageIQ_IS4545_Final_Presentation.pptx) prepared for faculty and Centelli sponsors.'),

          // Appendix 3: Template vs v1.1 vs Dashboard Audit
          h1('Appendix 3: Template vs. v1.1 & Dashboard Reconciliation Log'),
          p(
            'Summary of corrections applied in v2.0 after comparing the blank IS 4545 Final Report Template, the team’s v1.1 draft, the separate OpenAI GPT-4o benchmark, and the Centelli CommsIQ dashboard source code:'
          ),
          styledTable(
            ['Section', 'Issue Type', 'v1.1 State', 'v2.0 Dashboard-Reconciled Update'],
            AUDIT_COMPARISON_ROWS.map((a) => [a.section, a.category, a.completedV11State, a.updatedV20Action]),
            [18, 18, 30, 34]
          )
        ]
      }
    ]
  });

  const buffer = await Packer.toBuffer(doc);
  const outPath = path.join(OUT_DIR, 'TriageIQ_IS4545_Final_Report_v2.0_Updated.docx');
  fs.writeFileSync(outPath, buffer);
  console.log(`Generated Word Report: ${outPath} (${buffer.length} bytes)`);
}

// ============================================================================
// 2. POWERPOINT DECK (IS 4545 Final Presentation Guidelines — 15.0 Min)
// ============================================================================
async function buildFinalPresentationPptx() {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333" x 7.5"
  pptx.author = 'Team TriageIQ (Andrew Nava, Ryan A., Evan P., Christopher M.)';
  pptx.company = 'KSU IS 4545 Capstone · Centelli CommsIQ';
  pptx.title = 'TriageIQ — AI Email Triage & Routing Final Presentation';
  pptx.subject = 'IS 4545 Final Presentation (15-Minute Executive Deck)';

  const C = {
    navy: '0F2744',
    indigo: '4338CA',
    indigoLight: 'EEF2FF',
    slate900: '0F172A',
    slate700: '334155',
    slate500: '64748B',
    slate200: 'E2E8F0',
    bg: 'F8FAFC',
    white: 'FFFFFF',
    emerald: '15803D',
    emeraldBg: 'DCFCE7',
    amber: 'B45309',
    amberBg: 'FEF3C7',
    red: 'B91C1C',
    redBg: 'FEE2E2'
  };

  function addSlideChrome(slide: PptxGenJS.Slide, slideData: (typeof PRESENTATION_SLIDES)[number], totalSlides: number) {
    slide.background = { color: C.bg };

    // Top thin accent bar
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.08, fill: { color: C.indigo }, line: { color: C.indigo } });

    // Kicker + Speaker/Time Meta
    const topicLabel =
      slideData.guidelineTopicNumber === 'Backup'
        ? 'OPTIONAL Q&A BACKUP SLIDE'
        : `SECTION ${slideData.guidelineTopicNumber} OF 10  ·  ${slideData.title.toUpperCase()}`;
    slide.addText(topicLabel, {
      x: 0.6,
      y: 0.22,
      w: 8.2,
      h: 0.28,
      fontFace: 'Calibri',
      fontSize: 10,
      bold: true,
      color: C.indigo
    });

    const timingLabel =
      slideData.durationMinutes > 0
        ? `Speaker: ${slideData.speaker}  |  ${slideData.durationMinutes.toFixed(1)} min`
        : `Speaker: ${slideData.speaker}`;
    slide.addText(timingLabel, {
      x: 8.8,
      y: 0.22,
      w: 3.93,
      h: 0.28,
      align: 'right',
      fontFace: 'Calibri',
      fontSize: 10,
      bold: true,
      color: C.slate500
    });

    // Finding-based Headline
    slide.addText(slideData.headline, {
      x: 0.6,
      y: 0.48,
      w: 12.13,
      h: 0.55,
      fontFace: 'Calibri',
      fontSize: 22,
      bold: true,
      color: C.navy,
      valign: 'middle'
    });

    // Hairline divider
    slide.addShape(pptx.ShapeType.line, {
      x: 0.6,
      y: 1.08,
      w: 12.13,
      h: 0,
      line: { color: C.slate200, width: 1.25 }
    });

    // Footer
    slide.addShape(pptx.ShapeType.line, {
      x: 0.6,
      y: 7.05,
      w: 12.13,
      h: 0,
      line: { color: C.slate200, width: 0.75 }
    });
    slide.addText('IS 4545 AI Capstone  ·  Team TriageIQ  ·  Centelli CommsIQ Industry Partner Project', {
      x: 0.6,
      y: 7.12,
      w: 9.0,
      h: 0.25,
      fontFace: 'Calibri',
      fontSize: 9.5,
      color: C.slate500
    });
    slide.addText(`Slide ${slideData.slideNumber} of ${totalSlides}`, {
      x: 10.5,
      y: 7.12,
      w: 2.23,
      h: 0.25,
      align: 'right',
      fontFace: 'Calibri',
      fontSize: 9.5,
      bold: true,
      color: C.slate500
    });

    slide.addNotes(slideData.speakerNotes);
  }

  function addCard(
    slide: PptxGenJS.Slide,
    x: number,
    y: number,
    w: number,
    h: number,
    opts?: { fill?: string; border?: string; topStripe?: string }
  ) {
    slide.addShape(pptx.ShapeType.roundRect, {
      x,
      y,
      w,
      h,
      rectRadius: 0.08,
      fill: { color: opts?.fill ?? C.white },
      line: { color: opts?.border ?? C.slate200, width: 1 }
    });
    if (opts?.topStripe) {
      slide.addShape(pptx.ShapeType.rect, {
        x: x + 0.02,
        y: y + 0.02,
        w: w - 0.04,
        h: 0.07,
        fill: { color: opts.topStripe },
        line: { color: opts.topStripe }
      });
    }
  }

  const tc = (text: string, options?: PptxGenJS.TableCellProps): PptxGenJS.TableCell => ({
    text,
    ...(options ? { options } : {})
  });

  const totalSlides = PRESENTATION_SLIDES.length;

  // --- SLIDE 1: TITLE & TEAM ---
  {
    const s1 = pptx.addSlide();
    const d = PRESENTATION_SLIDES[0];
    s1.background = { color: C.navy };
    s1.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.28, h: 7.5, fill: { color: C.indigo }, line: { color: C.indigo } });

    s1.addText('IS 4545 ARTIFICIAL INTELLIGENCE CAPSTONE  |  CENTELLI INDUSTRY PARTNER PROJECT', {
      x: 0.85,
      y: 0.85,
      w: 11.5,
      h: 0.35,
      fontFace: 'Calibri',
      fontSize: 12,
      bold: true,
      color: '93C5FD'
    });

    s1.addText('TriageIQ: AI Email Triage &\nRouting Model Evaluation', {
      x: 0.85,
      y: 1.45,
      w: 11.5,
      h: 1.7,
      fontFace: 'Calibri',
      fontSize: 40,
      bold: true,
      color: C.white
    });

    s1.addText('Controlled Held-Out Benchmark & Enterprise Operating Strategy on the Centelli CommsIQ Platform', {
      x: 0.85,
      y: 3.3,
      w: 10.8,
      h: 0.5,
      fontFace: 'Calibri',
      fontSize: 17,
      color: 'CBD5E1'
    });

    // 4 info tiles at bottom
    const metaCards = [
      { label: 'TEAM MEMBERS', val: 'Andrew Nava · Ryan A.\nEvan P. · Christopher M.' },
      { label: 'SELECTED USE CASE', val: 'Use Case #1\nEmail Triage & Routing' },
      { label: 'MODELS EVALUATED', val: 'Gemini 3.5 Flash-Lite · Qwen3.5-9b\nOpenAI GPT-4o (Separate)' },
      { label: 'DATE & FORMAT', val: 'December 13, 2026\n15.0-Minute Executive Brief' }
    ];
    metaCards.forEach((mc, idx) => {
      const cx = 0.85 + idx * 2.98;
      s1.addShape(pptx.ShapeType.roundRect, {
        x: cx,
        y: 4.55,
        w: 2.78,
        h: 1.65,
        rectRadius: 0.08,
        fill: { color: '17355C' },
        line: { color: '2B4C7E', width: 1 }
      });
      s1.addText(mc.label, {
        x: cx + 0.18,
        y: 4.72,
        w: 2.42,
        h: 0.28,
        fontFace: 'Calibri',
        fontSize: 10,
        bold: true,
        color: '93C5FD'
      });
      s1.addText(mc.val, {
        x: cx + 0.18,
        y: 5.08,
        w: 2.42,
        h: 0.95,
        fontFace: 'Calibri',
        fontSize: 13,
        bold: true,
        color: C.white
      });
    });

    s1.addNotes(d.speakerNotes);
  }

  // --- SLIDE 2: EXECUTIVE RECOMMENDATION ---
  {
    const s2 = pptx.addSlide();
    const d = PRESENTATION_SLIDES[1];
    addSlideChrome(s2, d, totalSlides);

    // Recommendation Hero Banner
    addCard(s2, 0.6, 1.25, 12.13, 1.05, { fill: C.indigoLight, border: 'A5B4FC' });
    s2.addText('RECOMMENDED STRATEGY', { x: 0.85, y: 1.35, w: 3.5, h: 0.22, fontFace: 'Calibri', fontSize: 10, bold: true, color: C.indigo });
    s2.addText(
      'Deploy Gemini 3.5 Flash-Lite as a first-pass triage assistant inside Centelli CommsIQ with deterministic PII scrubbing, rule-based escalation, and mandatory human review for high-risk mail.',
      { x: 0.85, y: 1.58, w: 11.6, h: 0.62, fontFace: 'Calibri', fontSize: 14.5, bold: true, color: C.navy }
    );

    // 3 Metric Tiles
    const kpis = [
      { label: 'WEIGHTED BENCHMARK SCORE', val: '89.2%', sub: 'vs. 79.1% Local Qwen3.5-9b (+10.1 pts)', col: C.indigo },
      { label: 'MISSED HUMAN ESCALATIONS', val: '20% (10/51)', sub: 'vs. 54% Qwen (31/57) · 0/12 Critical missed', col: C.emerald },
      { label: 'COST PER 100,000 EMAILS', val: '$99.00', sub: 'Published list ($17.16 at dashboard rate)', col: C.navy }
    ];
    kpis.forEach((k, idx) => {
      const kx = 0.6 + idx * 4.11;
      addCard(s2, kx, 2.48, 3.9, 1.55, { topStripe: k.col });
      s2.addText(k.label, { x: kx + 0.2, y: 2.66, w: 3.5, h: 0.25, fontFace: 'Calibri', fontSize: 10, bold: true, color: C.slate500 });
      s2.addText(k.val, { x: kx + 0.2, y: 2.94, w: 3.5, h: 0.55, fontFace: 'Calibri', fontSize: 28, bold: true, color: k.col });
      s2.addText(k.sub, { x: kx + 0.2, y: 3.55, w: 3.5, h: 0.35, fontFace: 'Calibri', fontSize: 11, color: C.slate700 });
    });

    // Bottom 2 Columns: Automation Boundary & Human-Review Trigger
    addCard(s2, 0.6, 4.22, 5.95, 2.58, { topStripe: C.emerald });
    s2.addText('AUTOMATION BOUNDARY (DIRECT QUEUE ROUTING)', { x: 0.82, y: 4.42, w: 5.5, h: 0.28, fontFace: 'Calibri', fontSize: 11, bold: true, color: C.emerald });
    s2.addText(
      '• Routine, normal-urgency support FAQs, sales inquiries, and quote requests\n• Must pass strict JSON schema validation (100% compliant)\n• Confidence ≥ 0.80 and zero security, payment, or privacy flags\n• Outbound replies stay on-demand in Forwarding tab',
      { x: 0.82, y: 4.78, w: 5.5, h: 1.85, fontFace: 'Calibri', fontSize: 13, color: C.slate700, valign: 'top' }
    );

    addCard(s2, 6.78, 4.22, 5.95, 2.58, { topStripe: C.red });
    s2.addText('MANDATORY HUMAN-REVIEW TRIGGERS', { x: 7.0, y: 4.42, w: 5.5, h: 0.28, fontFace: 'Calibri', fontSize: 11, bold: true, color: C.red });
    s2.addText(
      '• Security threats, suspected phishing, or BEC invoice/bank changes\n• Privacy / data deletion requests & account access issues\n• Critical urgency, Hostile sentiment, or confidence < 0.80\n• Vague / conflicting emails ("Insufficient Info / Do Not Decide")',
      { x: 7.0, y: 4.78, w: 5.5, h: 1.85, fontFace: 'Calibri', fontSize: 13, color: C.slate700, valign: 'top' }
    );
  }

  // --- SLIDE 3: BUSINESS TASK & EVALUATION QUESTION ---
  {
    const s3 = pptx.addSlide();
    const d = PRESENTATION_SLIDES[2];
    addSlideChrome(s3, d, totalSlides);

    const cols = [
      {
        title: '1. TODAY’S PROCESS & BOTTLENECK',
        stripe: C.amber,
        body: '• Shared corporate inboxes mix routine FAQs, high-value RFPs, outages, spam, and vague mail.\n• Operations staff manually read, prioritize, and forward every email.\n• Causes routing bottlenecks, inconsistent urgency scoring, and delayed SLAs.'
      },
      {
        title: '2. WHAT COMMSIQ AI PRODUCES',
        stripe: C.indigo,
        body: '• Agent 1 (Code): Scrubs PII & checks threats before any LLM call (0 tokens).\n• Agent 2 (LLM): 5-way category (+ Do Not Decide), intent, urgency (1–5), sentiment, confidence, metadata (account_id, requested_dates, party_size, estimated_value).\n• Agent 3 (LLM): Target queue & CRM action.'
      },
      {
        title: '3. HUMAN SCOPE & BOUNDARIES',
        stripe: C.slate700,
        body: '• Stays Human: Security threats, payment/bank changes, privacy deletions, and ambiguous/vague tickets.\n• Out of Scope: Unapproved outbound email replies (Agent 4 requires human sign-off) and unredacted PII sent to cloud APIs.'
      }
    ];

    cols.forEach((c, idx) => {
      const cx = 0.6 + idx * 4.11;
      addCard(s3, cx, 1.28, 3.9, 4.15, { topStripe: c.stripe });
      s3.addText(c.title, { x: cx + 0.2, y: 1.48, w: 3.5, h: 0.35, fontFace: 'Calibri', fontSize: 11.5, bold: true, color: C.navy });
      s3.addText(c.body, { x: cx + 0.2, y: 1.92, w: 3.5, h: 3.35, fontFace: 'Calibri', fontSize: 12.5, color: C.slate700, valign: 'top' });
    });

    addCard(s3, 0.6, 5.62, 12.13, 1.22, { fill: C.navy, border: C.navy });
    s3.addText('EVALUATION QUESTION ANSWERED', { x: 0.85, y: 5.74, w: 4.5, h: 0.24, fontFace: 'Calibri', fontSize: 10, bold: true, color: '93C5FD' });
    s3.addText(
      'Within a Blackboard Slate pipeline, which model or tiered strategy among Gemini 3.5 Flash-Lite, Qwen3.5-9b (local), and OpenAI GPT-4o achieves the highest weighted accuracy, 3-run consistency, and failure resilience on held-out triage cases while staying cost-effective and privacy-compliant?',
      { x: 0.85, y: 6.0, w: 11.6, h: 0.72, fontFace: 'Calibri', fontSize: 13.5, bold: true, color: C.white }
    );
  }

  // --- SLIDE 4: EVALUATION METHOD ---
  {
    const s4 = pptx.addSlide();
    const d = PRESENTATION_SLIDES[3];
    addSlideChrome(s4, d, totalSlides);

    // Left: Controlled Experiment Design
    addCard(s4, 0.6, 1.28, 6.75, 5.55, { topStripe: C.indigo });
    s4.addText('CONTROLLED COMPARISON & PROTOCOL', { x: 0.82, y: 1.48, w: 6.3, h: 0.3, fontFace: 'Calibri', fontSize: 12, bold: true, color: C.navy });

    s4.addTable(
      [
        [
          { text: 'Parameter', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10.5 } },
          { text: 'Controlled Setup', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10.5 } }
        ],
        [
          tc('Models & Access', { bold: true }),
          tc('Gemini 3.5 Flash-Lite (Cloud API, seed=42)\nQwen3.5-9b (Local LM Studio via Cloudflare Tunnel, temp=0)\nOpenAI GPT-4o (Separate Cloud API run, seed=25)')
        ],
        [
          tc('Datasets', { bold: true }),
          tc('50+ dev set; 104-email held-out set (52 messages × 2) across Common, Difficult, Ambiguous & Insufficient Info (~10%)')
        ],
        [
          tc('Repeat Procedure', { bold: true }),
          tc('3 runs per input on unique sessions; identical EVAL-PROMPT-v2.0 & strict JSON schema (Strict Benchmark = ON)')
        ],
        [
          tc('Fairness & Deviations', { bold: true }),
          tc('Same inputs/prompt/JSON format; cloud models ignored custom temp; GPT-4o logged category & latency only (101/104); 13 Gemini & 6 Qwen rows unlogged (phishing filters)')
        ]
      ],
      {
        x: 0.82,
        y: 1.88,
        w: 6.3,
        h: 4.75,
        colW: [1.85, 4.45],
        border: { pt: 0.75, color: C.slate200 },
        fontFace: 'Calibri',
        fontSize: 10.5,
        color: C.slate700,
        valign: 'middle'
      }
    );

    // Right: Predefined Rubric Weights & Thresholds
    addCard(s4, 7.55, 1.28, 5.18, 5.55, { topStripe: C.emerald });
    s4.addText('PREDEFINED RUBRIC & TARGET THRESHOLDS', { x: 7.77, y: 1.48, w: 4.75, h: 0.3, fontFace: 'Calibri', fontSize: 12, bold: true, color: C.navy });

    s4.addTable(
      [
        [
          { text: 'Measure', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10.5 } },
          { text: 'Weight', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10.5, align: 'center' } },
          { text: 'Min Target', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10.5, align: 'center' } }
        ],
        [tc('Primary Category'), tc('30%', { align: 'center', bold: true }), tc('≥ 85%', { align: 'center' })],
        [tc('Destination Queue'), tc('25%', { align: 'center', bold: true }), tc('≥ 80%', { align: 'center' })],
        [tc('Escalation / Do Not Decide'), tc('20%', { align: 'center', bold: true }), tc('≥ 85%', { align: 'center' })],
        [tc('Urgency (±1 of Key)'), tc('15%', { align: 'center', bold: true }), tc('≥ 90%', { align: 'center' })],
        [tc('JSON Format Compliance'), tc('10%', { align: 'center', bold: true }), tc('100%', { align: 'center' })],
        [
          tc('Weighted Total / Repeatability', { bold: true, fill: { color: C.indigoLight } }),
          tc('100%', { align: 'center', bold: true, fill: { color: C.indigoLight } }),
          tc('≥ 85% / ≥ 95%', { align: 'center', bold: true, fill: { color: C.indigoLight } })
        ]
      ],
      {
        x: 7.77,
        y: 1.88,
        w: 4.75,
        h: 3.3,
        colW: [2.45, 1.0, 1.3],
        border: { pt: 0.75, color: C.slate200 },
        fontFace: 'Calibri',
        fontSize: 10.5,
        color: C.slate700,
        valign: 'middle'
      }
    );

    addCard(s4, 7.77, 5.38, 4.75, 1.25, { fill: C.indigoLight, border: 'A5B4FC' });
    s4.addText('EXCLUSIONS LOGGED TRANSPARENTLY', { x: 7.95, y: 5.48, w: 4.4, h: 0.22, fontFace: 'Calibri', fontSize: 9.5, bold: true, color: C.indigo });
    s4.addText('3 gemini-4-hydrogen & 6 custom-model test runs excluded from benchmark due to insufficient sample size; Appendix 2 maps GPT-4o & app queues to the frozen answer key.', {
      x: 7.95,
      y: 5.73,
      w: 4.4,
      h: 0.8,
      fontFace: 'Calibri',
      fontSize: 10.5,
      color: C.slate700
    });
  }

  // --- SLIDE 5: WHAT CHANGED ALONG THE WAY ---
  {
    const s5 = pptx.addSlide();
    const d = PRESENTATION_SLIDES[4];
    addSlideChrome(s5, d, totalSlides);

    const changes = [
      {
        num: '01',
        title: 'Strict Benchmark & Prompt v2.0',
        why: 'Why Needed: Early models guessed departments on vague emails, and silent code fallbacks masked LLM failures.',
        taught: 'Lesson: Added explicit "Insufficient Info / Do Not Decide" class and Strict Benchmark logging so every API/schema failure is captured.'
      },
      {
        num: '02',
        title: 'Deterministic Code Firewall & Telemetry',
        why: 'Why Needed: Sending raw PII to cloud APIs violates data policy, and LLM telemetry added unnecessary latency & tokens.',
        taught: 'Lesson: Moved PII redaction (Agent 1) and token/cost summary (Agent 5) to deterministic TypeScript code (0 LLM tokens, <1ms).'
      },
      {
        num: '03',
        title: 'Frozen Crosswalk & On-Demand Drafting',
        why: 'Why Needed: App queues used 5 core categories vs. 12 answer-key departments, and auto-drafting slowed batch runs.',
        taught: 'Lesson: Froze Appendix 2 queue mapping before final scoring, disabled local Qwen thinking mode, and moved Agent 4 drafting to on-demand sign-off.'
      }
    ];

    changes.forEach((ch, idx) => {
      const cx = 0.6 + idx * 4.11;
      addCard(s5, cx, 1.28, 3.9, 4.35, { topStripe: C.indigo });
      s5.addText(ch.num, { x: cx + 0.2, y: 1.45, w: 0.8, h: 0.45, fontFace: 'Calibri', fontSize: 22, bold: true, color: C.indigo });
      s5.addText(ch.title, { x: cx + 0.2, y: 1.92, w: 3.5, h: 0.55, fontFace: 'Calibri', fontSize: 15, bold: true, color: C.navy });
      s5.addText(ch.why, { x: cx + 0.2, y: 2.55, w: 3.5, h: 1.35, fontFace: 'Calibri', fontSize: 12.5, color: C.slate700, valign: 'top' });
      s5.addShape(pptx.ShapeType.line, { x: cx + 0.2, y: 3.98, w: 3.5, h: 0, line: { color: C.slate200, width: 1 } });
      s5.addText(ch.taught, { x: cx + 0.2, y: 4.1, w: 3.5, h: 1.4, fontFace: 'Calibri', fontSize: 12.5, bold: true, color: C.slate900, valign: 'top' });
    });

    addCard(s5, 0.6, 5.8, 12.13, 1.0, { fill: C.indigoLight, border: 'A5B4FC' });
    s5.addText('DEVELOPMENT TESTING TAKEAWAY', { x: 0.85, y: 5.9, w: 4.5, h: 0.24, fontFace: 'Calibri', fontSize: 10, bold: true, color: C.indigo });
    s5.addText('Development testing proved that prompt rules alone cannot guarantee privacy or reliability—deterministic pre-LLM scrubbing and strict abstention boundaries are essential.', {
      x: 0.85,
      y: 6.16,
      w: 11.6,
      h: 0.52,
      fontFace: 'Calibri',
      fontSize: 13.5,
      bold: true,
      color: C.navy
    });
  }

  // --- SLIDE 6: FINAL RESULTS (WITH NATIVE BAR CHART + GROUP TABLE) ---
  {
    const s6 = pptx.addSlide();
    const d = PRESENTATION_SLIDES[5];
    addSlideChrome(s6, d, totalSlides);

    // Left: Native Bar Chart
    addCard(s6, 0.6, 1.28, 6.25, 4.35, { topStripe: C.indigo });
    s6.addText('HELD-OUT SCORECARD BY MEASURE (%)', { x: 0.82, y: 1.44, w: 5.8, h: 0.26, fontFace: 'Calibri', fontSize: 11.5, bold: true, color: C.navy });

    s6.addChart(
      pptx.ChartType.bar,
      [
        { name: 'Gemini 3.5 Flash-Lite', labels: ['Category (30%)', 'Queue (25%)', 'Escalation (20%)', 'Urgency ±1 (15%)', 'Weighted Total'], values: [89.0, 82.4, 89.0, 93.7, 89.2] },
        { name: 'Qwen3.5-9b (Local)', labels: ['Category (30%)', 'Queue (25%)', 'Escalation (20%)', 'Urgency ±1 (15%)', 'Weighted Total'], values: [76.5, 75.5, 62.2, 98.8, 79.1] },
        { name: 'OpenAI GPT-4o (Cat only)', labels: ['Category (30%)', 'Queue (25%)', 'Escalation (20%)', 'Urgency ±1 (15%)', 'Weighted Total'], values: [75.2, 0, 0, 0, 0] }
      ],
      {
        x: 0.78,
        y: 1.78,
        w: 5.9,
        h: 3.7,
        barDir: 'col',
        barGrouping: 'clustered',
        chartColors: [C.indigo, '64748B', 'D97706'],
        valAxisMinVal: 0,
        valAxisMaxVal: 100,
        valAxisMajorUnit: 20,
        showLegend: true,
        legendPos: 'b',
        legendFontSize: 9,
        catAxisLabelFontSize: 9,
        valAxisLabelFontSize: 9,
        showValue: true,
        dataLabelFontSize: 8
      }
    );

    // Right: Test Group Breakdown Table
    addCard(s6, 7.05, 1.28, 5.68, 4.35, { topStripe: C.emerald });
    s6.addText('RESULTS BY TEST GROUP (HELD-OUT SET)', { x: 7.25, y: 1.44, w: 5.3, h: 0.26, fontFace: 'Calibri', fontSize: 11.5, bold: true, color: C.navy });

    s6.addTable(
      [
        [
          { text: 'Group', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10 } },
          { text: 'Gemini', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10, align: 'center' } },
          { text: 'Qwen', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10, align: 'center' } },
          { text: 'GPT-4o*', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10, align: 'center' } }
        ],
        [tc('Common / Simple'), tc('96.4%', { align: 'center', bold: true }), tc('89.9%', { align: 'center' }), tc('73.2%*', { align: 'center' })],
        [tc('Difficult / Complex'), tc('91.9%', { align: 'center', bold: true }), tc('79.7%', { align: 'center' }), tc('100.0%*', { align: 'center', bold: true })],
        [tc('Ambiguous'), tc('70.6%', { align: 'center', bold: true }), tc('52.3%', { align: 'center' }), tc('72.7%*', { align: 'center', bold: true })],
        [tc('Insufficient Info'), tc('100.0%', { align: 'center', bold: true }), tc('100.0%', { align: 'center', bold: true }), tc('20.0%*', { align: 'center', color: C.red, bold: true })]
      ],
      {
        x: 7.25,
        y: 1.82,
        w: 5.28,
        h: 2.35,
        colW: [1.88, 1.1, 1.1, 1.2],
        border: { pt: 0.75, color: C.slate200 },
        fontFace: 'Calibri',
        fontSize: 10.5,
        color: C.slate700,
        valign: 'middle'
      }
    );

    s6.addText(
      '*GPT-4o logged category only (85 shared emails: Gemini 88.2%, GPT-4o 77.6%, Qwen 75.3%). Queue/escalation/urgency (60% of score) unlogged.\n• Both Gemini & Qwen achieved 100% JSON format compliance; on 88 shared rows Gemini scored 88.8% vs Qwen 77.6%.',
      { x: 7.25, y: 4.3, w: 5.28, h: 1.2, fontFace: 'Calibri', fontSize: 10.5, color: C.slate700 }
    );

    // Bottom Business Interpretation Banner
    addCard(s6, 0.6, 5.78, 12.13, 1.05, { fill: C.indigoLight, border: 'A5B4FC' });
    s6.addText('WHY THE +10.1-POINT DIFFERENCE MATTERS FOR THE BUSINESS', { x: 0.85, y: 5.88, w: 6.5, h: 0.24, fontFace: 'Calibri', fontSize: 10, bold: true, color: C.indigo });
    s6.addText(
      'Qwen’s 98.8% urgency score hides a severe safety gap: it routinely picked a general queue while missing human review (62.2%), including production outages. Gemini’s lead comes from escalation accuracy and consistent routing—not just a higher headline total.',
      { x: 0.85, y: 6.14, w: 11.6, h: 0.58, fontFace: 'Calibri', fontSize: 12.5, bold: true, color: C.navy }
    );
  }

  // --- SLIDE 7: RELIABILITY & FAILURE ANALYSIS ---
  {
    const s7 = pptx.addSlide();
    const d = PRESENTATION_SLIDES[6];
    addSlideChrome(s7, d, totalSlides);

    const stats = [
      { label: 'REPEAT CONSISTENCY (PAIRS)', val: '100% Gemini', sub: '40/40 pairs · Qwen 97.8% (45/46) · GPT-4o 100% cat', col: C.emerald },
      { label: 'FALSE NEGATIVES VS. POSITIVES', val: '10 FN / 0 FP', sub: 'Gemini (of 51) vs. Qwen 31 FN / 6 FP — FN carries top risk', col: C.red },
      { label: 'CRITICAL EMAILS MISSED', val: '0 / 12 Gemini', sub: 'vs. Qwen 10 / 14 missed (71% failure on Critical alerts)', col: C.amber }
    ];
    stats.forEach((st, idx) => {
      const sx = 0.6 + idx * 4.11;
      addCard(s7, sx, 1.26, 3.9, 1.38, { topStripe: st.col });
      s7.addText(st.label, { x: sx + 0.18, y: 1.42, w: 3.55, h: 0.22, fontFace: 'Calibri', fontSize: 9.5, bold: true, color: C.slate500 });
      s7.addText(st.val, { x: sx + 0.18, y: 1.66, w: 3.55, h: 0.44, fontFace: 'Calibri', fontSize: 21, bold: true, color: st.col });
      s7.addText(st.sub, { x: sx + 0.18, y: 2.14, w: 3.55, h: 0.4, fontFace: 'Calibri', fontSize: 10.5, color: C.slate700 });
    });

    addCard(s7, 0.6, 2.82, 12.13, 4.02, { topStripe: C.navy });
    s7.addText('COSTLIEST FAILURE TYPES, REAL EXAMPLES & MATCHING CONTROLS', { x: 0.82, y: 2.98, w: 8.5, h: 0.26, fontFace: 'Calibri', fontSize: 11.5, bold: true, color: C.navy });

    s7.addTable(
      [
        [
          { text: 'Failure Type', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10 } },
          { text: 'Observed Rate', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10 } },
          { text: 'Business Impact', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10 } },
          { text: 'Real Example', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10 } },
          { text: 'Required Control', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10 } }
        ],
        [
          tc('Missed human review (FN)', { bold: true }),
          tc('Gemini 10/51; Qwen 31/57'),
          tc('HIGH: Privacy, access, or outages proceed unchecked'),
          tc('E041 (data deletion)\nE001 (outage)'),
          tc('Deterministic rule forcing Human Review on privacy, access, security & Critical')
        ],
        [
          tc('Phishing / BEC invoice not flagged', { bold: true }),
          tc('security_flag=NONE in dashboard; GPT-4o flagged 5/5'),
          tc('HIGH: Fraudulent invoice routed to Finance AP (wire risk)'),
          tc('E075, E089\n(BEC invoice)'),
          tc('Expand Agent 1 regex for BEC/bank-change cues + out-of-band phone verify')
        ],
        [
          tc('Wrong queue on ambiguous mail', { bold: true }),
          tc('Gemini 45%; Qwen 64% in Ambiguous group'),
          tc('MEDIUM: SLA delays & cross-team handoffs'),
          tc('E019, E025'),
          tc('Add Security, HR, Legal/Privacy & Engineering destination queues')
        ],
        [
          tc('Vague email not abstained', { bold: true }),
          tc('GPT-4o 8/10; Gemini 0/8; Qwen 0/8'),
          tc('MEDIUM: Misrouting based on guesses'),
          tc('E101, E103'),
          tc('Enforce Do Not Decide abstention -> Human_Triage_Queue')
        ]
      ],
      {
        x: 0.82,
        y: 3.34,
        w: 11.7,
        h: 3.32,
        colW: [2.15, 2.0, 2.65, 1.55, 3.35],
        border: { pt: 0.75, color: C.slate200 },
        fontFace: 'Calibri',
        fontSize: 10,
        color: C.slate700,
        valign: 'middle'
      }
    );
  }

  // --- SLIDE 8: COST, SCALABILITY & SENSITIVITY ---
  {
    const s8 = pptx.addSlide();
    const d = PRESENTATION_SLIDES[7];
    addSlideChrome(s8, d, totalSlides);

    // Left: Native Annual Cost Chart (1M Emails/yr)
    addCard(s8, 0.6, 1.28, 5.45, 4.35, { topStripe: C.emerald });
    s8.addText('PROJECTED ANNUAL COST AT 1M EMAILS / YR (USD)', { x: 0.8, y: 1.44, w: 5.0, h: 0.26, fontFace: 'Calibri', fontSize: 11, bold: true, color: C.navy });

    s8.addChart(
      pptx.ChartType.bar,
      [
        {
          name: '1M Emails / Year ($USD)',
          labels: ['Gemini (Dashboard)', 'Qwen (Power Est.)', 'Gemini (Published)', 'GPT-4o (Est.)'],
          values: [171.6, 301.0, 992.0, 5900.0]
        }
      ],
      {
        x: 0.78,
        y: 1.82,
        w: 5.05,
        h: 3.65,
        barDir: 'col',
        chartColors: [C.emerald],
        valAxisMinVal: 0,
        valAxisMaxVal: 6500,
        valAxisMajorUnit: 1000,
        showLegend: false,
        catAxisLabelFontSize: 9.5,
        valAxisLabelFontSize: 9,
        showValue: true,
        dataLabelFontSize: 9.5,
        dataLabelFormatCode: '$#,##0'
      }
    );

    // Right: Table of Unit, 100k, 1M & Latency
    addCard(s8, 6.22, 1.28, 6.51, 4.35, { topStripe: C.indigo });
    s8.addText('COST ASSUMPTIONS & LATENCY AT SCALE', { x: 6.42, y: 1.44, w: 6.1, h: 0.26, fontFace: 'Calibri', fontSize: 11, bold: true, color: C.navy });

    s8.addTable(
      [
        [
          { text: 'Model', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 9.5 } },
          { text: 'Per Txn', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 9.5, align: 'right' } },
          { text: '100k/yr', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 9.5, align: 'right' } },
          { text: '1M/yr', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 9.5, align: 'right' } },
          { text: 'Mean Latency', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 9.5, align: 'right' } }
        ],
        [tc('Gemini (Published)*'), tc('$0.00099', { align: 'right' }), tc('$99', { align: 'right' }), tc('$992', { align: 'right', bold: true }), tc('5.8s', { align: 'right' })],
        [tc('Gemini (Dashboard)**'), tc('$0.00017', { align: 'right' }), tc('$17.16', { align: 'right' }), tc('$171.60', { align: 'right', bold: true }), tc('5.8s', { align: 'right' })],
        [tc('Qwen3.5-9b (Power)'), tc('~$0.00030', { align: 'right' }), tc('~$30', { align: 'right' }), tc('~$301', { align: 'right' }), tc('36.2s', { align: 'right', color: C.red, bold: true })],
        [tc('OpenAI GPT-4o (Est.)'), tc('~$0.00590', { align: 'right' }), tc('~$590', { align: 'right' }), tc('~$5,900', { align: 'right', color: C.red, bold: true }), tc('9.8s', { align: 'right' })]
      ],
      {
        x: 6.42,
        y: 1.82,
        w: 6.1,
        h: 2.35,
        colW: [2.05, 1.0, 0.95, 1.0, 1.1],
        border: { pt: 0.75, color: C.slate200 },
        fontFace: 'Calibri',
        fontSize: 9.5,
        color: C.slate700,
        valign: 'middle'
      }
    );

    s8.addText(
      '*Published (LiteLLM): $0.30/1M in, $2.50/1M out (1,348 in / 235 out tok). **Dashboard (agents.ts): $0.075/1M in, $0.30/1M out. Qwen: 200W @ $0.15/kWh; 1M serial emails ≈ 10,000 machine-hrs (>1 machine-year). GPT-4o: $2.50/$10 per 1M est. 1,350/250 tok.',
      { x: 6.42, y: 4.3, w: 6.1, h: 1.15, fontFace: 'Calibri', fontSize: 10, color: C.slate700 }
    );

    addCard(s8, 0.6, 5.78, 12.13, 1.05, { fill: C.indigoLight, border: 'A5B4FC' });
    s8.addText('SENSITIVITY & INTERIM COMPARISON', { x: 0.85, y: 5.88, w: 4.5, h: 0.24, fontFace: 'Calibri', fontSize: 10, bold: true, color: C.indigo });
    s8.addText(
      'Decision does NOT flip with volume (100k or 1M), higher escalation/category weights, or lower error tolerance (requires tighter rules, not GPT-4o). Only a strict zero-cloud-egress mandate shifts to local Qwen. Matches Interim direction with verified token counts.',
      { x: 0.85, y: 6.14, w: 11.6, h: 0.58, fontFace: 'Calibri', fontSize: 12.5, bold: true, color: C.navy }
    );
  }

  // --- SLIDE 9: OPERATING RECOMMENDATION & HUMAN REVIEW ---
  {
    const s9 = pptx.addSlide();
    const d = PRESENTATION_SLIDES[8];
    addSlideChrome(s9, d, totalSlides);

    const zones = [
      {
        title: 'ZONE 1: AUTOMATE',
        sub: 'Direct Queue Dispatch',
        stripe: C.emerald,
        bg: C.emeraldBg,
        text: '• Normal-priority how-to support, sales inquiries & quotes\n• Strict JSON valid & confidence ≥ 0.80\n• Zero security, payment, or PII flags\n• Queues: Sales_Gold_Queue, Support_Tier1_Queue\n• Control: Sample 5–10% weekly'
      },
      {
        title: 'ZONE 2: AI + HUMAN REVIEW',
        sub: 'Human_Triage_Queue & Sign-Off',
        stripe: C.amber,
        bg: C.amberBg,
        text: '• Outages, account access, privacy, legal, contract threats\n• Ambiguous multi-dept & vague Do Not Decide emails\n• Model suggests queue; staff confirm before action\n• Agent 4 Reply Drafter requires 1-click SMTP approval'
      },
      {
        title: 'ZONE 3: HUMAN ONLY',
        sub: 'Never Rely on AI Output',
        stripe: C.red,
        bg: C.redBg,
        text: '• Bank or payment detail changes (BEC risk)\n• Suspected phishing or security payloads\n• Privacy data deletion & deceased-owner access\n• Queues: Security_Quarantine_Queue, Finance verification\n• Staff verify identity via known phone number'
      }
    ];

    zones.forEach((z, idx) => {
      const zx = 0.6 + idx * 4.11;
      addCard(s9, zx, 1.28, 3.9, 4.25, { topStripe: z.stripe });
      s9.addShape(pptx.ShapeType.roundRect, { x: zx + 0.2, y: 1.48, w: 3.5, h: 0.56, rectRadius: 0.06, fill: { color: z.bg }, line: { color: z.bg } });
      s9.addText(z.title, { x: zx + 0.3, y: 1.52, w: 3.3, h: 0.26, fontFace: 'Calibri', fontSize: 11.5, bold: true, color: z.stripe });
      s9.addText(z.sub, { x: zx + 0.3, y: 1.76, w: 3.3, h: 0.22, fontFace: 'Calibri', fontSize: 9.5, color: C.slate700 });
      s9.addText(z.text, { x: zx + 0.2, y: 2.18, w: 3.5, h: 3.2, fontFace: 'Calibri', fontSize: 12, color: C.slate700, valign: 'top' });
    });

    addCard(s9, 0.6, 5.7, 12.13, 1.15, { fill: C.white, border: C.slate200, topStripe: C.navy });
    s9.addText('POST-DEPLOYMENT GOVERNANCE & OWNERSHIP', { x: 0.85, y: 5.84, w: 6.0, h: 0.24, fontFace: 'Calibri', fontSize: 10, bold: true, color: C.navy });
    s9.addText(
      '• Exception Ownership: Customer service supervisors own Human_Triage_Queue and weekly misroute/escalation audits.\n• Continuous Monitoring: Monthly review of false negatives, confidence threshold tuning, and full 104-email regression rerun after any prompt or model update.',
      { x: 0.85, y: 6.1, w: 11.6, h: 0.65, fontFace: 'Calibri', fontSize: 12, color: C.slate700 }
    );
  }

  // --- SLIDE 10: LIMITATIONS & FINAL DECISION ---
  {
    const s10 = pptx.addSlide();
    const d = PRESENTATION_SLIDES[9];
    addSlideChrome(s10, d, totalSlides);

    addCard(s10, 0.6, 1.28, 5.9, 4.1, { topStripe: C.amber });
    s10.addText('PRIVACY RISKS & EVALUATION LIMITATIONS', { x: 0.82, y: 1.48, w: 5.45, h: 0.28, fontFace: 'Calibri', fontSize: 11.5, bold: true, color: C.navy });
    s10.addText(
      '• Cloud Provider Risk: Gemini & GPT-4o process sanitized text off-premise—confirm zero data retention & training opt-out before live mail.\n• Local Tunnel Note: Cloudflare tunnel used for Qwen testing is not a production security architecture.\n• Synthetic Test Set: 104 synthetic emails (52 pairs) omit live mailbox noise and attachments.\n• Partial Logging: 13 Gemini & 6 Qwen rows unlogged (phishing); GPT-4o ran separately without queue/escalation logs.',
      { x: 0.82, y: 1.85, w: 5.45, h: 3.35, fontFace: 'Calibri', fontSize: 12, color: C.slate700, valign: 'top' }
    );

    addCard(s10, 6.73, 1.28, 6.0, 4.1, { topStripe: C.indigo });
    s10.addText('WHAT TO VALIDATE BEFORE PRODUCTION', { x: 6.95, y: 1.48, w: 5.55, h: 0.28, fontFace: 'Calibri', fontSize: 11.5, bold: true, color: C.navy });
    s10.addText(
      '1. Live IMAP & SMTP Validation: Test existing ConnectInboxModal & SmtpConfigModal routes outside the sandbox (sandbox intercepts port 993/465 TLS).\n\n2. Deterministic BEC & Privacy Rules: Add bank-change / invoice-fraud and privacy-deletion overrides in server.ts before go-live.\n\n3. Two-Week Shadow-Mode Pilot: Run CommsIQ alongside live staff triage on approved mail to confirm SLA latency and escalation recall.',
      { x: 6.95, y: 1.85, w: 5.55, h: 3.35, fontFace: 'Calibri', fontSize: 12, color: C.slate700, valign: 'top' }
    );

    addCard(s10, 0.6, 5.55, 12.13, 1.3, { fill: C.navy, border: C.navy });
    s10.addText('FINAL CAPSTONE DECISION', { x: 0.85, y: 5.68, w: 4.5, h: 0.24, fontFace: 'Calibri', fontSize: 10, bold: true, color: '93C5FD' });
    s10.addText(
      'Deploy Centelli CommsIQ powered by Gemini 3.5 Flash-Lite as a first-pass email triage assistant with deterministic PII scrubbing, rule-based BEC/privacy escalation, and mandatory human sign-off on high-risk mail.',
      { x: 0.85, y: 5.96, w: 11.6, h: 0.75, fontFace: 'Calibri', fontSize: 14.5, bold: true, color: C.white }
    );
  }

  // --- SLIDE 11: BACKUP SLIDE (DASHBOARD & GPT-4O RECONCILIATION) ---
  {
    const s11 = pptx.addSlide();
    const d = PRESENTATION_SLIDES[10];
    addSlideChrome(s11, d, totalSlides);

    addCard(s11, 0.6, 1.28, 12.13, 5.55, { topStripe: C.slate700 });
    s11.addText('DASHBOARD CODEBASE AUDIT & SEPARATE GPT-4O RECONCILIATION', { x: 0.82, y: 1.48, w: 11.6, h: 0.28, fontFace: 'Calibri', fontSize: 12, bold: true, color: C.navy });

    s11.addTable(
      [
        [
          { text: 'Topic', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10.5 } },
          { text: 'Report v1.1 Draft', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10.5 } },
          { text: 'Verified Dashboard / v2.0 Truth', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 10.5 } }
        ],
        [
          tc('AI vs. Code Agents', { bold: true }),
          tc('Claimed Telemetry uses AI'),
          tc('Agent 1 (Sanitizer) & Agent 5 (Telemetry) run deterministically in TypeScript (0 LLM tokens); Agents 2, 3 & on-demand 4 call LLMs.')
        ],
        [
          tc('Extracted Metadata', { bold: true }),
          tc('Listed event/request type & action items'),
          tc('Actual Blackboard schema extracts: account_id, requested_dates, party_size, estimated_value.')
        ],
        [
          tc('Gemini Cost ($0.00017)', { bold: true }),
          tc('Not tied back to dashboard pricing table'),
          tc('Exact match to DEFAULT_MODEL_PRICING in agents.ts ($0.075/1M in, $0.30/1M out) vs. LiteLLM published ($0.30/$2.50 = $0.00099).')
        ],
        [
          tc('GPT-4o Separate Test', { bold: true }),
          tc('Logged only category & latency'),
          tc('Tested externally (seed=25) across 12 departments mapped in Appendix 2; dashboard natively supports GPT-4o for full-slate runs.')
        ],
        [
          tc('BEC Phishing Miss', { bold: true }),
          tc('Flagged NONE across all dashboard runs'),
          tc('runCodeSanitizer checks URL shorteners/IP links/SQLi/XSS, missing invoice/bank-change BEC text (E075, E089).')
        ]
      ],
      {
        x: 0.82,
        y: 1.88,
        w: 11.7,
        h: 4.7,
        colW: [2.25, 3.3, 6.15],
        border: { pt: 0.75, color: C.slate200 },
        fontFace: 'Calibri',
        fontSize: 10.5,
        color: C.slate700,
        valign: 'middle'
      }
    );
  }

  const outPath = path.join(OUT_DIR, 'TriageIQ_IS4545_Final_Presentation.pptx');
  await pptx.writeFile({ fileName: outPath });
  const stat = fs.statSync(outPath);
  console.log(`Generated PowerPoint Presentation: ${outPath} (${stat.size} bytes)`);
}

async function main() {
  await buildUpdatedReportDocx();
  await buildFinalPresentationPptx();
}

main().catch((err) => {
  console.error('Failed to generate deliverables:', err);
  process.exit(1);
});
