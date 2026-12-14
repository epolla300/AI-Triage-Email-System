import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  Lightbulb,
  Download,
  Trash2,
  Search,
  FileSpreadsheet,
  Eye,
  CheckCircle2,
  ShieldAlert,
  Layers,
  Cpu,
  X,
  Sparkles,
  Database,
  Scale,
  DollarSign,
  AlertTriangle,
  Repeat
} from 'lucide-react';
import {
  EmailItem,
  EvaluationWeights,
  ModelPricingRule,
  TriageRunRecord
} from '../types/triage';
import { formatUSD } from '../utils/redaction';
import { exportRunsToExcel } from '../utils/excelExport';
import { DEFAULT_EVALUATION_WEIGHTS, getPricingForModel } from '../constants/agents';
import {
  buildFailureAnalysisRows,
  buildModelEvaluationSummaries,
  buildTestGroupBreakdown,
  computeRunCostUSD,
  evaluateSingleRun
} from '../utils/evaluation';

interface AnalyticsTabProps {
  emails: EmailItem[];
  runHistory: TriageRunRecord[];
  onClearHistory: () => void;
  activeProvider: string;
  activeModel: string;
  telemetryEnabled?: boolean;
  onToggleTelemetry?: () => void;
  evaluationWeights: EvaluationWeights;
  onUpdateWeights: (w: EvaluationWeights) => void;
  modelPricing: Record<string, ModelPricingRule>;
  onUpdatePricing: (p: Record<string, ModelPricingRule>) => void;
}

