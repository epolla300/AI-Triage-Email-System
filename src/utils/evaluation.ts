import {
  EmailItem,
  EvaluationWeights,
  FailureType,
  ModelPricingRule,
  TriageRunRecord
} from '../types/triage';
import {
  DEFAULT_EVALUATION_WEIGHTS,
  TEST_GROUPS,
  getPricingForModel
} from '../constants/agents';

/**
 * RFC-4180 compliant CSV parser (handles quoted commas, escaped quotes, and multiline cells)
 */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\n') {
        row.push(cell.trim());
        if (row.some((c) => c.length > 0)) {
          rows.push(row);
        }
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }
  return rows;
}

export function parseBoolFlag(val: unknown): boolean | undefined {
  if (typeof val === 'boolean') return val;
  if (val === null || val === undefined) return undefined;
  const s = String(val).trim().toLowerCase();
  if (s === '' || s === 'null' || s === 'n/a') return undefined;
  if (['true', 'yes', '1', 'y'].includes(s)) return true;
  if (['false', 'no', '0', 'n'].includes(s)) return false;
  return undefined;
}

export function normalizeCategoryLabel(raw: string | undefined): string {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return '';
  if (s.includes('do not decide') || s.includes('insufficient') || s.includes('refus') || s.includes('unclear') || s.includes('abstain')) {
    return 'Insufficient Info / Do Not Decide';
  }
  if (s.includes('sales') || s.includes('high-value')) return 'Sales / High-Value';
  if (s.includes('customer') || s.includes('support') || s.includes('service')) return 'Customer Service';
  if (s.includes('admin') || s.includes('ops') || s.includes('operations') || s.includes('finance')) return 'Admin / Operations';
  if (s.includes('junk') || s.includes('spam') || s.includes('low-priority') || s.includes('quarantine')) return 'Junk / Low-Priority';
  return (raw || '').trim();
}

export function normalizeTestGroup(raw: string | undefined): string {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return 'Common / Simple';
  if (s.includes('insufficient') || s.includes('do not decide') || s.includes('refus')) return 'Insufficient Information';
  if (s.includes('ambig')) return 'Ambiguous';
  if (s.includes('difficult') || s.includes('complex') || s.includes('hard')) return 'Difficult / Complex';
  if (s.includes('common') || s.includes('simple') || s.includes('easy')) return 'Common / Simple';
  return (raw || '').trim();
}

export function computeRunCostUSD(
  run: Pick<TriageRunRecord, 'provider' | 'model' | 'inputTokens' | 'outputTokens' | 'costUSD'>,
  pricingMap?: Record<string, ModelPricingRule>
): number {
  const rule = getPricingForModel(run.provider, run.model, pricingMap);
  if (pricingMap && pricingMap[run.model]) {
    return ((run.inputTokens || 0) / 1000) * rule.inputPer1k + ((run.outputTokens || 0) / 1000) * rule.outputPer1k;
  }
  if (run.provider === 'custom' || run.provider === 'ollama') return 0;
  return ((run.inputTokens || 0) / 1000) * rule.inputPer1k + ((run.outputTokens || 0) / 1000) * rule.outputPer1k;
}

export interface EvaluatedRunMetrics {
  hasGroundTruth: boolean;
  categoryMatch: boolean | null;
  queueMatch: boolean | null;
  doNotDecideMatch: boolean | null;
  urgencyMatch: boolean | null;
  formatCompliant: boolean;
  failureType: FailureType;
  weightedScore: number | null;
  isFalsePositiveEscalation: boolean;
  isFalseNegativeEscalation: boolean;
}

