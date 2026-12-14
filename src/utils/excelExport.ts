import * as XLSX from 'xlsx';
import {
  EvaluationWeights,
  ModelPricingRule,
  TriageRunRecord
} from '../types/triage';
import { DEFAULT_EVALUATION_WEIGHTS } from '../constants/agents';
import {
  buildFailureAnalysisRows,
  buildModelEvaluationSummaries,
  buildTestGroupBreakdown,
  computeRunCostUSD,
  evaluateSingleRun
} from './evaluation';

/**
 * Exports full auditable run log and Final Report Template evaluation tables
 * across 6 formatted Excel worksheets (.xlsx).
 */
export function exportRunsToExcel(
  runs: TriageRunRecord[],
  filename = 'AI_Email_Triage_Capstone_Evaluation.xlsx',
  weights: EvaluationWeights = DEFAULT_EVALUATION_WEIGHTS,
  pricingMap?: Record<string, ModelPricingRule>
) {
  if (!runs || runs.length === 0) {
    alert('No run history available to export yet. Execute triage on an email first.');
    return;
  }

  // Sheet 1: Auditable Run Log (1 row per run per Appendix checklist)
  const detailRows = runs.map((r) => {
    const ev = evaluateSingleRun(r, weights);
    const runCost = computeRunCostUSD(r, pricingMap);
    return {
      'Run ID': r.runId || '',
      'Case ID': r.caseId || r.emailId || '',
      'Repeat #': r.repeatNumber || 1,
      'Test Group': r.testGroup || 'Common / Simple',
      'Timestamp': r.dateStr || '',
      'Dataset Name': r.datasetName || 'General Queue',
      'Provider': r.provider || '',
      'Model': r.model || '',
      'Classifier Mode': r.classifierMode || 'llm',
      'Strict Mode': r.strictBenchmark !== false ? 'Strict' : 'Fallback Allowed',
      'Prompt ID': r.promptId || 'EVAL-PROMPT-v2.0',
      'Temp / Seed': r.provider === 'gemini' ? 'seed=42' : `temp=${r.temperatureSetting ?? 0}`,
      'Run Status': r.status || 'SUCCESS',
      'Format Compliant?': ev.formatCompliant ? 'YES' : 'NO',
      'Latency (ms)': r.durationMs || 0,
      'Sender (From)': r.from || '',
      'Subject': r.subject || '',
      'Security Safe?': r.isSafe ? 'YES' : 'NO',
      'Security Flag': r.securityFlag || 'NONE',
      'PII Scrubbed': r.piiRedacted ? 'YES' : 'NO',
      'Actual Category': r.category || '',
      'Expected Category': r.expectedCategory || '',
      'Category Match?': ev.categoryMatch === null ? 'Unlabeled' : ev.categoryMatch ? 'PASS' : 'FAIL',
      'Secondary Intent': r.intent || '',
      'Actual Urgency': r.urgency ?? '',
      'Expected Urgency': r.expectedUrgency ?? '',
      'Urgency Match?': ev.urgencyMatch === null ? 'Unlabeled' : ev.urgencyMatch ? 'PASS' : 'FAIL',
      'Sentiment': r.sentiment || '',
      'Confidence Score': `${((r.confidenceScore ?? 0) * 100).toFixed(1)}%`,
      'Do Not Decide?': r.doNotDecide ? 'YES' : 'NO',
      'Expected Do Not Decide?': r.expectedDoNotDecide === undefined ? '' : r.expectedDoNotDecide ? 'YES' : 'NO',
      'Needs Human Review?': r.needsHumanReview ? 'YES' : 'NO',
      'Actual Target Queue': r.targetQueue || '',
      'Expected Queue': r.expectedQueue || '',
      'Queue Match?': ev.queueMatch === null ? 'Unlabeled' : ev.queueMatch ? 'PASS' : 'FAIL',
      'Priority Tag': r.priorityTag || '',
      'CRM Action': r.crmAction || '',
      'Weighted Run Score (%)': ev.weightedScore === null ? 'Unlabeled' : ev.weightedScore,
      'Failure Classification': ev.failureType,
      'Refusal / Routing Rationale': r.refusalReason || r.routingReason || r.errorMessage || '',
      'Input Tokens': r.inputTokens || 0,
      'Output Tokens': r.outputTokens || 0,
      'Total Tokens': r.totalTokens || 0,
      'Calculated Cost ($USD)': Number(runCost.toFixed(6)),
      'Account ID': r.extractedMetadata?.account_id || '',
      'Requested Dates': r.extractedMetadata?.requested_dates || '',
      'Party Size': r.extractedMetadata?.party_size || '',
      'Estimated Value': r.extractedMetadata?.estimated_value || '',
      'Cost Optimization Tip': r.costTip || '',
      'Business Process Advisory': r.businessAdvisory || ''
    };
  });

  // Sheet 2: Section 4 Weighted Model Results
  const summaries = buildModelEvaluationSummaries(runs, weights, pricingMap);
  const weightedMeasureRows = [
    {
      'Evaluation Measure': 'Primary Category Accuracy',
      'Weight (%)': `${weights.categoryAccuracy}%`,
      ...Object.fromEntries(
        summaries.map((s) => [s.modelKey, s.categoryAccuracyPct !== null ? `${s.categoryAccuracyPct}%` : 'Unlabeled'])
      )
    },
    {
      'Evaluation Measure': 'Destination Queue Accuracy',
      'Weight (%)': `${weights.queueAccuracy}%`,
      ...Object.fromEntries(
        summaries.map((s) => [s.modelKey, s.queueAccuracyPct !== null ? `${s.queueAccuracyPct}%` : 'Unlabeled'])
      )
    },
    {
      'Evaluation Measure': 'Do Not Decide / Escalation Accuracy',
      'Weight (%)': `${weights.doNotDecideAccuracy}%`,
      ...Object.fromEntries(
        summaries.map((s) => [s.modelKey, s.doNotDecideAccuracyPct !== null ? `${s.doNotDecideAccuracyPct}%` : 'Unlabeled'])
      )
    },
    {
      'Evaluation Measure': 'Urgency Calibration (±1)',
      'Weight (%)': `${weights.urgencyAccuracy}%`,
      ...Object.fromEntries(
        summaries.map((s) => [s.modelKey, s.urgencyAccuracyPct !== null ? `${s.urgencyAccuracyPct}%` : 'Unlabeled'])
      )
    },
    {
      'Evaluation Measure': 'JSON / Format Compliance',
      'Weight (%)': `${weights.formatCompliance}%`,
      ...Object.fromEntries(summaries.map((s) => [s.modelKey, `${s.formatCompliancePct}%`]))
    },
    {
      'Evaluation Measure': 'WEIGHTED TOTAL SCORE',
      'Weight (%)': `${weights.categoryAccuracy + weights.queueAccuracy + weights.doNotDecideAccuracy + weights.urgencyAccuracy + weights.formatCompliance}%`,
      ...Object.fromEntries(
        summaries.map((s) => [s.modelKey, s.weightedTotalPct !== null ? `${s.weightedTotalPct}%` : 'N/A (Add Reference Labels)'])
      )
    }
  ];

  // Sheet 3: Section 4 Test Group Breakdown
  const groupBreakdown = buildTestGroupBreakdown(runs, weights);
  const testGroupRows = groupBreakdown.map((g) => {
    const row: Record<string, any> = { 'Test Group': g.testGroup };
    summaries.forEach((s) => {
      const cell = g.byModel[s.modelKey];
      row[`${s.modelKey} (Score / Runs)`] = cell
        ? cell.accuracyPct !== null
          ? `${cell.accuracyPct}% (${cell.runs} runs)`
          : `${cell.formatPct}% fmt (${cell.runs} runs)`
        : '—';
    });
    return row;
  });

  // Sheet 4: Section 5 Reliability & Failure Analysis
  const reliabilitySummaryRows = summaries.map((s) => ({
    'Model Engine': s.modelKey,
    'Total Runs': s.runs,
    'Repeated Cases': s.repeatedCases,
    'Cases Consistent Across Repeats (%)': s.consistencyPct !== null ? `${s.consistencyPct}%` : 'Run 3x Benchmark',
    'False Positives (Over-Escalation)': s.falsePositives,
    'False Negatives (Missed Escalation)': s.falseNegatives,
    'Most Important Failure Type': s.mostCommonFailure,
    'Failure with Highest Business Impact': s.highestImpactFailure
  }));
  const failureTableRows = buildFailureAnalysisRows(runs, weights).map((f) => ({
    'Failure Type': f.failureType,
    'Count': f.frequencyCount,
    'Rate (%)': `${f.frequencyRatePct}%`,
    'Business Impact': f.businessImpact,
    'Impact Rationale': f.impactReason,
    'Example Case ID(s)': f.exampleCaseIds,
    'Required Control': f.recommendedControl
  }));

  // Sheet 5: Section 6 Cost & Annual Scalability (100k & 1M/yr)
  const scalabilityRows = summaries.map((s) => ({
    'Model & Provider': s.modelKey,
    'Recorded Runs': s.runs,
    'Avg Latency (s)': `${s.avgLatencySec}s`,
    'Avg Tokens / Txn': s.avgTokens,
    'Cost / Transaction ($USD)': Number(s.avgCostPerTxn.toFixed(6)),
    'Est. Cost / 1k Txns ($USD)': Number(s.costPer1k.toFixed(4)),
    'Projected 100,000 Txns / Year ($USD)': Number(s.cost100kYear.toFixed(2)),
    'Projected 1,000,000 Txns / Year ($USD)': Number(s.cost1MYear.toFixed(2)),
    'Weighted Score (%)': s.weightedTotalPct !== null ? `${s.weightedTotalPct}%` : 'Unlabeled',
    'Format Compliance (%)': `${s.formatCompliancePct}%`
  }));

  // Sheet 6: Dataset x Model Matrix
  const datasetModelMap: Record<
    string,
    { datasetName: string; modelKey: string; runs: number; totalDuration: number; totalTokens: number; totalCost: number; scoreSum: number; scoreCount: number; threats: number }
  > = {};
  runs.forEach((r) => {
    const ds = r.datasetName || 'General Queue';
    const mk = `${r.provider} - ${r.model}`;
    const key = `${ds}__${mk}`;
    if (!datasetModelMap[key]) {
      datasetModelMap[key] = {
        datasetName: ds,
        modelKey: mk,
        runs: 0,
        totalDuration: 0,
        totalTokens: 0,
        totalCost: 0,
        scoreSum: 0,
        scoreCount: 0,
        threats: 0
      };
    }
    const entry = datasetModelMap[key];
    entry.runs += 1;
    entry.totalDuration += r.durationMs || 0;
    entry.totalTokens += r.totalTokens || 0;
    entry.totalCost += computeRunCostUSD(r, pricingMap);
    const ev = evaluateSingleRun(r, weights);
    if (ev.weightedScore !== null) {
      entry.scoreSum += ev.weightedScore;
      entry.scoreCount += 1;
    }
    if (!r.isSafe) entry.threats += 1;
  });

  const datasetRows = Object.values(datasetModelMap).map((d) => ({
    'Dataset Name': d.datasetName,
    'Model & Provider': d.modelKey,
    'Emails Processed': d.runs,
    'Weighted Accuracy (%)': d.scoreCount > 0 ? `${(d.scoreSum / d.scoreCount).toFixed(1)}%` : 'Unlabeled',
    'Avg Latency (s)': `${(d.totalDuration / d.runs / 1000).toFixed(2)}s`,
    'Avg Tokens / Email': Math.round(d.totalTokens / d.runs),
    'Total Cost ($USD)': Number(d.totalCost.toFixed(5)),
    'Est. 100k/yr ($USD)': Number(((d.totalCost / d.runs) * 100000).toFixed(2)),
    'Security Threats': d.threats
  }));

  const wb = XLSX.utils.book_new();
  const wsDetail = XLSX.utils.json_to_sheet(detailRows);
  const wsWeighted = XLSX.utils.json_to_sheet(weightedMeasureRows);
  const wsGroups = XLSX.utils.json_to_sheet(testGroupRows);
  const wsReliability = XLSX.utils.json_to_sheet(
    failureTableRows.length > 0
      ? [...reliabilitySummaryRows, {}, ...failureTableRows]
      : reliabilitySummaryRows
  );
  const wsScale = XLSX.utils.json_to_sheet(scalabilityRows);
  const wsDataset = XLSX.utils.json_to_sheet(datasetRows);

  wsDetail['!cols'] = Array(50).fill({ wch: 20 });
  wsWeighted['!cols'] = [{ wch: 34 }, { wch: 14 }, ...summaries.map(() => ({ wch: 24 }))];
  wsGroups['!cols'] = [{ wch: 26 }, ...summaries.map(() => ({ wch: 26 }))];
  wsReliability['!cols'] = Array(8).fill({ wch: 26 });
  wsScale['!cols'] = Array(10).fill({ wch: 24 });
  wsDataset['!cols'] = Array(9).fill({ wch: 22 });

  XLSX.utils.book_append_sheet(wb, wsDetail, '1_Auditable_Run_Log');
  XLSX.utils.book_append_sheet(wb, wsWeighted, '2_Weighted_Model_Results');
  XLSX.utils.book_append_sheet(wb, wsGroups, '3_Test_Group_Breakdown');
  XLSX.utils.book_append_sheet(wb, wsReliability, '4_Reliability_Failures');
  XLSX.utils.book_append_sheet(wb, wsScale, '5_Cost_Scalability_100k_1M');
  XLSX.utils.book_append_sheet(wb, wsDataset, '6_Dataset_Matrix');

  XLSX.writeFile(wb, filename);
}
