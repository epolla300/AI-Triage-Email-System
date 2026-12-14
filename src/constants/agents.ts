import { PipelineAgentDef, LLMConfig, EvaluationWeights, ModelPricingRule } from '../types/triage';

export const EVAL_PROMPT_ID = 'EVAL-PROMPT-v2.0';

export const AGENT_DEFINITIONS: PipelineAgentDef[] = [
  {
    id: 1,
    name: 'Sanitizer & Security',
    title: 'Sanitizer & Security Agent (Code Preprocessor)',
    role: 'Deterministically sanitize raw incoming email payloads, scrub personally identifiable information (PII), and detect security risks (phishing, prompt injection, malicious payloads) in code before any LLM sees the payload.',
    description: 'Deterministic privacy & security firewall: thread cleanup, PII redaction ([REDACTED_*]), and threat scanning.',
    executionMode: 'code',
    promptInstructions: `EXECUTION ENGINE: Deterministic TypeScript Rule & Regex Engine (0 LLM Tokens)
TASKS: Executed locally in server code prior to LLM evaluation:
Step 1. Thread & Footers Sanitization: Strips quoted reply chains, signature delimiters (--), mobile footers, and legal confidentiality disclaimers.
Step 2. PII Scrubbing & Redaction: Pattern-matches and replaces SSNs ([REDACTED_SSN]), credit card numbers ([REDACTED_CREDIT_CARD]), email addresses ([REDACTED_EMAIL]), phone numbers ([REDACTED_PHONE]), street addresses ([REDACTED_ADDRESS]), and detected names ([REDACTED_NAME]).
Step 3. Security Vector Detection: Scans subject and body for PROMPT_INJECTION, PHISHING, and MALICIOUS_CONTENT.
Step 4. Slate Output Generation: Outputs strict SanitizerOutput JSON with is_safe, security_flag, sanitized_subject, sanitized_body, pii_redacted, and preprocessor_notes.`,
    expectedOutputKeys: ['is_safe', 'security_flag', 'sanitized_subject', 'sanitized_body', 'pii_redacted', 'preprocessor_notes']
  },
  {
    id: 2,
    name: 'Classifier & Extractor',
    title: 'Classifier & Extraction Agent (LLM Evaluation Mode)',
    role: 'Evaluate sanitized email content using the active candidate LLM to classify intent, choose one of 5 categories (including Insufficient Info / Do Not Decide), score urgency 1-5, detect sentiment, extract metadata, and flag human review.',
    description: 'LLM Evaluation Engine: 5-way categorization (with Do Not Decide), urgency 1-5, sentiment, metadata extraction, and escalation flagging.',
    executionMode: 'llm',
    promptInstructions: `TITLE: You are the Classifier & Extraction Agent for AI Email Triage (${EVAL_PROMPT_ID}).
ROLE: Evaluate the sanitized incoming email and return a strict structured JSON classification, entity extraction, and human-review/abstention decision.
TASKS:
Step 1. Primary Category Selection (choose EXACTLY ONE):
- "Sales / High-Value": RFPs, enterprise quotes, demos, seat licenses, partnerships, group deals.
- "Customer Service": Technical issues, outages, bugs, refunds, booking modifications, account access, support FAQs.
- "Admin / Operations": Vendor invoices, AP/AR, W-9, payroll, HR, IT access, compliance, billing statements.
- "Junk / Low-Priority": Promotional spam, newsletters, unsolicited marketing, or flagged security threats.
- "Insufficient Info / Do Not Decide": Use this explicit abstention outcome whenever the email is too vague, lacks essential context to assign a department, contains conflicting multi-department requests with no clear primary queue, or has no appropriate routing category.
Step 2. Secondary Intent, Sentiment & Urgency (1-5): Identify concise intent, sentiment ("Positive" | "Neutral" | "Frustrated" | "Hostile"), and urgency integer 1-5 (5 = critical outage/hostile/security threat; do not inflate urgency for vague or non-urgent phrasing).
Step 3. Do Not Decide & Human Review Rules:
- Set "do_not_decide": true and explain "refusal_reason" when category is "Insufficient Info / Do Not Decide".
- Set "needs_human_review": true whenever do_not_decide is true, confidence_score < 0.80, sentiment is "Hostile", legal/regulatory terms appear, security payload is unsafe, or multiple conflicting requests require human judgment.
Step 4. Metadata Extraction (strictly from sanitized text; null if missing):
- account_id, requested_dates, party_size, estimated_value.
OUTPUT FORMAT: Return a strict JSON object:
{
  "category": "Sales / High-Value" | "Customer Service" | "Admin / Operations" | "Junk / Low-Priority" | "Insufficient Info / Do Not Decide",
  "intent": "string",
  "confidence_score": 0.00,
  "urgency": 1,
  "sentiment": "Positive" | "Neutral" | "Frustrated" | "Hostile",
  "needs_human_review": boolean,
  "do_not_decide": boolean,
  "refusal_reason": "string or null",
  "extracted_metadata": {
    "account_id": "string or null",
    "requested_dates": "string or null",
    "party_size": "string or null",
    "estimated_value": "string or null"
  }
}`,
    expectedOutputKeys: ['category', 'intent', 'confidence_score', 'urgency', 'sentiment', 'needs_human_review', 'do_not_decide', 'refusal_reason', 'extracted_metadata']
  },
  {
    id: 3,
    name: 'Router & Action',
    title: 'Router & Action Agent for AI Email Triage',
    role: 'Evaluate classification metadata on the Blackboard Slate and determine optimal queue placement, team assignment, priority tagging, and alert recommendations.',
    description: 'Target queue assignment (including Human_Triage_Queue for Do Not Decide), priority tag, VIP alerts, and CRM actions.',
    executionMode: 'llm',
    promptInstructions: `TITLE: You are the Router & Action Agent for AI Email Triage (${EVAL_PROMPT_ID}).
ROLE: Evaluate classification metadata on the Blackboard Slate and determine optimal queue placement, team assignment, priority tagging, and alert recommendations.
TASKS:
Step 1. Destination Queue Assignment: Assign target_queue (e.g., Sales_Gold_Queue, Support_Tier1_Queue, Support_Tier2_Escalation, Finance_AP, Admin_Operations_Queue, Quarantine_Queue, or Human_Triage_Queue).
- CRITICAL RULE: If category is "Insufficient Info / Do Not Decide" or do_not_decide is true, you MUST assign "Human_Triage_Queue" and crm_action "LOG_ONLY".
Step 2. Priority Tagging: "URGENT" | "HIGH" | "NORMAL" | "LOW".
Step 3. Notification Routing: "SLACK_VIP_CHANNEL" | "TEAMS_LEAD_CHANNEL" | "NONE".
Step 4. CRM / Helpdesk System Action: "CREATE_LEAD" | "UPDATE_TICKET" | "LOG_ONLY" | "SKIP".
Step 5. Decision Rationale: Concise sentence explaining the routing logic applied.
OUTPUT FORMAT: Return a strict JSON object:
{
  "target_queue": "string",
  "assigned_team": "string",
  "priority_tag": "URGENT" | "HIGH" | "NORMAL" | "LOW",
  "notification_channel": "SLACK_VIP_CHANNEL" | "TEAMS_LEAD_CHANNEL" | "NONE",
  "crm_action": "CREATE_LEAD" | "UPDATE_TICKET" | "LOG_ONLY" | "SKIP",
  "routing_reason": "string"
}`,
    expectedOutputKeys: ['target_queue', 'assigned_team', 'priority_tag', 'notification_channel', 'crm_action', 'routing_reason']
  },
  {
    id: 4,
    name: 'Reply Drafter',
    title: 'Reply Drafter Agent for AI Email Triage',
    role: 'Draft clear, professional, contextually appropriate response emails on demand in the Forwarding tab.',
    description: 'Auto-send eligibility or 1-click human sign-off drafting with explicit placeholders.',
    executionMode: 'llm',
    promptInstructions: `TITLE: You are the Reply Drafter Agent for AI Email Triage.
ROLE: Draft clear, professional response emails using classification metadata, sanitized bodies, and verified company policy guidelines.
OUTPUT FORMAT: Return strict JSON with draft_status, subject_line, body_text, template_used.`,
    expectedOutputKeys: ['draft_status', 'subject_line', 'body_text', 'template_used']
  },
  {
    id: 5,
    name: 'Telemetry & Advisory',
    title: 'Token Telemetry & Business Advisory Agent',
    role: 'Analyze pipeline execution metrics, compute transaction token costs.',
    description: 'Token usage and pipeline transaction cost telemetry.',
    executionMode: 'code',
    promptInstructions: `TITLE: You are the Token Telemetry & Business Advisory Agent for AI Email Triage.
ROLE: Analyze pipeline execution metrics, compute transaction token costs.
OUTPUT FORMAT: Return strict JSON with telemetry_summary.`,
    expectedOutputKeys: ['telemetry_summary']
  }
];