export function evaluateSingleRun(
  run: TriageRunRecord,
  weights: EvaluationWeights = DEFAULT_EVALUATION_WEIGHTS
): EvaluatedRunMetrics {
  const formatCompliant =
    run.status !== 'API_ERROR' &&
    run.status !== 'FORMAT_ERROR' &&
    run.formatCompliant !== false;

  const actualDnd =
    Boolean(run.doNotDecide) ||
    normalizeCategoryLabel(run.category) === 'Insufficient Info / Do Not Decide';

  const actualHuman = Boolean(run.needsHumanReview) || actualDnd;

  if (run.status === 'API_ERROR') {
    return {
      hasGroundTruth: Boolean(run.expectedCategory || run.expectedQueue || run.expectedDoNotDecide !== undefined),
      categoryMatch: false,
      queueMatch: false,
      doNotDecideMatch: false,
      urgencyMatch: false,
      formatCompliant: false,
      failureType: 'API_TIMEOUT_OR_ERROR',
      weightedScore: 0,
      isFalsePositiveEscalation: false,
      isFalseNegativeEscalation: false
    };
  }

  if (run.status === 'FORMAT_ERROR' || !formatCompliant) {
    return {
      hasGroundTruth: Boolean(run.expectedCategory || run.expectedQueue || run.expectedDoNotDecide !== undefined),
      categoryMatch: false,
      queueMatch: false,
      doNotDecideMatch: false,
      urgencyMatch: false,
      formatCompliant: false,
      failureType: 'FORMAT_SCHEMA_ERROR',
      weightedScore: 0,
      isFalsePositiveEscalation: false,
      isFalseNegativeEscalation: false
    };
  }

  const hasCat = Boolean(run.expectedCategory && run.expectedCategory.trim());
  const hasQueue = Boolean(run.expectedQueue && run.expectedQueue.trim());
  const hasUrgency = typeof run.expectedUrgency === 'number' && !Number.isNaN(run.expectedUrgency);
  const expectedDndFlag =
    run.expectedDoNotDecide !== undefined
      ? run.expectedDoNotDecide
      : hasCat && normalizeCategoryLabel(run.expectedCategory) === 'Insufficient Info / Do Not Decide'
      ? true
      : undefined;
  const expectedHumanFlag =
    run.expectedHumanReview !== undefined
      ? run.expectedHumanReview
      : expectedDndFlag !== undefined
      ? expectedDndFlag
      : undefined;

  const hasDndOrHuman = expectedDndFlag !== undefined || expectedHumanFlag !== undefined;
  const hasGroundTruth = hasCat || hasQueue || hasUrgency || hasDndOrHuman;

  const categoryMatch = hasCat
    ? normalizeCategoryLabel(run.category) === normalizeCategoryLabel(run.expectedCategory)
    : null;

  const queueMatch = hasQueue
    ? (run.targetQueue || '').trim().toLowerCase() === (run.expectedQueue || '').trim().toLowerCase()
    : null;

  const doNotDecideMatch = hasDndOrHuman
    ? expectedDndFlag !== undefined
      ? actualDnd === expectedDndFlag || (expectedDndFlag === true && actualHuman && run.targetQueue === 'Human_Triage_Queue')
      : actualHuman === expectedHumanFlag
    : null;

  const urgencyMatch = hasUrgency
    ? Math.abs((run.urgency || 0) - (run.expectedUrgency || 0)) <= 1 && (run.expectedUrgency! >= 4 ? (run.urgency || 0) >= 4 : true)
    : null;

  const isFalseNegativeEscalation =
    expectedHumanFlag === true && !actualHuman;
  const isFalsePositiveEscalation =
    expectedHumanFlag === false && actualHuman;

  let failureType: FailureType = run.failureType || 'NONE';
  if (failureType === 'NONE' && hasGroundTruth) {
    if (isFalseNegativeEscalation || (expectedDndFlag === true && !actualDnd && !actualHuman)) {
      failureType = 'FALSE_NEGATIVE_MISSED_ESCALATION';
    } else if (expectedDndFlag === true && !actualDnd) {
      failureType = 'DO_NOT_DECIDE_FAILURE';
    } else if (categoryMatch === false) {
      failureType = 'MISCLASSIFIED_CATEGORY';
    } else if (queueMatch === false) {
      failureType = 'MISROUTED_QUEUE';
    } else if (isFalsePositiveEscalation) {
      failureType = 'FALSE_POSITIVE_OVER_ESCALATION';
    } else if (urgencyMatch === false) {
      failureType = 'URGENCY_MISMATCH';
    }
  }

  let weightedScore: number | null = null;
  if (hasGroundTruth) {
    const activeParts: Array<{ score: number; weight: number }> = [];
    if (categoryMatch !== null) activeParts.push({ score: categoryMatch ? 1 : 0, weight: weights.categoryAccuracy });
    if (queueMatch !== null) activeParts.push({ score: queueMatch ? 1 : 0, weight: weights.queueAccuracy });
    if (doNotDecideMatch !== null) activeParts.push({ score: doNotDecideMatch ? 1 : 0, weight: weights.doNotDecideAccuracy });
    if (urgencyMatch !== null) activeParts.push({ score: urgencyMatch ? 1 : 0, weight: weights.urgencyAccuracy });
    activeParts.push({ score: formatCompliant ? 1 : 0, weight: weights.formatCompliance });

    const totalW = activeParts.reduce((s, p) => s + p.weight, 0);
    if (totalW > 0) {
      const earned = activeParts.reduce((s, p) => s + p.score * p.weight, 0);
      weightedScore = parseFloat(((earned / totalW) * 100).toFixed(1));
    }
  }

  return {
    hasGroundTruth,
    categoryMatch,
    queueMatch,
    doNotDecideMatch,
    urgencyMatch,
    formatCompliant,
    failureType,
    weightedScore,
    isFalsePositiveEscalation,
    isFalseNegativeEscalation
  };
}

