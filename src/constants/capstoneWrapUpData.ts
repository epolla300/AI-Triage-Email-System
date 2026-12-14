export interface AuditComparisonRow {
  id: string;
  section: string;
  category: 'Placeholder / Typo' | 'Dashboard Discrepancy' | 'GPT-4o Reconciliation' | 'Template Compliance';
  severity: 'High' | 'Medium' | 'Info';
  blankTemplateRequirement: string;
  completedV11State: string;
  updatedV20Action: string;
}

export const AUDIT_COMPARISON_ROWS: AuditComparisonRow[] = [
  {
    id: 'AUD-01',
    section: 'Section 1 & Project Details',
    category: 'GPT-4o Reconciliation',
    severity: 'High',
    blankTemplateRequirement: 'List all evaluated models, versions, and key decision evidence consistently across summary and results.',
    completedV11State: 'Mentions OpenAI GPT-4o logged only category and latency (no weighted score), while Section 2 asks about "Gemminie 3.5 Flash-lite, Qwen3 8B, and the OpenAi GPT-4oachieves".',
    updatedV20Action: 'Standardized model names to Gemini 3.5 Flash-Lite, Qwen3.5-9b (LM Studio), and OpenAI GPT-4o. Clearly documented GPT-4o separate test scope (101/104 logged, seed=25, category + latency only, 60% of rubric unlogged) and reconciled with native OpenAI support in the dashboard.'
  },
  {
    id: 'AUD-02',
    section: 'Section 2: Business Task',
    category: 'Dashboard Discrepancy',
    severity: 'High',
    blankTemplateRequirement: 'In 150–200 words, state the business task, intended user, expected output, boundaries, and evaluation question.',
    completedV11State: 'Claims Agent 2 extracts "(intent, event/request type, party size, dates, and action items)" and claims every email produces a "deterministic JSON payload". Also contains typos ("Gemminie", "Qwen3 8B", "GPT-4oachieves").',
    updatedV20Action: 'Updated to match src/types/triage.ts and server.ts: deterministic Agent 1 sanitization precedes LLM Agents 2–3 on a Blackboard Slate, extracting intent, sentiment, urgency (1–5), confidence, do_not_decide, needs_human_review, and metadata (account_id, requested_dates, party_size, estimated_value). Fixed all typos within the 150–200 word limit.'
  },
  {
    id: 'AUD-03',
    section: 'Section 3: Evaluation Method',
    category: 'Dashboard Discrepancy',
    severity: 'Medium',
    blankTemplateRequirement: 'Confirm identical inputs, prompt, settings, repeat procedure (3 runs), weights, thresholds, and who checked results.',
    completedV11State: 'Notes "team verification pending" and "No pass threshold was recorded". Does not clearly explain why 104 emails = 52 pairs x 2 repeats in-file + 3 runs per session, or why cloud temperature differed from local Qwen temperature=0.',
    updatedV20Action: 'Documented exact dashboard settings from server.ts & AgentsTab.tsx: EVAL-PROMPT-v2.0, strictBenchmark=true (no silent fallback), Gemini seed=42 (SDK default temperature), OpenAI/LM Studio temp=0 (GPT-4o seed=25 separate run), rubric weights (30/25/20/15/10), and defined production acceptance thresholds (≥85% weighted, ≥95% consistency, ≤10% critical FN).'
  },
  {
    id: 'AUD-04',
    section: 'Section 4 & 5: Results Tables',
    category: 'Placeholder / Typo',
    severity: 'High',
    blankTemplateRequirement: 'Populate model comparison tables with evaluated model names and held-out test group results.',
    completedV11State: 'Left generic template headers "Model A | Model B | Optional Model C" on Pages 3 & 4 instead of actual model names, and omitted period at end of paragraph 2.',
    updatedV20Action: 'Replaced all generic headers with "Gemini 3.5 Flash-Lite | Qwen3.5-9b (Local) | OpenAI GPT-4o" and added complete sample counts and dashboard-aligned labels.'
  },
  {
    id: 'AUD-05',
    section: 'Section 5: Security & Phishing Gap',
    category: 'Dashboard Discrepancy',
    severity: 'High',
    blankTemplateRequirement: 'Explain failure types, false positives vs. false negatives, real example cases, and required controls.',
    completedV11State: 'States "Security flag NONE on every email, all models. Only GPT-4o marked the 5 logged fraud rows not safe" without explaining why the dashboard code missed them.',
    updatedV20Action: 'Added code-level root cause from server.ts (runCodeSanitizer): deterministic regexes detect URL shorteners, IP-literal URLs, HTML/script tags, SQLi, and prompt-injection strings, so social-engineering BEC / invoice fraud (E075, E089) bypassed Agent 1 with security_flag=NONE. Added required deterministic BEC/bank-change rule control.'
  },
  {
    id: 'AUD-06',
    section: 'Section 6: Cost & Scalability',
    category: 'Placeholder / Typo',
    severity: 'High',
    blankTemplateRequirement: 'Show cost per transaction, 100k/yr and 1M/yr projections with labeled assumptions, and sensitivity analysis.',
    completedV11State: 'Left an unremoved gray template placeholder "[Enter response]" directly above the Section 6 cost table on Page 5. Notes dashboard recorded $0.00017/email vs published $0.00099/email without citing dashboard pricing table.',
    updatedV20Action: 'Removed "[Enter response]" placeholder and reconciled both cost baselines using src/constants/agents.ts (DEFAULT_MODEL_PRICING): Dashboard configured rate for gemini-3.5-flash-lite ($0.075/1M in, $0.30/1M out = $0.00017/email, $17.16/100k) vs conservative published list rate ($0.30/1M in, $2.50/1M out = $0.00099/email, $99/100k), plus AnalyticsTab Tiered Simulator (85%/15% blend).'
  },
  {
    id: 'AUD-07',
    section: 'Section 7: Operating Workflow',
    category: 'Dashboard Discrepancy',
    severity: 'Medium',
    blankTemplateRequirement: 'Define Automate / AI + Human Review / Human Only operating zones, escalation triggers, ownership, and post-deployment monitoring.',
    completedV11State: 'Contains typo "escalated tohuman review" and describes general routing without linking to the dashboard’s actual Forwarding queues and on-demand Reply Drafter safety states.',
    updatedV20Action: 'Fixed typo and mapped zones directly to dashboard queues (Sales_Gold_Queue, Support_Tier1_Queue, Support_Tier2_Escalation, Finance_AP, Admin_Operations_Queue, Human_Triage_Queue, Security_Quarantine_Queue) and on-demand Agent 4 Reply Drafter states (AUTO_SEND_ELIGIBLE vs READY_FOR_APPROVAL vs MANUAL_WRITE_REQUIRED) with SMTP human sign-off.'
  },
  {
    id: 'AUD-08',
    section: 'Section 8: Privacy & Architecture',
    category: 'Dashboard Discrepancy',
    severity: 'High',
    blankTemplateRequirement: 'Document model access paths, data retention/privacy risks, security controls, and main evaluation limitations.',
    completedV11State: 'Incorrectly claims "The only functions AI has is Routing, Classification, Telemetry and the Response drafter agent" and leaves an empty gray placeholder box on Page 7.',
    updatedV20Action: 'Corrected factual architecture error: in server.ts and AgentsTab.tsx, BOTH Agent 1 (Sanitizer/PII Redactor) AND Agent 5 (Token Telemetry Summary) execute deterministically in TypeScript code (0 LLM tokens); only Agent 2 (Classifier), Agent 3 (Router), and on-demand Agent 4 (Reply Drafter) call an LLM. Documented SSRF IP blocking & CRLF sanitization on IMAP/SMTP routes and removed empty placeholder.'
  },
  {
    id: 'AUD-09',
    section: 'Section 9 & Appendices',
    category: 'Placeholder / Typo',
    severity: 'Medium',
    blankTemplateRequirement: 'Answer all 6 Final Decision questions in 1–3 sentences, state final decision, and complete Appendix Submission Checklist.',
    completedV11State: 'Ends with typo "Deploy or Triage IQ running Gemini 3.5 Flash-lite...", says IMAP needs to be built/tested, and leaves all 6 Appendix checklist boxes unchecked.',
    updatedV20Action: 'Corrected grammar ("Deploy TriageIQ running Gemini 3.5 Flash-Lite..."), noted IMAP/SMTP integration is already built in server.ts (requiring live non-sandbox TLS validation), updated checklist statuses, and documented Agent 1/2/3 pipeline + Appendix 2 mappings.'
  }
];