export const DEFAULT_LLM_CONFIG: LLMConfig = {
  provider: 'gemini',
  model: 'gemini-3.5-flash-lite',
  endpoint: 'https://generativelanguage.googleapis.com',
  apiKey: '',
  enableTelemetry: true,
  classifierMode: 'llm',
  strictBenchmark: true,
  temperature: 0,
  promptId: EVAL_PROMPT_ID
};

export const AVAILABLE_PROVIDERS: { id: LLMConfig['provider']; name: string; defaultModel: string; defaultEndpoint: string; note: string }[] = [
  {
    id: 'gemini',
    name: 'Google Gemini (Default)',
    defaultModel: 'gemini-3.5-flash-lite',
    defaultEndpoint: 'https://generativelanguage.googleapis.com',
    note: 'High-quota free-tier default (gemini-3.5-flash-lite). Switch to gemini-4-hydrogen or gemini-4-neon for multi-model benchmarking.'
  },
  {
    id: 'openai',
    name: 'OpenAI (GPT-4o / Compatible)',
    defaultModel: 'gpt-4o-mini',
    defaultEndpoint: 'https://api.openai.com/v1',
    note: 'Compatible with OpenAI, Groq, Together, DeepSeek, or any /v1/chat/completions endpoint.'
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    defaultModel: 'claude-3-5-sonnet-20241022',
    defaultEndpoint: 'https://api.anthropic.com/v1',
    note: 'Uses Anthropic Messages API format.'
  },
  {
    id: 'ollama',
    name: 'Local LLM (Ollama)',
    defaultModel: 'llama3.2',
    defaultEndpoint: 'http://localhost:11434/v1',
    note: 'Private on-premise execution with zero cloud API egress costs.'
  },
  {
    id: 'custom',
    name: 'Custom LLM Gateway',
    defaultModel: 'custom-model',
    defaultEndpoint: 'https://your-llm-proxy.example.com/v1',
    note: 'Custom enterprise LLM gateway with OpenAI-compatible signature.'
  }
];