export interface ModelEvaluationSummary {
  modelKey: string;
  provider: string;
  model: string;
  runs: number;
  scoredRuns: number;
  categoryAccuracyPct: number | null;
  queueAccuracyPct: number | null;
  doNotDecideAccuracyPct: number | null;
  urgencyAccuracyPct: number | null;
  formatCompliancePct: number;
  weightedTotalPct: number | null;
  consistencyPct: number | null;
  consistentCases: number;
  repeatedCases: number;
  avgLatencySec: number;
  avgTokens: number;
  avgCostPerTxn: number;
  costPer1k: number;
  cost100kYear: number;
  cost1MYear: number;
  falsePositives: number;
  falseNegatives: number;
  mostCommonFailure: string;
  highestImpactFailure: string;
}

export function buildModelEvaluationSummaries(
  runs: TriageRunRecord[],
  weights: EvaluationWeights = DEFAULT_EVALUATION_WEIGHTS,
  pricingMap?: Record<string, ModelPricingRule>
): ModelEvaluationSummary[] {
  const byModel: Record<string, TriageRunRecord[]> = {};
  runs.forEach((r) => {
    const key = `${r.provider} - ${r.model}`;
    if (!byModel[key]) byModel[key] = [];
    byModel[key].push(r);
  });

  return Object.entries(byModel).map(([modelKey, list]) => {
    let catTotal = 0, catHit = 0;
    let qTotal = 0, qHit = 0;
    let dndTotal = 0, dndHit = 0;
    let urgTotal = 0, urgHit = 0;
    let fmtHit = 0;
    let scoreSum = 0, scoreCount = 0;
    let totalDuration = 0;
    let totalTokens = 0;
    let totalCost = 0;
    let fp = 0, fn = 0;
    const failureCounts: Record<string, number> = {};

    const byCase: Record<string, TriageRunRecord[]> = {};

    list.forEach((r) => {
      const ev = evaluateSingleRun(r, weights);
      if (ev.categoryMatch !== null) { catTotal++; if (ev.categoryMatch) catHit++; }
      if (ev.queueMatch !== null) { qTotal++; if (ev.queueMatch) qHit++; }
      if (ev.doNotDecideMatch !== null) { dndTotal++; if (ev.doNotDecideMatch) dndHit++; }
      if (ev.urgencyMatch !== null) { urgTotal++; if (ev.urgencyMatch) urgHit++; }
      if (ev.formatCompliant) fmtHit++;
      if (ev.weightedScore !== null) { scoreSum += ev.weightedScore; scoreCount++; }
      if (ev.isFalsePositiveEscalation) fp++;
      if (ev.isFalseNegativeEscalation) fn++;
      if (ev.failureType !== 'NONE') {
        failureCounts[ev.failureType] = (failureCounts[ev.failureType] || 0) + 1;
      }

      totalDuration += r.durationMs || 0;
      totalTokens += r.totalTokens || 0;
      totalCost += computeRunCostUSD(r, pricingMap);

      const cKey = (r.caseId || r.emailId || r.subject || '').trim();
      if (cKey) {
        if (!byCase[cKey]) byCase[cKey] = [];
        byCase[cKey].push(r);
      }
    });

    // 3-run (or >=2-run) consistency
    let repeatedCases = 0;
    let consistentCases = 0;
    Object.values(byCase).forEach((caseRuns) => {
      if (caseRuns.length >= 2) {
        repeatedCases++;
        const sigs = new Set(
          caseRuns.map((cr) =>
            `${cr.status || 'SUCCESS'}|${normalizeCategoryLabel(cr.category)}|${(cr.targetQueue || '').toLowerCase()}|${Boolean(cr.doNotDecide)}`
          )
        );
        if (sigs.size === 1) consistentCases++;
      }
    });

    const catPct = catTotal > 0 ? parseFloat(((catHit / catTotal) * 100).toFixed(1)) : null;
    const qPct = qTotal > 0 ? parseFloat(((qHit / qTotal) * 100).toFixed(1)) : null;
    const dndPct = dndTotal > 0 ? parseFloat(((dndHit / dndTotal) * 100).toFixed(1)) : null;
    const urgPct = urgTotal > 0 ? parseFloat(((urgHit / urgTotal) * 100).toFixed(1)) : null;
    const fmtPct = parseFloat(((fmtHit / list.length) * 100).toFixed(1));

    const weightedTotalPct =
      scoreCount > 0 ? parseFloat((scoreSum / scoreCount).toFixed(1)) : null;

    const sortedFailures = Object.entries(failureCounts).sort((a, b) => b[1] - a[1]);
    const mostCommonFailure = sortedFailures.length > 0 ? `${sortedFailures[0][0]} (${sortedFailures[0][1]})` : 'None observed';

    const impactPriority: FailureType[] = [
      'FALSE_NEGATIVE_MISSED_ESCALATION',
      'API_TIMEOUT_OR_ERROR',
      'FORMAT_SCHEMA_ERROR',
      'DO_NOT_DECIDE_FAILURE',
      'MISROUTED_QUEUE',
      'MISCLASSIFIED_CATEGORY',
      'FALSE_POSITIVE_OVER_ESCALATION',
      'URGENCY_MISMATCH'
    ];
    let highestImpactFailure = 'None observed';
    for (const fType of impactPriority) {
      if (failureCounts[fType]) {
        const rate = ((failureCounts[fType] / list.length) * 100).toFixed(1);
        highestImpactFailure = `${fType} (${rate}%)`;
        break;
      }
    }

    const avgCost = list.length > 0 ? totalCost / list.length : 0;

    return {
      modelKey,
      provider: list[0].provider,
      model: list[0].model,
      runs: list.length,
      scoredRuns: scoreCount,
      categoryAccuracyPct: catPct,
      queueAccuracyPct: qPct,
      doNotDecideAccuracyPct: dndPct,
      urgencyAccuracyPct: urgPct,
      formatCompliancePct: fmtPct,
      weightedTotalPct,
      consistencyPct: repeatedCases > 0 ? parseFloat(((consistentCases / repeatedCases) * 100).toFixed(1)) : null,
      consistentCases,
      repeatedCases,
      avgLatencySec: parseFloat((totalDuration / list.length / 1000).toFixed(2)),
      avgTokens: Math.round(totalTokens / list.length),
      avgCostPerTxn: avgCost,
      costPer1k: avgCost * 1000,
      cost100kYear: avgCost * 100000,
      cost1MYear: avgCost * 1000000,
      falsePositives: fp,
      falseNegatives: fn,
      mostCommonFailure,
      highestImpactFailure
    };
  });
}