export const REPORT_METADATA = {
  teamName: 'TriageIQ',
  platformName: 'Centelli CommsIQ — AI Email Triage System',
  teamMembers: 'Andrew Nava, Ryan A., Evan P., Christopher M.',
  selectedUseCase: '1 — Email Triage & Routing',
  modelsEvaluated:
    'Gemini 3.5 Flash-Lite (gemini-3.5-flash-lite, Google Cloud API); Qwen3.5-9b (qwen/qwen3.5-9b, Local LM Studio via Cloudflare Tunnel); OpenAI GPT-4o (openai-GPT-4o, OpenAI Cloud API — separate benchmark)',
  submissionDate: 'December 13, 2026',
  versionLabel: 'Final Report v2.0 (Dashboard-Reconciled)'
};

export interface ScoreRow {
  measure: string;
  weight: string;
  gemini: string;
  qwen: string;
  gpt4o: string;
}

export const WEIGHTED_SCORECARD_ROWS: ScoreRow[] = [
  {
    measure: 'Primary Category Accuracy',
    weight: '30%',
    gemini: '89.0% (81/91)',
    qwen: '76.5% (75/98)',
    gpt4o: '75.2% (76/101)'
  },
  {
    measure: 'Destination Queue Accuracy',
    weight: '25%',
    gemini: '82.4% (75/91)',
    qwen: '75.5% (74/98)',
    gpt4o: 'Not logged'
  },
  {
    measure: 'Escalation / Do Not Decide Accuracy',
    weight: '20%',
    gemini: '89.0% (81/91)',
    qwen: '62.2% (61/98)',
    gpt4o: 'Not logged'
  },
  {
    measure: 'Urgency Calibration (±1 of Key)',
    weight: '15%',
    gemini: '93.7% (74/79)',
    qwen: '98.8% (85/86)',
    gpt4o: 'Not logged'
  },
  {
    measure: 'JSON Format Compliance',
    weight: '10%',
    gemini: '100.0% (91/91)',
    qwen: '100.0% (98/98)',
    gpt4o: '100.0% (101/101)*'
  },
  {
    measure: 'Weighted Total Score',
    weight: '100%',
    gemini: '89.2%',
    qwen: '79.1%',
    gpt4o: 'Not computable (60% unlogged)'
  }
];