export const AnalyticsTab: React.FC<AnalyticsTabProps> = ({
  emails = [],
  runHistory = [],
  onClearHistory,
  activeProvider = 'gemini',
  activeModel = 'gemini-4-hydrogen',
  telemetryEnabled = true,
  onToggleTelemetry,
  evaluationWeights = DEFAULT_EVALUATION_WEIGHTS,
  onUpdateWeights,
  modelPricing = {},
  onUpdatePricing
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedModelFilter, setSelectedModelFilter] = useState<string>('all');
  const [selectedDatasetFilter, setSelectedDatasetFilter] = useState<string>('all');
  const [inspectingRun, setInspectingRun] = useState<TriageRunRecord | null>(null);

  // Tiered Strategy Simulator State (Section 6)
  const [tierPrimaryPct, setTierPrimaryPct] = useState<number>(85);
  const [tierModelA, setTierModelA] = useState<string>('');
  const [tierModelB, setTierModelB] = useState<string>('');

  const safeHistory = useMemo(() => {
    return Array.isArray(runHistory) ? runHistory.filter(Boolean) : [];
  }, [runHistory]);

  const processedEmails = useMemo(() => {
    return Array.isArray(emails)
      ? emails.filter((e) => e && (e.status === 'Processed' || e.status === 'Security_Flagged'))
      : [];
  }, [emails]);

  const uniqueDatasets = useMemo(() => {
    const set = new Set<string>();
    safeHistory.forEach((r) => {
      if (r.datasetName) set.add(r.datasetName);
    });
    return Array.from(set);
  }, [safeHistory]);

  const uniqueModels = useMemo(() => {
    const set = new Set<string>();
    safeHistory.forEach((r) => {
      if (r.model) set.add(r.model);
    });
    return Array.from(set);
  }, [safeHistory]);

  const statsSource = useMemo(() => {
    if (safeHistory.length > 0) return safeHistory;
    return processedEmails.map((e, idx) => {
      const s = e.slate;
      const inTok = s?.agent5_telemetry?.telemetry_summary?.total_input_tokens || 0;
      const outTok = s?.agent5_telemetry?.telemetry_summary?.total_output_tokens || 0;
      const cost = computeRunCostUSD(
        { provider: activeProvider, model: activeModel, inputTokens: inTok, outputTokens: outTok, costUSD: 0 },
        modelPricing
      );
      return {
        runId: `SES-${idx + 1}`,
        timestamp: e.receivedAt || Date.now(),
        dateStr: new Date(e.receivedAt || Date.now()).toLocaleString(),
        datasetName: e.datasetName || 'General Queue',
        telemetryEnabled,
        emailId: e.id,
        caseId: e.caseId || e.id,
        testGroup: e.testGroup || 'Common / Simple',
        repeatNumber: 1,
        status: 'SUCCESS',
        from: e.from || 'sender@domain.com',
        subject: e.subject || '(no subject)',
        provider: activeProvider,
        model: activeModel,
        durationMs: s?.execution_meta?.totalDurationMs || 0,
        inputTokens: inTok,
        outputTokens: outTok,
        totalTokens: inTok + outTok,
        costUSD: cost,
        isSafe: s?.agent1_sanitizer?.is_safe !== false,
        securityFlag: s?.agent1_sanitizer?.security_flag || 'NONE',
        piiRedacted: Boolean(s?.agent1_sanitizer?.pii_redacted),
        category: s?.agent2_classifier?.category || 'Customer Service',
        intent: s?.agent2_classifier?.intent || 'Support Request',
        urgency: s?.agent2_classifier?.urgency || 2,
        sentiment: s?.agent2_classifier?.sentiment || 'Neutral',
        confidenceScore: s?.agent2_classifier?.confidence_score || 0.9,
        needsHumanReview: Boolean(s?.agent2_classifier?.needs_human_review),
        doNotDecide: Boolean(s?.agent2_classifier?.do_not_decide),
        targetQueue: s?.agent3_router?.target_queue || 'Human_Triage_Queue',
        priorityTag: s?.agent3_router?.priority_tag || 'NORMAL',
        notificationChannel: s?.agent3_router?.notification_channel || 'NONE',
        crmAction: s?.agent3_router?.crm_action || 'LOG_ONLY',
        routingReason: s?.agent3_router?.routing_reason || '',
        draftStatus: s?.agent4_reply?.draft_status || 'NOT_DRAFTED',
        draftSubject: s?.agent4_reply?.subject_line || '',
        draftBody: s?.agent4_reply?.body_text || '',
        templateUsed: s?.agent4_reply?.template_used || '',
        costTip: s?.agent5_telemetry?.cost_optimization_recommendation || '',
        businessAdvisory: s?.agent5_telemetry?.business_process_advisory || '',
        extractedMetadata: s?.agent2_classifier?.extracted_metadata || {
          account_id: null,
          requested_dates: null,
          party_size: null,
          estimated_value: null
        },
        expectedCategory: e.reference?.expectedCategory,
        expectedQueue: e.reference?.expectedQueue,
        expectedUrgency: e.reference?.expectedUrgency,
        expectedHumanReview: e.reference?.expectedHumanReview,
        expectedDoNotDecide: e.reference?.expectedDoNotDecide,
        formatCompliant: true,
        slate: s!
      } as TriageRunRecord;
    });
  }, [safeHistory, processedEmails, activeProvider, activeModel, telemetryEnabled, modelPricing]);

  // Core evaluation summaries
  const modelSummaries = useMemo(
    () => buildModelEvaluationSummaries(statsSource, evaluationWeights, modelPricing),
    [statsSource, evaluationWeights, modelPricing]
  );

  const testGroupRows = useMemo(
    () => buildTestGroupBreakdown(statsSource, evaluationWeights),
    [statsSource, evaluationWeights]
  );

  const failureRows = useMemo(
    () => buildFailureAnalysisRows(statsSource, evaluationWeights),
    [statsSource, evaluationWeights]
  );

  // Dataset x Model Breakdown
  const datasetModelBreakdown = useMemo(() => {
    const map: Record<
      string,
      {
        datasetName: string;
        modelKey: string;
        runs: number;
        totalDuration: number;
        totalTokens: number;
        totalCost: number;
        scoreSum: number;
        scoreCount: number;
        threatsCount: number;
      }
    > = {};

    statsSource.forEach((r) => {
      const ds = r.datasetName || 'General Queue';
      const mKey = `${r.provider} - ${r.model}`;
      const combo = `${ds} ___ ${mKey}`;
      if (!map[combo]) {
        map[combo] = {
          datasetName: ds,
          modelKey: mKey,
          runs: 0,
          totalDuration: 0,
          totalTokens: 0,
          totalCost: 0,
          scoreSum: 0,
          scoreCount: 0,
          threatsCount: 0
        };
      }
      const item = map[combo];
      item.runs += 1;
      item.totalDuration += r.durationMs || 0;
      item.totalTokens += r.totalTokens || 0;
      item.totalCost += computeRunCostUSD(r, modelPricing);
      const ev = evaluateSingleRun(r, evaluationWeights);
      if (ev.weightedScore !== null) {
        item.scoreSum += ev.weightedScore;
        item.scoreCount += 1;
      }
      if (!r.isSafe) item.threatsCount += 1;
    });

    return Object.values(map);
  }, [statsSource, modelPricing, evaluationWeights]);

  // Aggregate KPI totals
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCostUSD = 0;
  let threatsCount = 0;
  let reviewCount = 0;
  let dndCount = 0;
  let scoredSum = 0;
  let scoredCount = 0;
  const agentTokens = [0, 0, 0, 0]; // 1. Sanitizer, 2. Classifier, 3. Router, 5. Telemetry

  statsSource.forEach((r) => {
    const inT = r.inputTokens || 0;
    const outT = r.outputTokens || 0;
    totalInputTokens += inT;
    totalOutputTokens += outT;
    totalCostUSD += computeRunCostUSD(r, modelPricing);
    if (!r.isSafe) threatsCount++;
    if (r.needsHumanReview) reviewCount++;
    if (r.doNotDecide || r.category === 'Insufficient Info / Do Not Decide') dndCount++;

    const ev = evaluateSingleRun(r, evaluationWeights);
    if (ev.weightedScore !== null) {
      scoredSum += ev.weightedScore;
      scoredCount += 1;
    }

    const metaTokens = r.slate?.execution_meta?.agentTokens;
    if (metaTokens) {
      agentTokens[1] += metaTokens.classifierInput + metaTokens.classifierOutput;
      agentTokens[2] += metaTokens.routerInput + metaTokens.routerOutput;
      agentTokens[3] += metaTokens.telemetryInput + metaTokens.telemetryOutput;
    } else {
      agentTokens[1] += Math.floor((inT + outT) * 0.52);
      agentTokens[2] += Math.floor((inT + outT) * 0.36);
      agentTokens[3] += r.telemetryEnabled === false ? 0 : Math.floor((inT + outT) * 0.12);
    }
  });

  const totalTokens = totalInputTokens + totalOutputTokens;
  const totalRuns = statsSource.length;
  const humanReviewRate = totalRuns > 0 ? Math.round((reviewCount / totalRuns) * 100) : 0;
  const avgWeightedScore = scoredCount > 0 ? (scoredSum / scoredCount).toFixed(1) : null;
  const maxAgentTok = Math.max(...agentTokens, 1);

  const weightsSum =
    evaluationWeights.categoryAccuracy +
    evaluationWeights.queueAccuracy +
    evaluationWeights.doNotDecideAccuracy +
    evaluationWeights.urgencyAccuracy +
    evaluationWeights.formatCompliance;

  // Tiered Strategy Simulator calculations
  const simSummaryA = modelSummaries.find((m) => m.modelKey === tierModelA) || modelSummaries[0];
  const simSummaryB = modelSummaries.find((m) => m.modelKey === tierModelB) || modelSummaries[1] || modelSummaries[0];
  const blendedTxnCost =
    simSummaryA && simSummaryB
      ? (tierPrimaryPct / 100) * simSummaryA.avgCostPerTxn +
        ((100 - tierPrimaryPct) / 100) * simSummaryB.avgCostPerTxn
      : 0;

  // Search and filter runs
  const filteredRuns = useMemo(() => {
    return safeHistory.filter((r) => {
      const q = searchTerm.trim().toLowerCase();
      const matchSearch =
        q === '' ||
        (r.subject || '').toLowerCase().includes(q) ||
        (r.from || '').toLowerCase().includes(q) ||
        (r.model || '').toLowerCase().includes(q) ||
        (r.category || '').toLowerCase().includes(q) ||
        (r.targetQueue || '').toLowerCase().includes(q) ||
        (r.datasetName || '').toLowerCase().includes(q) ||
        (r.caseId || '').toLowerCase().includes(q) ||
        (r.runId || '').toLowerCase().includes(q);

      const fModel = selectedModelFilter.toLowerCase();
      const matchModel =
        fModel === 'all' ||
        (r.model || '').toLowerCase().includes(fModel) ||
        (r.provider || '').toLowerCase().includes(fModel);

      const matchDataset =
        selectedDatasetFilter === 'all' ||
        (r.datasetName || 'General Queue') === selectedDatasetFilter;

      return matchSearch && matchModel && matchDataset;
    });
  }, [safeHistory, searchTerm, selectedModelFilter, selectedDatasetFilter]);

  const latestRun = safeHistory[0];

  const handleWeightChange = (field: keyof EvaluationWeights, value: number) => {
    onUpdateWeights({
      ...evaluationWeights,
      [field]: Math.max(0, Math.min(100, Number.isNaN(value) ? 0 : value))
    });
  };

  const handlePriceChange = (model: string, provider: string, field: 'inputPer1k' | 'outputPer1k', value: number) => {
    const current = getPricingForModel(provider, model, modelPricing);
    onUpdatePricing({
      ...modelPricing,
      [model]: {
        ...current,
        [field]: Math.max(0, Number.isNaN(value) ? 0 : value)
      }
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner Card */}
      <div className="glass-card p-6 rounded-2xl border border-white/80 bg-white/70 shadow-sm backdrop-blur-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/20">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-black text-slate-900 tracking-tight">
                  Capstone Model Evaluation &amp; Run Memory
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
                  {safeHistory.length} Auditable Runs
                </span>
                {uniqueDatasets.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-violet-100 text-violet-800 flex items-center gap-1">
                    <Database className="w-3 h-3" />
                    {uniqueDatasets.length} {uniqueDatasets.length === 1 ? 'Dataset' : 'Datasets'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 mt-0.5 font-medium">
                Weighted rubric scoring, 3-run consistency, FP/FN failure analysis, and 100k/1M annual cost projections
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {onToggleTelemetry && (
              <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-xs font-bold text-slate-800">Agent 5 Telemetry:</span>
                <button
                  type="button"
                  onClick={onToggleTelemetry}
                  className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    telemetryEnabled ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                      telemetryEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
                <span className={`text-[11px] font-bold ${telemetryEnabled ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {telemetryEnabled ? 'ON' : 'OFF'}
                </span>
              </div>
            )}

            <button
              onClick={() =>
                exportRunsToExcel(safeHistory, 'AI_Email_Triage_Capstone_Evaluation.xlsx', evaluationWeights, modelPricing)
              }
              disabled={safeHistory.length === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export 6-Sheet .xlsx Report</span>
            </button>

            {safeHistory.length > 0 && (
              <button
                onClick={onClearHistory}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Memory</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Real-Time KPIs Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5 rounded-2xl border border-white/80 bg-white/70 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Weighted Score</span>
            <Sparkles className="w-4 h-4 text-indigo-500" />
          </div>
          <span className="text-2xl md:text-3xl font-black text-indigo-700 mt-2 block tracking-tight">
            {avgWeightedScore !== null ? `${avgWeightedScore}%` : '—'}
          </span>
          <div className="text-[11px] text-slate-600 font-medium pt-2 mt-2 border-t border-slate-100">
            {scoredCount > 0 ? `${scoredCount} runs with reference labels` : 'Add expected labels to score'}
          </div>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-white/80 bg-white/70 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Tokens</span>
            <Cpu className="w-4 h-4 text-indigo-500" />
          </div>
          <span className="text-2xl md:text-3xl font-black text-slate-900 mt-2 block tracking-tight">
            {totalTokens.toLocaleString()}
          </span>
          <div className="text-[11px] text-slate-600 font-medium flex items-center justify-between pt-2 mt-2 border-t border-slate-100">
            <span>In: {totalInputTokens.toLocaleString()}</span>
            <span>Out: {totalOutputTokens.toLocaleString()}</span>
          </div>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-white/80 bg-white/70 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Evaluated Cost</span>
            <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-bold">USD</span>
          </div>
          <span className="text-2xl md:text-3xl font-black text-emerald-700 mt-2 block font-mono tracking-tight">
            {formatUSD(totalCostUSD)}
          </span>
          <div className="text-[11px] text-slate-600 font-medium pt-2 mt-2 border-t border-slate-100">
            {totalRuns > 0 ? `Avg ${formatUSD(totalCostUSD / totalRuns)} / run` : 'No runs recorded'}
          </div>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-white/80 bg-white/70 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Abstained / Review</span>
            <ShieldAlert className="w-4 h-4 text-amber-500" />
          </div>
          <span className="text-2xl md:text-3xl font-black text-amber-700 mt-2 block tracking-tight">
            {totalRuns > 0 ? `${humanReviewRate}%` : '—'}
          </span>
          <div className="text-[11px] text-slate-600 font-medium pt-2 mt-2 border-t border-slate-100">
            {dndCount} Do Not Decide · {threatsCount} Security Alerts
          </div>
        </div>
      </div>

      {/* SECTION 4A: Predefined Weighted Rubric Controls & Model Scoreboard */}
      <div className="glass-card p-6 rounded-2xl border border-white/80 bg-white/70 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-100 text-indigo-700">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Final Results: Weighted Model Scoreboard (Report Section 4)
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Configure predefined evaluation weights (must total 100%) and compare candidate models side-by-side
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
              weightsSum === 100
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-300'
            }`}
          >
            Weights Sum: {weightsSum}%
          </span>
        </div>

        {/* Editable Rubric Weights */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">Category Acc (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={evaluationWeights.categoryAccuracy}
              onChange={(e) => handleWeightChange('categoryAccuracy', parseInt(e.target.value, 10))}
              className="w-full px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-mono text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">Queue Acc (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={evaluationWeights.queueAccuracy}
              onChange={(e) => handleWeightChange('queueAccuracy', parseInt(e.target.value, 10))}
              className="w-full px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-mono text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">Do Not Decide (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={evaluationWeights.doNotDecideAccuracy}
              onChange={(e) => handleWeightChange('doNotDecideAccuracy', parseInt(e.target.value, 10))}
              className="w-full px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-mono text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">Urgency ±1 (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={evaluationWeights.urgencyAccuracy}
              onChange={(e) => handleWeightChange('urgencyAccuracy', parseInt(e.target.value, 10))}
              className="w-full px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-mono text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">Format JSON (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={evaluationWeights.formatCompliance}
              onChange={(e) => handleWeightChange('formatCompliance', parseInt(e.target.value, 10))}
              className="w-full px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-mono text-slate-900"
            />
          </div>
        </div>

        {/* Weighted Scoreboard Table */}
        {modelSummaries.length > 0 ? (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3.5">Candidate Model</th>
                    <th className="py-3 px-3.5 text-center">Runs</th>
                    <th className="py-3 px-3.5 text-center">Category ({evaluationWeights.categoryAccuracy}%)</th>
                    <th className="py-3 px-3.5 text-center">Queue ({evaluationWeights.queueAccuracy}%)</th>
                    <th className="py-3 px-3.5 text-center">Do Not Decide ({evaluationWeights.doNotDecideAccuracy}%)</th>
                    <th className="py-3 px-3.5 text-center">Urgency ({evaluationWeights.urgencyAccuracy}%)</th>
                    <th className="py-3 px-3.5 text-center">Format ({evaluationWeights.formatCompliance}%)</th>
                    <th className="py-3 px-3.5 text-center bg-indigo-50 text-indigo-800">Weighted Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {modelSummaries.map((m) => (
                    <tr key={m.modelKey} className="hover:bg-slate-50">
                      <td className="py-3 px-3.5 font-bold text-slate-900">{m.modelKey}</td>
                      <td className="py-3 px-3.5 text-center font-mono">{m.runs}</td>
                      <td className="py-3 px-3.5 text-center font-mono">
                        {m.categoryAccuracyPct !== null ? `${m.categoryAccuracyPct}%` : '—'}
                      </td>
                      <td className="py-3 px-3.5 text-center font-mono">
                        {m.queueAccuracyPct !== null ? `${m.queueAccuracyPct}%` : '—'}
                      </td>
                      <td className="py-3 px-3.5 text-center font-mono">
                        {m.doNotDecideAccuracyPct !== null ? `${m.doNotDecideAccuracyPct}%` : '—'}
                      </td>
                      <td className="py-3 px-3.5 text-center font-mono">
                        {m.urgencyAccuracyPct !== null ? `${m.urgencyAccuracyPct}%` : '—'}
                      </td>
                      <td className="py-3 px-3.5 text-center font-mono">{m.formatCompliancePct}%</td>
                      <td className="py-3 px-3.5 text-center font-black font-mono text-indigo-700 bg-indigo-50/40">
                        {m.weightedTotalPct !== null ? `${m.weightedTotalPct}%` : 'Unlabeled'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Test Group Breakdown Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3.5">Test Group (Section 4 Breakdown)</th>
                    {modelSummaries.map((m) => (
                      <th key={m.modelKey} className="py-2.5 px-3.5 text-center">{m.modelKey}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {testGroupRows.map((row) => (
                    <tr key={row.testGroup} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3.5 font-semibold text-slate-800">{row.testGroup}</td>
                      {modelSummaries.map((m) => {
                        const cell = row.byModel[m.modelKey];
                        return (
                          <td key={m.modelKey} className="py-2.5 px-3.5 text-center font-mono text-[11px]">
                            {cell ? (
                              cell.accuracyPct !== null ? (
                                <span className="font-bold text-indigo-700">
                                  {cell.accuracyPct}% <span className="text-slate-400 font-normal">({cell.runs})</span>
                                </span>
                              ) : (
                                <span className="text-slate-600">
                                  {cell.formatPct}% fmt <span className="text-slate-400">({cell.runs})</span>
                                </span>
                              )
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-500">
            Run triage on synthetic emails (with optional reference answers) to populate the Section 4 model scoreboard.
          </div>
        )}
      </div>

      {/* SECTION 5: 3-Run Reliability & Failure Analysis */}
      <div className="glass-card p-6 rounded-2xl border border-white/80 bg-white/70 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 pb-2 border-b border-slate-200">
          <div className="p-2 rounded-xl bg-amber-100 text-amber-800">
            <Repeat className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Reliability &amp; Failure Analysis (Report Section 5)
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              3-repeat run consistency, False Positive vs. False Negative escalations, and categorized business impacts
            </p>
          </div>
        </div>

        {modelSummaries.length > 0 ? (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3.5">Model Engine</th>
                    <th className="py-2.5 px-3.5 text-center">Consistent Across Repeats</th>
                    <th className="py-2.5 px-3.5 text-center">False Positives (Over-Escalate)</th>
                    <th className="py-2.5 px-3.5 text-center">False Negatives (Missed Escalation)</th>
                    <th className="py-2.5 px-3.5">Most Important Failure</th>
                    <th className="py-2.5 px-3.5">Highest Business Impact Failure</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {modelSummaries.map((m) => (
                    <tr key={m.modelKey} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3.5 font-bold text-slate-900">{m.modelKey}</td>
                      <td className="py-2.5 px-3.5 text-center font-mono font-bold">
                        {m.consistencyPct !== null ? (
                          <span className="text-emerald-700">
                            {m.consistencyPct}% ({m.consistentCases}/{m.repeatedCases})
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">Run 3x Benchmark</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-center font-mono text-amber-700 font-bold">{m.falsePositives}</td>
                      <td className="py-2.5 px-3.5 text-center font-mono text-red-700 font-bold">{m.falseNegatives}</td>
                      <td className="py-2.5 px-3.5 text-[11px] font-mono text-slate-700">{m.mostCommonFailure}</td>
                      <td className="py-2.5 px-3.5 text-[11px] font-mono text-rose-700">{m.highestImpactFailure}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {failureRows.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3.5">Failure Type</th>
                      <th className="py-2.5 px-3.5 text-center">Frequency</th>
                      <th className="py-2.5 px-3.5">Business Impact</th>
                      <th className="py-2.5 px-3.5">Example Case IDs</th>
                      <th className="py-2.5 px-3.5">Required Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {failureRows.map((f) => (
                      <tr key={f.failureType} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3.5 font-mono font-bold text-slate-900">{f.failureType}</td>
                        <td className="py-2.5 px-3.5 text-center font-mono">
                          {f.frequencyCount} ({f.frequencyRatePct}%)
                        </td>
                        <td className="py-2.5 px-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold mr-1.5 ${
                              f.businessImpact === 'High'
                                ? 'bg-red-100 text-red-800'
                                : f.businessImpact === 'Medium'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {f.businessImpact}
                          </span>
                          <span className="text-[11px] text-slate-600">{f.impactReason}</span>
                        </td>
                        <td className="py-2.5 px-3.5 font-mono text-[11px] text-indigo-700">{f.exampleCaseIds}</td>
                        <td className="py-2.5 px-3.5 text-[11px] text-slate-700">{f.recommendedControl}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-500 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
            No runs recorded yet. Use <strong>Run 3x Benchmark</strong> in the Inbox tab to test consistency across repeats.
          </div>
        )}
      </div>

      {/* SECTION 6: Per-Model Pricing & 100k / 1M Scalability Projections */}
      <div className="glass-card p-6 rounded-2xl border border-white/80 bg-white/70 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 pb-2 border-b border-slate-200">
          <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Cost, Scalability (100k &amp; 1M/yr) &amp; Tiered Strategy (Report Section 6)
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              Edit exact $/1k token rates per evaluated model to compute annual enterprise operating costs
            </p>
          </div>
        </div>

        {modelSummaries.length > 0 ? (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3.5">Model Engine</th>
                    <th className="py-3 px-3.5">Input $/1k</th>
                    <th className="py-3 px-3.5">Output $/1k</th>
                    <th className="py-3 px-3.5 text-right">Avg Latency</th>
                    <th className="py-3 px-3.5 text-right">Cost / Txn</th>
                    <th className="py-3 px-3.5 text-right">100,000 Txns / yr</th>
                    <th className="py-3 px-3.5 text-right">1,000,000 Txns / yr</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {modelSummaries.map((m) => {
                    const rule = getPricingForModel(m.provider, m.model, modelPricing);
                    return (
                      <tr key={m.modelKey} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3.5 font-bold text-slate-900">{m.modelKey}</td>
                        <td className="py-2.5 px-3.5">
                          <input
                            type="number"
                            step="0.00001"
                            min={0}
                            value={rule.inputPer1k}
                            onChange={(e) =>
                              handlePriceChange(m.model, m.provider, 'inputPer1k', parseFloat(e.target.value))
                            }
                            className="w-24 px-2 py-1 rounded border border-slate-300 font-mono text-[11px] bg-white"
                          />
                        </td>
                        <td className="py-2.5 px-3.5">
                          <input
                            type="number"
                            step="0.00001"
                            min={0}
                            value={rule.outputPer1k}
                            onChange={(e) =>
                              handlePriceChange(m.model, m.provider, 'outputPer1k', parseFloat(e.target.value))
                            }
                            className="w-24 px-2 py-1 rounded border border-slate-300 font-mono text-[11px] bg-white"
                          />
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono">{m.avgLatencySec}s</td>
                        <td className="py-2.5 px-3.5 text-right font-mono">{formatUSD(m.avgCostPerTxn)}</td>
                        <td className="py-2.5 px-3.5 text-right font-mono font-bold text-emerald-700">
                          ${m.cost100kYear.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono font-bold text-emerald-800">
                          ${m.cost1MYear.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tiered Model Strategy Estimator */}
            {modelSummaries.length >= 2 && (
              <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 grid grid-cols-1 md:grid-cols-4 gap-3 items-center text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-indigo-700 block mb-1">
                    Tier 1 Routine Model ({tierPrimaryPct}%)
                  </span>
                  <select
                    value={simSummaryA?.modelKey || ''}
                    onChange={(e) => setTierModelA(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200 font-semibold"
                  >
                    {modelSummaries.map((m) => (
                      <option key={m.modelKey} value={m.modelKey}>{m.modelKey}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-indigo-700 block mb-1">
                    Tier 2 Escalation Model ({100 - tierPrimaryPct}%)
                  </span>
                  <select
                    value={simSummaryB?.modelKey || ''}
                    onChange={(e) => setTierModelB(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200 font-semibold"
                  >
                    {modelSummaries.map((m) => (
                      <option key={m.modelKey} value={m.modelKey}>{m.modelKey}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-indigo-700 block mb-1">
                    Routine Traffic Share: {tierPrimaryPct}%
                  </span>
                  <input
                    type="range"
                    min={50}
                    max={95}
                    step={5}
                    value={tierPrimaryPct}
                    onChange={(e) => setTierPrimaryPct(parseInt(e.target.value, 10))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-indigo-200">
                  <span className="text-[10px] font-bold text-slate-500 block">Blended Tiered Cost</span>
                  <div className="font-mono font-bold text-emerald-700 text-xs mt-0.5">
                    100k/yr: ${(blendedTxnCost * 100000).toFixed(2)} · 1M/yr: ${(blendedTxnCost * 1000000).toFixed(2)}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-500 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
            Test at least one model to calculate per-transaction and annual scalability projections.
          </div>
        )}
      </div>

      {/* SECTION 1: DATASET MEMORY MATRIX */}
      <div className="glass-card p-6 rounded-2xl border border-white/80 bg-white/70 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-violet-100 text-violet-700">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Dataset Memory &amp; Multi-LLM Benchmark Matrix
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Side-by-side comparison across uploaded datasets and evaluated models
              </p>
            </div>
          </div>

          {uniqueDatasets.length > 0 && (
            <select
              value={selectedDatasetFilter}
              onChange={(e) => setSelectedDatasetFilter(e.target.value)}
              className="py-1.5 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 font-medium"
            >
              <option value="all">All Datasets ({uniqueDatasets.length})</option>
              {uniqueDatasets.map((ds) => (
                <option key={ds} value={ds}>{ds}</option>
              ))}
            </select>
          )}
        </div>

        {datasetModelBreakdown.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3.5">Dataset Name</th>
                  <th className="py-3 px-3.5">LLM Engine</th>
                  <th className="py-3 px-3.5 text-center">Emails</th>
                  <th className="py-3 px-3.5 text-center">Weighted Score</th>
                  <th className="py-3 px-3.5">Avg Latency</th>
                  <th className="py-3 px-3.5 text-right">Avg Tokens</th>
                  <th className="py-3 px-3.5 text-right">Total Cost</th>
                  <th className="py-3 px-3.5 text-center">Threats</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {datasetModelBreakdown
                  .filter((item) => selectedDatasetFilter === 'all' || item.datasetName === selectedDatasetFilter)
                  .map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-3 px-3.5 font-bold text-slate-900">{item.datasetName}</td>
                      <td className="py-3 px-3.5">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
                          {item.modelKey}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-center font-bold">{item.runs}</td>
                      <td className="py-3 px-3.5 text-center font-mono font-bold text-indigo-700">
                        {item.scoreCount > 0 ? `${(item.scoreSum / item.scoreCount).toFixed(1)}%` : 'Unlabeled'}
                      </td>
                      <td className="py-3 px-3.5 font-mono text-[11px]">
                        {(item.totalDuration / item.runs / 1000).toFixed(2)}s
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono text-[11px]">
                        {Math.round(item.totalTokens / item.runs).toLocaleString()}
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono text-[11px] font-bold text-emerald-700">
                        {formatUSD(item.totalCost)}
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        {item.threatsCount > 0 ? (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            {item.threatsCount} Flagged
                          </span>
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-500">
            No dataset runs recorded yet.
          </div>
        )}
      </div>

      {/* Two Column Section: Agent Token Distribution & Agent 5 Advisory */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 rounded-2xl border border-white/80 bg-white/70 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Token Volume Per Agent in Pipeline
              </h3>
            </div>
            <span className="text-[11px] text-slate-500 font-medium">Cumulative load</span>
          </div>

          <div className="h-40 flex items-end gap-3 pt-8 pb-3 px-2 border-b border-slate-200">
            {[
              { name: '1. Sanitizer', val: agentTokens[0], isCode: true },
              { name: '2. Classifier', val: agentTokens[1], isCode: false },
              { name: '3. Router', val: agentTokens[2], isCode: false },
              { name: '5. Telemetry', val: agentTokens[3], isCode: false }
            ].map((agent) => {
              const pct = agent.isCode ? 6 : Math.max(14, Math.round((agent.val / maxAgentTok) * 100));
              return (
                <div key={agent.name} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className={`text-[10px] font-mono font-bold ${agent.isCode ? 'text-cyan-700' : 'text-indigo-700'}`}>
                    {agent.isCode ? '0 (Code)' : agent.val > 0 ? agent.val.toLocaleString() : '—'}
                  </span>
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full rounded-t-xl transition-all duration-300 shadow-sm ${
                      agent.isCode
                        ? 'bg-cyan-200 border border-dashed border-cyan-400'
                        : 'bg-gradient-to-t from-indigo-600 to-violet-500'
                    }`}
                  />
                  <span className="text-[10px] font-bold text-slate-700 truncate max-w-full text-center">
                    {agent.name}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-card p-6 rounded-2xl border border-white/80 bg-white/70 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-indigo-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Agent 5 Executive Process Advisory
              </h3>
            </div>
            <span className="text-[11px] text-slate-500 font-medium">
              {telemetryEnabled ? 'Active' : 'Bypassed'}
            </span>
          </div>

          {latestRun && (latestRun.businessAdvisory || latestRun.costTip) ? (
            <div className="p-4 rounded-xl bg-indigo-50/80 border border-indigo-200/80 space-y-2">
              {latestRun.businessAdvisory && (
                <p className="text-xs text-slate-800 font-medium leading-relaxed">{latestRun.businessAdvisory}</p>
              )}
              {latestRun.costTip && (
                <div className="text-[11px] text-indigo-900 pt-2 border-t border-indigo-200 font-mono">
                  💡 Recommendation: {latestRun.costTip}
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              Run email triage tests to generate live cost optimization and SLA advisories.
            </div>
          )}
        </div>
      </div>

      {/* Auditable Run Log Table */}
      <div className="glass-card p-6 rounded-2xl border border-white/80 bg-white/70 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Auditable Run Log &amp; Answers (Appendix Checklist)</span>
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              One row per execution with model, prompt/settings, Do Not Decide status, score, and failure type
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search case, model, queue..."
                className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 w-44"
              />
            </div>

            {uniqueDatasets.length > 0 && (
              <select
                value={selectedDatasetFilter}
                onChange={(e) => setSelectedDatasetFilter(e.target.value)}
                className="text-xs py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
              >
                <option value="all">All Datasets ({uniqueDatasets.length})</option>
                {uniqueDatasets.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            )}

            {uniqueModels.length > 0 && (
              <select
                value={selectedModelFilter}
                onChange={(e) => setSelectedModelFilter(e.target.value)}
                className="text-xs py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
              >
                <option value="all">All Models ({uniqueModels.length})</option>
                {uniqueModels.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {filteredRuns.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3">Case / Run</th>
                  <th className="py-3 px-3">Model</th>
                  <th className="py-3 px-3">Group</th>
                  <th className="py-3 px-3">Subject</th>
                  <th className="py-3 px-3">Category / Outcome</th>
                  <th className="py-3 px-3">Destination Queue</th>
                  <th className="py-3 px-3 text-center">Score</th>
                  <th className="py-3 px-3">Failure Type</th>
                  <th className="py-3 px-3 text-right">Cost</th>
                  <th className="py-3 px-3 text-center">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRuns.map((r) => {
                  const ev = evaluateSingleRun(r, evaluationWeights);
                  const runCost = computeRunCostUSD(r, modelPricing);
                  return (
                    <tr
                      key={r.runId}
                      className="hover:bg-indigo-50/40 transition-colors cursor-pointer"
                      onClick={() => setInspectingRun(r)}
                    >
                      <td className="py-2.5 px-3 font-mono text-[11px]">
                        <span className="font-bold text-indigo-700 block">{r.caseId || r.runId}</span>
                        <span className="text-[9px] text-slate-400">Pass #{r.repeatNumber || 1}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                          {r.model}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600">{r.testGroup || 'Common / Simple'}</td>
                      <td className="py-2.5 px-3 max-w-[160px]">
                        <span className="font-semibold text-slate-900 block truncate">{r.subject}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-800 block text-[11px]">{r.category}</span>
                        {(r.doNotDecide || r.category === 'Insufficient Info / Do Not Decide') && (
                          <span className="text-[9px] font-bold text-purple-700">Abstained (Do Not Decide)</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-mono text-[10px] text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          {r.targetQueue}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold">
                        {ev.weightedScore !== null ? `${ev.weightedScore}%` : '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        {ev.failureType === 'NONE' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" /> NONE
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700">
                            <AlertTriangle className="w-3 h-3" /> {ev.failureType}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[11px] font-bold text-emerald-700">
                        {formatUSD(runCost)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectingRun(r);
                          }}
                          className="px-2 py-1 rounded-lg text-indigo-600 hover:bg-indigo-50 border border-indigo-200 inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 text-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 space-y-2">
            <FileSpreadsheet className="w-9 h-9 text-slate-400 mx-auto" />
            <h4 className="text-sm font-bold text-slate-700">No test runs match selected filters</h4>
          </div>
        )}
      </div>

      {/* Modal Inspector for Selected Run */}
      {inspectingRun && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Run Details: {inspectingRun.runId} ({inspectingRun.caseId || 'Unlabeled'})
                </h3>
                <p className="text-xs text-slate-500">
                  {inspectingRun.provider} ({inspectingRun.model}) · Pass #{inspectingRun.repeatNumber || 1} · {inspectingRun.promptId || 'EVAL-PROMPT-v2.0'}
                </p>
              </div>
              <button
                onClick={() => setInspectingRun(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
              <div className="font-bold text-slate-900">Subject: {inspectingRun.subject}</div>
              <div className="text-slate-600">Test Group: {inspectingRun.testGroup || 'Common / Simple'}</div>
              {inspectingRun.expectedCategory && (
                <div className="text-indigo-700 font-mono text-[11px]">
                  Expected: {inspectingRun.expectedCategory} → {inspectingRun.expectedQueue || 'Any'}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 space-y-1.5 text-xs">
              <div className="flex items-center justify-between font-bold text-slate-800">
                <span>Agent 2: Classifier Output ({inspectingRun.classifierMode || 'llm'})</span>
                <span className="text-indigo-700">Urgency: {inspectingRun.urgency}/5</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>Category: <strong>{inspectingRun.category}</strong></div>
                <div>Intent: <strong>{inspectingRun.intent}</strong></div>
                <div>Sentiment: <strong>{inspectingRun.sentiment}</strong></div>
                <div>Do Not Decide: <strong>{inspectingRun.doNotDecide ? 'YES' : 'NO'}</strong></div>
              </div>
              {inspectingRun.refusalReason && (
                <p className="text-[11px] text-purple-700 italic">Refusal Reason: {inspectingRun.refusalReason}</p>
              )}
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 space-y-1.5 text-xs">
              <div className="flex items-center justify-between font-bold text-slate-800">
                <span>Agent 3: Router Output</span>
                <span className="font-mono text-purple-700">{inspectingRun.targetQueue}</span>
              </div>
              <p className="text-slate-600 text-[11px] italic">{inspectingRun.routingReason}</p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setInspectingRun(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