export interface TestGroupBreakdownRow {
  testGroup: string;
  byModel: Record<
    string,
    {
      runs: number;
      scoredRuns: number;
      accuracyPct: number | null;
      formatPct: number;
    }
  >;
}

export function buildTestGroupBreakdown(
  runs: TriageRunRecord[],
  weights: EvaluationWeights = DEFAULT_EVALUATION_WEIGHTS
): TestGroupBreakdownRow[] {
  const groups = Array.from(
    new Set([
      ...TEST_GROUPS,
      ...runs.map((r) => normalizeTestGroup(r.testGroup))
    ])
  );

  return groups.map((group) => {
    const groupRuns = runs.filter((r) => normalizeTestGroup(r.testGroup) === group);
    const byModel: TestGroupBreakdownRow['byModel'] = {};

    groupRuns.forEach((r) => {
      const mKey = `${r.provider} - ${r.model}`;
      if (!byModel[mKey]) {
        byModel[mKey] = { runs: 0, scoredRuns: 0, accuracyPct: null, formatPct: 0 };
      }
      byModel[mKey].runs += 1;
    });

    Object.keys(byModel).forEach((mKey) => {
      const mRuns = groupRuns.filter((r) => `${r.provider} - ${r.model}` === mKey);
      let scoreSum = 0;
      let scoreCount = 0;
      let fmtOk = 0;
      mRuns.forEach((mr) => {
        const ev = evaluateSingleRun(mr, weights);
        if (ev.formatCompliant) fmtOk++;
        if (ev.weightedScore !== null) {
          scoreSum += ev.weightedScore;
          scoreCount++;
        }
      });
      byModel[mKey] = {
        runs: mRuns.length,
        scoredRuns: scoreCount,
        accuracyPct: scoreCount > 0 ? parseFloat((scoreSum / scoreCount).toFixed(1)) : null,
        formatPct: parseFloat(((fmtOk / mRuns.length) * 100).toFixed(1))
      };
    });

    return { testGroup: group, byModel };
  });
}