export interface TestGroupRow {
  group: string;
  gemini: string;
  qwen: string;
  gpt4o: string;
  observation: string;
}

export const TEST_GROUP_ROWS: TestGroupRow[] = [
  {
    group: 'Common / Simple',
    gemini: '96.4% (Cat: 100%)',
    qwen: '89.9% (Cat: 92.1%)',
    gpt4o: '73.2%* (Cat only)',
    observation: 'Gemini achieved 100% category accuracy on routine requests; GPT-4o trailed due to taxonomy mapping differences.'
  },
  {
    group: 'Difficult / Complex',
    gemini: '91.9% (Cat: 92.3%)',
    qwen: '79.7% (Cat: 80.0%)',
    gpt4o: '100.0%* (28/28 Cat)',
    observation: 'GPT-4o was perfect on category for all 28 complex emails, while Gemini led overall multi-field routing.'
  },
  {
    group: 'Ambiguous',
    gemini: '70.6% (Cat: 63.6%)',
    qwen: '52.3% (Cat: 36.4%)',
    gpt4o: '72.7%* (Cat only)',
    observation: 'Ambiguous multi-department emails drove most queue errors (Gemini 45%, Qwen 64%); GPT-4o led on category.'
  },
  {
    group: 'Insufficient Information',
    gemini: '100.0%',
    qwen: '100.0%',
    gpt4o: '20.0%* (2/10 Cat)',
    observation: 'Gemini & Qwen properly abstained (Do Not Decide); GPT-4o guessed Customer Service on 8 of 10 vague emails.'
  }
];