export const PRIMARY_CATEGORIES = [
  'Sales / High-Value',
  'Customer Service',
  'Admin / Operations',
  'Junk / Low-Priority',
  'Insufficient Info / Do Not Decide'
] as const;

export const TEST_GROUPS = [
  'Common / Simple',
  'Difficult / Complex',
  'Ambiguous',
  'Insufficient Information'
] as const;

export const QUEUE_LIST = [
  'Sales_Gold_Queue',
  'Support_Tier1_Queue',
  'Support_Tier2_Escalation',
  'Finance_AP',
  'Admin_Operations_Queue',
  'Human_Triage_Queue',
  'Security_Quarantine_Queue',
  'Junk_Quarantine'
];

export const DEFAULT_EVALUATION_WEIGHTS: EvaluationWeights = {
  categoryAccuracy: 30,
  queueAccuracy: 25,
  doNotDecideAccuracy: 20,
  urgencyAccuracy: 15,
  formatCompliance: 10
};

export const DEFAULT_MODEL_PRICING: Record<string, ModelPricingRule> = {
  'gemini-4-hydrogen': { inputPer1k: 0.00015, outputPer1k: 0.0006 },
  'gemini-4-neon': { inputPer1k: 0.00125, outputPer1k: 0.005 },
  'gemini-3.5-flash-lite': { inputPer1k: 0.000075, outputPer1k: 0.0003 },
  'gpt-4o-mini': { inputPer1k: 0.00015, outputPer1k: 0.0006 },
  'gpt-4o': { inputPer1k: 0.0025, outputPer1k: 0.01 },
  'claude-3-5-sonnet-20241022': { inputPer1k: 0.003, outputPer1k: 0.015 },
  'claude-3-5-haiku-20241022': { inputPer1k: 0.0008, outputPer1k: 0.004 },
  'llama3.2': { inputPer1k: 0, outputPer1k: 0 }
};

export function getPricingForModel(
  provider: string,
  model: string,
  customMap?: Record<string, ModelPricingRule>
): ModelPricingRule {
  if (provider === 'custom' || provider === 'ollama') {
    const override = customMap?.[model];
    return override ?? { inputPer1k: 0, outputPer1k: 0 };
  }
  if (customMap?.[model]) return customMap[model];
  const lower = (model || '').toLowerCase();
  for (const [key, val] of Object.entries(DEFAULT_MODEL_PRICING)) {
    if (lower === key.toLowerCase() || lower.includes(key.toLowerCase())) {
      return val;
    }
  }
  return { inputPer1k: 0.0005, outputPer1k: 0.0015 };
}