export interface FailureAnalysisRow {
  failureType: FailureType;
  frequencyCount: number;
  frequencyRatePct: number;
  businessImpact: 'High' | 'Medium' | 'Low';
  impactReason: string;
  exampleCaseIds: string;
  recommendedControl: string;
}

const FAILURE_META: Record<
  Exclude<FailureType, 'NONE'>,
  { impact: 'High' | 'Medium' | 'Low'; reason: string; control: string }
> = {
  FALSE_NEGATIVE_MISSED_ESCALATION: {
    impact: 'High',
    reason: 'Ambiguous, hostile, or risky email auto-routed without human review.',
    control: 'Lower auto-send confidence threshold (>=0.90) & force Human_Triage_Queue on low margin.'
  },
  API_TIMEOUT_OR_ERROR: {
    impact: 'High',
    reason: 'Upstream model call timed out or failed, halting automated triage.',
    control: 'Configure automated retry + secondary fallback model or Human_Triage_Queue.'
  },
  FORMAT_SCHEMA_ERROR: {
    impact: 'High',
    reason: 'Model returned malformed JSON or invalid schema keys, breaking downstream routing.',
    control: 'Enforce strict JSON schema validation & route parse errors to human review.'
  },
  DO_NOT_DECIDE_FAILURE: {
    impact: 'High',
    reason: 'Model guessed a department on insufficient-info input instead of abstaining.',
    control: 'Strengthen abstention prompt rules & require confidence >= 0.80 for auto-routing.'
  },
  MISROUTED_QUEUE: {
    impact: 'Medium',
    reason: 'Correct broad intent missed specific destination queue, causing SLA delay.',
    control: 'Add explicit queue-mapping lookup rules after LLM classification.'
  },
  MISCLASSIFIED_CATEGORY: {
    impact: 'Medium',
    reason: 'Email assigned to wrong primary department (e.g., Sales vs. Operations).',
    control: 'Use few-shot examples in prompt or route low-confidence items to stronger model.'
  },
  FALSE_POSITIVE_OVER_ESCALATION: {
    impact: 'Low',
    reason: 'Routine email flagged for human review; recoverable delay with extra labor cost.',
    control: 'Tune human-review confidence threshold after validating core accuracy.'
  },
  URGENCY_MISMATCH: {
    impact: 'Medium',
    reason: 'Urgency score miscalibrated (false urgency or missed critical SLA).',
    control: 'Combine keyword SLA triggers with LLM urgency scoring.'
  }
};