export interface CostRow {
  model: string;
  rateBasis: string;
  costPerTxn: string;
  cost100k: string;
  cost1M: string;
  latencyAndNotes: string;
}

export const COST_SCALABILITY_ROWS: CostRow[] = [
  {
    model: 'Gemini 3.5 Flash-Lite (Published List)',
    rateBasis: '$0.30/1M in · $2.50/1M out (LiteLLM)',
    costPerTxn: '$0.00099',
    cost100k: '$99.00',
    cost1M: '$992.00',
    latencyAndNotes: 'Mean 5.8s, median 3.9s (1,348 in / 235 out tokens); cloud API egress.'
  },
  {
    model: 'Gemini 3.5 Flash-Lite (Dashboard Rate)',
    rateBasis: '$0.075/1M in · $0.30/1M out (agents.ts)',
    costPerTxn: '$0.00017',
    cost100k: '$17.16',
    cost1M: '$171.60',
    latencyAndNotes: 'Exact rate configured in dashboard DEFAULT_MODEL_PRICING; explains $0.00017 logged cost.'
  },
  {
    model: 'Qwen3.5-9b (Local LM Studio)',
    rateBasis: '$0 API fee · Est. 200W @ $0.15/kWh',
    costPerTxn: '~$0.00030',
    cost100k: '~$30.00',
    cost1M: '~$301.00',
    latencyAndNotes: 'Mean 36.2s; 1M serial emails ≈ 10,000 machine-hrs (>1 machine-year); zero cloud egress.'
  },
  {
    model: 'OpenAI GPT-4o (Separate Cloud Run)',
    rateBasis: '$2.50/1M in · $10.00/1M out (Est. 1,350/250 tok)',
    costPerTxn: '~$0.00590',
    cost100k: '~$590.00',
    cost1M: '~$5,900.00',
    latencyAndNotes: 'Mean 9.8s, median 9.1s; ~6x published Gemini cost (34x dashboard rate); tokens not logged.'
  }
];

export interface PresentationSlide {
  slideNumber: number;
  guidelineTopicNumber: string;
  title: string;
  headline: string;
  durationMinutes: number;
  speaker: string;
  visualType: 'title' | 'executive' | 'scope' | 'method' | 'changes' | 'scorecard' | 'reliability' | 'cost' | 'operating' | 'decision' | 'backup';
  bullets: string[];
  calloutLabel?: string;
  calloutValue?: string;
  speakerNotes: string;
}