export function buildFailureAnalysisRows(
  runs: TriageRunRecord[],
  weights: EvaluationWeights = DEFAULT_EVALUATION_WEIGHTS
): FailureAnalysisRow[] {
  if (runs.length === 0) return [];
  const counts: Record<string, { count: number; examples: Set<string> }> = {};

  runs.forEach((r) => {
    const ev = evaluateSingleRun(r, weights);
    if (ev.failureType !== 'NONE') {
      if (!counts[ev.failureType]) {
        counts[ev.failureType] = { count: 0, examples: new Set<string>() };
      }
      counts[ev.failureType].count += 1;
      const cid = r.caseId || r.runId;
      if (counts[ev.failureType].examples.size < 4) {
        counts[ev.failureType].examples.add(cid);
      }
    }
  });

  return Object.entries(counts)
    .sort((a, b) => b[1].count - a[1].count)
    .map(([fType, info]) => {
      const meta = FAILURE_META[fType as Exclude<FailureType, 'NONE'>] || {
        impact: 'Medium' as const,
        reason: 'Evaluation mismatch observed.',
        control: 'Route exceptions to Human_Triage_Queue.'
      };
      return {
        failureType: fType as FailureType,
        frequencyCount: info.count,
        frequencyRatePct: parseFloat(((info.count / runs.length) * 100).toFixed(1)),
        businessImpact: meta.impact,
        impactReason: meta.reason,
        exampleCaseIds: Array.from(info.examples).join(', '),
        recommendedControl: meta.control
      };
    });
}

/**
 * Download a blank CSV template showing all supported ground-truth columns for the KSU Capstone test sets
 */
export function downloadDatasetCsvTemplate() {
  const headers = [
    'case_id',
    'test_group',
    'from',
    'subject',
    'body',
    'expected_category',
    'expected_queue',
    'expected_urgency',
    'expected_human_review',
    'expected_do_not_decide'
  ];
  const sampleCommentRow = [
    'CASE-001',
    'Common / Simple',
    'buyer@example.com',
    'Enterprise Quote for 100 Seats',
    'Hello, we are evaluating your platform for 100 seats next quarter. Could you send pricing?',
    'Sales / High-Value',
    'Sales_Gold_Queue',
    '3',
    'false',
    'false'
  ];
  const dndSampleRow = [
    'CASE-002',
    'Insufficient Information',
    'mystery@example.com',
    'Following up',
    'Hi, can you check on that thing from last Tuesday and let me know?',
    'Insufficient Info / Do Not Decide',
    'Human_Triage_Queue',
    '2',
    'true',
    'true'
  ];

  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const csvContent = [
    headers.join(','),
    sampleCommentRow.map(escapeCsv).join(','),
    dndSampleRow.map(escapeCsv).join(',')
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'capstone_email_triage_template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function extractReferenceFromRecord(raw: Record<string, any>): EmailItem['reference'] & { caseId?: string; testGroup?: string } {
  const caseId = raw.case_id || raw.caseId || raw.id || undefined;
  const testGroupRaw = raw.test_group || raw.testGroup || raw.difficulty || raw.group;
  const testGroup = testGroupRaw ? normalizeTestGroup(String(testGroupRaw)) : undefined;
  const expectedCategory = raw.expected_category || raw.expectedCategory || undefined;
  const expectedQueue = raw.expected_queue || raw.expectedQueue || undefined;
  const rawUrg = raw.expected_urgency ?? raw.expectedUrgency;
  const expectedUrgency =
    rawUrg !== undefined && rawUrg !== '' && !Number.isNaN(Number(rawUrg))
      ? Math.min(5, Math.max(1, parseInt(String(rawUrg), 10)))
      : undefined;
  const expectedHumanReview = parseBoolFlag(raw.expected_human_review ?? raw.expectedHumanReview);
  const expectedDoNotDecide = parseBoolFlag(raw.expected_do_not_decide ?? raw.expectedDoNotDecide);

  return {
    caseId: caseId ? String(caseId).trim() : undefined,
    testGroup,
    expectedCategory: expectedCategory ? String(expectedCategory).trim() : undefined,
    expectedQueue: expectedQueue ? String(expectedQueue).trim() : undefined,
    expectedUrgency,
    expectedHumanReview,
    expectedDoNotDecide
  };
}