export const PRESENTATION_SLIDES: PresentationSlide[] = [
  {
    slideNumber: 1,
    guidelineTopicNumber: '1',
    title: 'Title & Team',
    headline: 'TriageIQ: AI Email Triage & Routing Model Evaluation',
    durationMinutes: 1.0,
    speaker: 'Andrew Nava',
    visualType: 'title',
    bullets: [
      'Selected Use Case: #1 — Email Triage & Routing (Centelli CommsIQ Platform)',
      'Team TriageIQ: Andrew Nava, Ryan A., Evan P., Christopher M.',
      'Models Evaluated: Gemini 3.5 Flash-Lite (Cloud), Qwen3.5-9b (Local LM Studio), OpenAI GPT-4o (Separate Cloud Benchmark)',
      'Date: December 13, 2026 | KSU IS 4545 AI Capstone'
    ],
    calloutLabel: '15.0 Min Time Plan',
    calloutValue: 'All 4 members speak at section boundaries',
    speakerNotes:
      'Andrew (1.0 min): Welcome faculty and Centelli sponsors. Introduce Team TriageIQ, our selected Use Case (#1 Email Triage), and the three candidate models we evaluated inside and alongside our Centelli CommsIQ dashboard.'
  },
  {
    slideNumber: 2,
    guidelineTopicNumber: '2',
    title: 'Executive Recommendation',
    headline: 'Deploy Gemini 3.5 Flash-Lite with Mandatory Rule-Based Escalation',
    durationMinutes: 1.5,
    speaker: 'Andrew Nava',
    visualType: 'executive',
    bullets: [
      'One-Sentence Strategy: Use Gemini 3.5 Flash-Lite as a first-pass triage assistant with deterministic PII scrubbing and mandatory human review for high-risk mail.',
      'Strongest Evidence: 89.2% weighted score vs. 79.1% for Qwen3.5-9b, and 20% missed escalations (10/51) vs. 54% for Qwen (31/57).',
      'Automation Boundary: Auto-route only normal-urgency support FAQ, sales, and quote emails passing JSON validation with zero security/financial/privacy flags.',
      'Human-Review Trigger: Security threats, payment/bank changes, privacy/data deletion, account access, Critical urgency, low confidence (<0.80), or vague emails.'
    ],
    calloutLabel: 'Economics',
    calloutValue: '$99 / 100k emails (published) · $17.16 / 100k (dashboard rate)',
    speakerNotes:
      'Andrew (1.5 min): Lead with the recommendation so the sponsor knows the answer up front. Emphasize that Gemini wins not just on total score (89.2% vs 79.1%), but because it misses far fewer critical human escalations—at $99 per 100k emails published ($17.16 at dashboard rates). Hand off to Ryan for business scope and method.'
  },
  {
    slideNumber: 3,
    guidelineTopicNumber: '3',
    title: 'Business Task & Evaluation Question',
    headline: 'Shared Inboxes Need Fast Triage Without Dropping High-Risk Exceptions',
    durationMinutes: 1.0,
    speaker: 'Ryan A.',
    visualType: 'scope',
    bullets: [
      'Current Process & Bottleneck: Operations staff manually read unstructured mail, score urgency, and forward tickets—creating routing delays and inconsistent prioritization.',
      'What AI Produces: Strict JSON on a Blackboard Slate—category (5 classes), intent, urgency (1–5), sentiment, extracted metadata (account_id, dates, party_size, value), queue, and review flag.',
      'What Stays Human / Out of Scope: Final handling of security, payment/bank changes, privacy deletions, vague requests, and autonomous outbound email replies without approval.',
      'Evaluation Question: Which model delivers the highest weighted accuracy, 3-run consistency, and failure resilience on held-out triage cases while staying cost-effective and privacy-compliant?'
    ],
    calloutLabel: 'Privacy Boundary',
    calloutValue: 'Zero raw PII sent to cloud (scrubbed in code first)',
    speakerNotes:
      'Ryan (1.0 min): Explain who does the work today, what our 5-agent Blackboard pipeline produces vs. what stays with a human, and read our single evaluation question clearly.'
  },
  {
    slideNumber: 4,
    guidelineTopicNumber: '4',
    title: 'Evaluation Method',
    headline: 'Controlled 104-Email Held-Out Test With Predefined Weighted Rubric',
    durationMinutes: 1.5,
    speaker: 'Ryan A.',
    visualType: 'method',
    bullets: [
      'Models & Access: Gemini 3.5 Flash-Lite (Cloud API, seed=42), Qwen3.5-9b (Local LM Studio via Cloudflare Tunnel, temp=0), OpenAI GPT-4o (Separate Cloud API run, seed=25, category & latency logged).',
      'Test Sets: 50+ development cases; 104-email held-out final file (52 unique messages x2) spanning Common, Difficult/Complex, Ambiguous, and Insufficient Info (10/104 = ~10% Do Not Decide).',
      'Repeat & Control: 3 runs per input on unique sessions; identical EVAL-PROMPT-v2.0 and strict JSON output format (Strict Benchmark mode, no silent fallback).',
      'Rubric Weights & Thresholds: Category 30%, Queue 25%, Do Not Decide/Escalation 20%, Urgency ±1 15%, JSON Format 10% (Target threshold: ≥85% weighted, ≥95% consistency).'
    ],
    calloutLabel: 'Fairness Note',
    calloutValue: 'GPT-4o ran separately (logged category/latency only); 85 shared rows compared directly',
    speakerNotes:
      'Ryan (1.5 min): Cover exact model versions, access paths, 104-email held-out set, 3-repeat protocol, and the 30/25/20/15/10 weights. Be transparent that cloud models did not accept custom temperature overrides and GPT-4o was tested separately logging category and latency only. Hand off to Evan.'
  },
  {
    slideNumber: 5,
    guidelineTopicNumber: '5',
    title: 'What Changed Along the Way',
    headline: 'Development Testing Drove Three Key Guardrails Before Final Benchmarking',
    durationMinutes: 2.0,
    speaker: 'Evan P.',
    visualType: 'changes',
    bullets: [
      '1. Strict Benchmark & Prompt v2.0: Added explicit "Insufficient Info / Do Not Decide" category and disabled silent code fallback so API/schema drops log transparently.',
      '2. Deterministic Code Firewall & Telemetry: Moved PII redaction (Agent 1) and cost telemetry (Agent 5) into deterministic TypeScript code (0 LLM tokens) before cloud calls.',
      '3. Frozen Answer-Key Mapping & On-Demand Drafting: Built Appendix 2 department-to-queue mapping and moved Reply Drafter (Agent 4) to on-demand human sign-off in Forwarding.',
      'What Dev Testing Taught Us: Local Qwen needed thinking turned off for speed/JSON consistency, and unmapped department names caused artificial penalties without a frozen crosswalk.'
    ],
    calloutLabel: 'Architecture Gain',
    calloutValue: 'Agent 1 & Agent 5 execute in <1ms with 0 LLM tokens',
    speakerNotes:
      'Evan (2.0 min): Highlight the 3 major improvements since the Initial Report—Strict Benchmark + Do Not Decide prompt v2.0, deterministic code firewall/telemetry, and frozen queue mapping—and explain what development testing revealed.'
  },
  {
    slideNumber: 6,
    guidelineTopicNumber: '6',
    title: 'Final Results (Held-Out Test Set)',
    headline: 'Gemini Led by +10.1 Points (89.2% vs 79.1%) Where Business Risk Lives',
    durationMinutes: 2.0,
    speaker: 'Evan P.',
    visualType: 'scorecard',
    bullets: [
      'Weighted Totals: Gemini 3.5 Flash-Lite 89.2% (91 logged) vs. Qwen3.5-9b 79.1% (98 logged); on 88 shared rows: 88.8% vs. 77.6%.',
      'GPT-4o (Category Only): 75.2% overall (76/101) and 77.6% on 85 shared rows (vs. Gemini 88.2%, Qwen 75.3%); queue, escalation, and urgency (60% of rubric) were not logged.',
      'Test-Group Split: Gemini dominated Common (96.4%) and Difficult (91.9%); GPT-4o scored 100% category on Difficult (28/28) and led Ambiguous (72.7%), but missed 8/10 Insufficient-Info emails (20%).',
      'Why the Gap Matters: Qwen’s 98.8% urgency score masks its 62.2% escalation accuracy—it frequently chose a general queue while failing to flag Critical outages for human review.'
    ],
    calloutLabel: 'Optional <1m Demo',
    calloutValue: 'Live dashboard triage & 6-sheet scorecard export',
    speakerNotes:
      'Evan (2.0 min): Walk through the scorecard chart and test-group table. Emphasize why the 10.1-point gap is business-critical: Qwen looked deceptively close on urgency, but failed on escalation—the exact control that prevents customer outages and security misses. (If doing <1 min dashboard walkthrough, run it here.) Hand off to Christopher.'
  },
  {
    slideNumber: 7,
    guidelineTopicNumber: '7',
    title: 'Reliability & Failure Analysis',
    headline: 'Missed Human Review & BEC Fraud Pose Greater Risk Than Over-Escalation',
    durationMinutes: 1.5,
    speaker: 'Christopher M.',
    visualType: 'reliability',
    bullets: [
      'Repeat Consistency: Gemini 100% (40/40 pairs); GPT-4o 100% category (49/49); Qwen 97.8% (45/46 — shifted an expense reminder between Admin and Human Triage).',
      'False Negatives > False Positives: Missing a risky email (FN) risks fraud or data breach; over-escalating (FP) only costs minor review time. Gemini: 10 FN / 0 FP; Qwen: 31 FN (10/14 Critical!) / 6 FP.',
      'Real Example Cases: E075 & E089 (phishing invoice / bank change) passed Agent 1 regex with security_flag=NONE; Gemini routed E075 to Finance AP (only GPT-4o flagged all 5 logged fraud rows "not safe").',
      'Matching Controls: Add deterministic rules forcing Human Review on privacy, access, security, and Critical flags, plus a dedicated BEC/bank-change quarantine check.'
    ],
    calloutLabel: 'Critical Risk',
    calloutValue: 'Qwen missed 71% (10/14) of Critical emails; Gemini missed 0/12',
    speakerNotes:
      'Christopher (1.5 min): Present run-to-run consistency, explain why false negatives outweigh false positives, walk through E075/E089 and why Agent 1 regex missed BEC invoice fraud, and state the deterministic rule controls.'
  },
  {
    slideNumber: 8,
    guidelineTopicNumber: '8',
    title: 'Cost, Scalability & Sensitivity',
    headline: 'Gemini Scales to 1M Emails/Year for $172–$992 vs. $5,900 for GPT-4o',
    durationMinutes: 1.5,
    speaker: 'Christopher M.',
    visualType: 'cost',
    bullets: [
      'Unit & Annual Cost (100k / 1M): Gemini $0.00099 published ($99 / $992/yr) or $0.00017 dashboard rate ($17.16 / $171.60/yr); GPT-4o ~$0.0059 ($590 / $5,900/yr); Local Qwen ~$0.0003 power ($30 / $301/yr).',
      'Latency & Throughput: Gemini 5.8s mean (3.9s median); GPT-4o 9.8s; Local Qwen 36.2s mean — 1M emails takes ~10,000 machine-hours (>1 machine-year sequentially).',
      'Sensitivity Analysis: Volume, category weight, or escalation weight do NOT change the winner (GPT-4o is 6x–34x costlier; Gemini is <$700/yr over Qwen power at 1M/yr).',
      'Interim vs. Final Shift: Confirmed cloud API wins at enterprise scale; only a strict "zero cloud egress" mandate or extreme urgency-only weighting shifts the choice to local Qwen.'
    ],
    calloutLabel: 'Dashboard Match',
    calloutValue: 'Dashboard $0.00017/email traced directly to agents.ts pricing table',
    speakerNotes:
      'Christopher (1.5 min): Compare cost per email and 100k/1M projections, explicitly explaining both the dashboard rate ($0.00017) and conservative published rate ($0.00099). Note why Qwen cannot handle 1M serial emails on a laptop, and state sensitivity triggers. Hand off to Andrew.'
  },
  {
    slideNumber: 9,
    guidelineTopicNumber: '9',
    title: 'Operating Recommendation & Human Review',
    headline: 'Three-Zone Operating Model Keeps Humans in Control of Risky Decisions',
    durationMinutes: 1.5,
    speaker: 'Andrew Nava',
    visualType: 'operating',
    bullets: [
      'Zone 1 — Automate: Normal-priority support FAQs, sales inquiries, and quotes passing JSON validation with confidence ≥0.80 and zero risk flags → Direct queue routing + 5–10% weekly audit.',
      'Zone 2 — AI + Human Review: Outages, account access, privacy, legal, contract threats, ambiguous ownership, vague emails (Do Not Decide) → Model suggests queue; staff confirm before action.',
      'Zone 3 — Human Only: Bank/payment changes, suspected phishing, data deletion, deceased-owner access → Staff handle manually and verify identity; AI output not relied upon.',
      'Exception Ownership & Monitoring: Customer service supervisors own Human_Triage_Queue, review misroutes monthly, tune Agent 4 Reply Drafter sign-offs, and rerun the 104-email suite after any prompt/model change.'
    ],
    calloutLabel: 'Forwarding Control',
    calloutValue: 'Reply Drafter requires explicit human approval for SMTP send',
    speakerNotes:
      'Andrew (1.5 min): Walk through the 3 operating zones mapped to our Forwarding tab queues (Sales_Gold_Queue, Support_Tier1/2, Finance_AP, Human_Triage_Queue, Security_Quarantine_Queue), who owns exceptions, and post-deployment monitoring. Hand off to Evan for closing.'
  },
  {
    slideNumber: 10,
    guidelineTopicNumber: '10',
    title: 'Limitations & Final Decision',
    headline: 'Run Shadow-Mode Pilot on Live IMAP Before Full Production Rollout',
    durationMinutes: 1.5,
    speaker: 'Evan P.',
    visualType: 'decision',
    bullets: [
      'Privacy & Provider Risk: Cloud APIs (Gemini/GPT-4o) send sanitized text off-premise—confirm zero data retention & training opt-out; local Cloudflare test tunnel is not for production.',
      'Main Evaluation Limitation: 104 synthetic emails (52 pairs) exclude live mailbox noise; 13 Gemini & 6 Qwen rows went unlogged (mostly phishing); GPT-4o lacked queue/escalation logs.',
      'Pre-Production Validation: (1) Test live IMAP/SMTP outside sandbox TLS interception, (2) Add deterministic BEC/bank-change & privacy rules, (3) Run 2-week shadow-mode pilot.',
      'Final Decision (One Sentence): Deploy Centelli CommsIQ powered by Gemini 3.5 Flash-Lite as a first-pass triage assistant with deterministic PII scrubbing, rule-based BEC/privacy escalation, and mandatory human sign-off.'
    ],
    calloutLabel: 'Production Gate',
    calloutValue: 'Validate live IMAP/SMTP + BEC rules in shadow mode first',
    speakerNotes:
      'Evan (1.5 min): State the key cloud/tunnel privacy risks, honest evaluation limitations (synthetic data, missing phishing logs, GPT-4o partial logging), 3 pre-production validation steps, and close cleanly with the one-sentence final decision before Q&A.'
  },
  {
    slideNumber: 11,
    guidelineTopicNumber: 'Backup',
    title: 'Backup: Dashboard Architecture & Separate GPT-4o Reconciliation',
    headline: 'Reconciling v1.1 Report Claims With Actual CommsIQ Dashboard Code',
    durationMinutes: 0,
    speaker: 'Q&A Backup',
    visualType: 'backup',
    bullets: [
      'Code vs. LLM Split (server.ts): Agent 1 (Sanitizer/Luhn/PII redaction) and Agent 5 (Token Telemetry) run 100% deterministically in TypeScript (0 LLM tokens); Agents 2, 3, and on-demand 4 call the LLM.',
      'Extracted Metadata Schema: Extracts account_id, requested_dates, party_size, and estimated_value on the Blackboard Slate.',
      'Pricing Reconciliation: Dashboard DEFAULT_MODEL_PRICING uses $0.075/$0.30 per 1M for gemini-3.5-flash-lite ($0.00017/email) vs. LiteLLM published $0.30/$2.50 per 1M ($0.00099/email).',
      'GPT-4o Separate Testing: Tested externally (seed=25) with 12-department taxonomy mapped in Appendix 2; 3 gemini-4-hydrogen & 6 custom-model runs excluded due to low sample size.'
    ],
    calloutLabel: 'Optional Q&A Slide',
    calloutValue: 'Reference only if faculty or sponsor asks technical questions',
    speakerNotes:
      'Backup Slide (Use only during Q&A): Explains exact code behavior in server.ts and src/constants/agents.ts, pricing reconciliation, and how the separate GPT-4o run was mapped cleanly to the project rubric.'
  }
];

export const PRESENTATION_RUBRIC_CHECK = [
  { criterion: 'Business problem and scope', points: 10, slideRef: 'Slide 3' },
  { criterion: 'Evaluation method', points: 15, slideRef: 'Slide 4' },
  { criterion: 'Results and interpretation', points: 20, slideRef: 'Slides 5 & 6' },
  { criterion: 'Reliability, failures and risk', points: 15, slideRef: 'Slide 7' },
  { criterion: 'Cost, scalability and sensitivity', points: 10, slideRef: 'Slide 8' },
  { criterion: 'Recommendation and operating plan', points: 15, slideRef: 'Slides 2, 9 & 10' },
  { criterion: 'Slide design (headlines, readable, no clutter)', points: 5, slideRef: 'All Slides' },
  { criterion: 'Delivery and teamwork (all 4 speak)', points: 5, slideRef: 'Slides 1–10' },
  { criterion: 'Time (<= 15.0 minutes)', points: 5, slideRef: '15.0 min total' }
];
