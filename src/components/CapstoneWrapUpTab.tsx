import React, { useState } from 'react';
import {
  FileText,
  Presentation,
  Download,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  Printer
} from 'lucide-react';
import {
  COST_SCALABILITY_ROWS,
  PRESENTATION_RUBRIC_CHECK,
  PRESENTATION_SLIDES,
  REPORT_METADATA,
  TEST_GROUP_ROWS,
  WEIGHTED_SCORECARD_ROWS
} from '../constants/capstoneWrapUpData';

type WrapUpSubView = 'report' | 'deck';

export const CapstoneWrapUpTab: React.FC = () => {
  const [subView, setSubView] = useState<WrapUpSubView>('report');
  const [activeSlideIdx, setActiveSlideIdx] = useState<number>(0);

  const currentSlide = PRESENTATION_SLIDES[activeSlideIdx] || PRESENTATION_SLIDES[0];
  const totalMinutes = PRESENTATION_SLIDES.reduce((sum, s) => sum + s.durationMinutes, 0);

  return (
    <div className="space-y-6">
      {/* Header & Download Actions */}
      <div className="glass-card p-6 bg-white/80 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Capstone Wrap-Up: Report Audit &amp; Final Presentation
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mt-1">
            <span>{REPORT_METADATA.teamName}</span>
            <span aria-hidden="true">·</span>
            <span>{REPORT_METADATA.teamMembers}</span>
            <span aria-hidden="true">·</span>
            <span>{REPORT_METADATA.submissionDate}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href="/deliverables/TriageIQ_IS4545_Final_Report_v2.0_Updated.docx"
            download="TriageIQ_IS4545_Final_Report_v2.0_Updated.docx"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:border-indigo-400 hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Report (.docx)</span>
          </a>

          <a
            href="/deliverables/TriageIQ_IS4545_Final_Presentation.pptx"
            download="TriageIQ_IS4545_Final_Presentation.pptx"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PowerPoint (.pptx)</span>
          </a>
        </div>
      </div>

      {/* Sub-view Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 border border-slate-200">
          <button
            type="button"
            onClick={() => setSubView('report')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subView === 'report'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Updated Final Report (v2.0)</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('deck')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subView === 'deck'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Presentation className="w-3.5 h-3.5" />
            <span>Final Presentation (15-Min Deck)</span>
          </button>
        </div>

        {subView === 'report' && (
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:border-indigo-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        )}
      </div>

      {/* VIEW 1: UPDATED FINAL REPORT V2.0 */}
      {subView === 'report' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 md:p-8 space-y-6 text-slate-800 leading-relaxed">
          <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-indigo-700">
                IS 4545 Artificial Intelligence Capstone · Centelli Industry Partner Project
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mt-1">
                IS 4545 Capstone Final Report — {REPORT_METADATA.versionLabel}
              </h2>
            </div>
            <a
              href="/deliverables/TriageIQ_IS4545_Final_Report_v2.0_Updated.docx"
              download="TriageIQ_IS4545_Final_Report_v2.0_Updated.docx"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:underline whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export .docx</span>
            </a>
          </div>

          {/* Project Details */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <tbody>
                <tr className="border-b border-slate-200">
                  <th className="py-2 px-3 bg-slate-50 font-semibold text-slate-700 w-48">Team Name / Platform</th>
                  <td className="py-2 px-3">{REPORT_METADATA.teamName} · {REPORT_METADATA.platformName}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="py-2 px-3 bg-slate-50 font-semibold text-slate-700">Team Members</th>
                  <td className="py-2 px-3">{REPORT_METADATA.teamMembers}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="py-2 px-3 bg-slate-50 font-semibold text-slate-700">Selected Use Case</th>
                  <td className="py-2 px-3">{REPORT_METADATA.selectedUseCase}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="py-2 px-3 bg-slate-50 font-semibold text-slate-700">Models Evaluated</th>
                  <td className="py-2 px-3">{REPORT_METADATA.modelsEvaluated}</td>
                </tr>
                <tr>
                  <th className="py-2 px-3 bg-slate-50 font-semibold text-slate-700">Submission Date</th>
                  <td className="py-2 px-3">{REPORT_METADATA.submissionDate}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Section 1 */}
          <section className="space-y-2">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1">
              1. Executive Recommendation
            </h3>
            <p className="text-sm text-slate-700">
              Recommend <strong>Gemini 3.5 Flash-Lite</strong> inside Centelli CommsIQ as a first-pass triage assistant with deterministic PII scrubbing, rule-based escalation, and mandatory human review for higher-risk mail. On the 104-email held-out test set, Gemini scored <strong>89.2%</strong> weighted vs. <strong>79.1%</strong> for local Qwen3.5-9b (88.8% vs. 77.6% on 88 shared rows). Crucially, Gemini missed 10 of 51 required reviews (20%) and 0 of 12 Critical emails, whereas Qwen missed 31 of 57 (54%) and 10 of 14 Critical emails (71%). OpenAI GPT-4o was tested separately and logged only category and latency (75.2% overall; 77.6% on 85 shared rows vs. 88.2% Gemini and 75.3% Qwen), so its weighted score cannot be computed.
            </p>
          </section>

          {/* Section 4 Tables */}
          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1">
              4. Held-Out Weighted Scorecard &amp; Test-Group Breakdown
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="py-2 px-3">Measure</th>
                    <th className="py-2 px-3 text-center">Weight</th>
                    <th className="py-2 px-3">Gemini 3.5 Flash-Lite</th>
                    <th className="py-2 px-3">Qwen3.5-9b (Local)</th>
                    <th className="py-2 px-3">OpenAI GPT-4o (Separate)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {WEIGHTED_SCORECARD_ROWS.map((row) => (
                    <tr key={row.measure} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-sans font-semibold text-slate-900">{row.measure}</td>
                      <td className="py-2 px-3 text-center">{row.weight}</td>
                      <td className="py-2 px-3 text-indigo-700 font-semibold">{row.gemini}</td>
                      <td className="py-2 px-3">{row.qwen}</td>
                      <td className="py-2 px-3 text-slate-600">{row.gpt4o}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <th className="py-2 px-3">Test Group</th>
                    <th className="py-2 px-3">Gemini 3.5 Flash-Lite</th>
                    <th className="py-2 px-3">Qwen3.5-9b (Local)</th>
                    <th className="py-2 px-3">OpenAI GPT-4o*</th>
                    <th className="py-2 px-3">Key Observation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {TEST_GROUP_ROWS.map((row) => (
                    <tr key={row.group} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-semibold text-slate-900">{row.group}</td>
                      <td className="py-2 px-3 font-mono tabular-nums">{row.gemini}</td>
                      <td className="py-2 px-3 font-mono tabular-nums">{row.qwen}</td>
                      <td className="py-2 px-3 font-mono tabular-nums">{row.gpt4o}</td>
                      <td className="py-2 px-3 text-slate-600">{row.observation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 6 Cost Table */}
          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1">
              6. Cost &amp; Scalability Reconciliation (Dashboard vs. Published Pricing)
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="py-2 px-3">Model</th>
                    <th className="py-2 px-3">Rate Basis</th>
                    <th className="py-2 px-3 text-right">Per Txn</th>
                    <th className="py-2 px-3 text-right">100k / yr</th>
                    <th className="py-2 px-3 text-right">1M / yr</th>
                    <th className="py-2 px-3">Latency &amp; Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {COST_SCALABILITY_ROWS.map((row) => (
                    <tr key={row.model} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-semibold text-slate-900">{row.model}</td>
                      <td className="py-2 px-3 text-slate-600">{row.rateBasis}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{row.costPerTxn}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{row.cost100k}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">{row.cost1M}</td>
                      <td className="py-2 px-3 text-slate-600">{row.latencyAndNotes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Sections 7-9 Summary */}
          <section className="space-y-2">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1">
              7–9. Dashboard Architecture, Privacy &amp; Final Decision
            </h3>
            <p className="text-sm text-slate-700">
              <strong>Verified Architecture (server.ts):</strong> Agent 1 (PII scrubbing &amp; security regex firewall) and Agent 5 (Token Telemetry Summary) execute deterministically in TypeScript at 0 LLM tokens; only Agent 2 (Classifier), Agent 3 (Router), and on-demand Agent 4 (Reply Drafter in Forwarding) call LLMs. Live IMAP/SMTP routes include SSRF private-IP blocking and CRLF header sanitization, requiring non-sandbox production testing alongside deterministic BEC/bank-change escalation rules and a 2-week shadow-mode pilot.
            </p>
          </section>
        </div>
      )}

      {/* VIEW 3: PRESENTATION DECK PREVIEW */}
      {subView === 'deck' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Slide Selector Rail */}
            <div className="lg:col-span-4 bg-white/90 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  15-Minute Time Plan
                </h2>
                <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-indigo-700 tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  {totalMinutes.toFixed(1)} min
                </span>
              </div>

              <div className="space-y-1 max-h-[520px] overflow-y-auto pr-1">
                {PRESENTATION_SLIDES.map((s, idx) => {
                  const isActive = idx === activeSlideIdx;
                  return (
                    <button
                      key={s.slideNumber}
                      type="button"
                      onClick={() => setActiveSlideIdx(idx)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span>
                          {s.guidelineTopicNumber === 'Backup' ? 'Backup' : `Slide ${s.slideNumber}`} · {s.title}
                        </span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {s.durationMinutes > 0 ? `${s.durationMinutes.toFixed(1)}m` : 'Q&A'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        Speaker: {s.speaker}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Slide Stage + Speaker Notes */}
            <div className="lg:col-span-8 space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                {/* Slide Canvas */}
                <div className="p-6 md:p-8 bg-slate-50 border-b border-slate-200 min-h-[340px] flex flex-col justify-between space-y-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-indigo-700">
                        {currentSlide.guidelineTopicNumber === 'Backup'
                          ? 'Optional Q&A Backup Slide'
                          : `Section ${currentSlide.guidelineTopicNumber} of 10 · ${currentSlide.title}`}
                      </span>
                      <span className="font-mono tabular-nums">
                        Speaker: {currentSlide.speaker}
                        {currentSlide.durationMinutes > 0 ? ` · ${currentSlide.durationMinutes.toFixed(1)} min` : ''}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 leading-snug">
                      {currentSlide.headline}
                    </h3>
                  </div>

                  <ul className="space-y-2.5 text-sm text-slate-700">
                    {currentSlide.bullets.map((b, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="text-indigo-600 font-bold mt-0.5">•</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>

                  {currentSlide.calloutLabel && (
                    <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-500">{currentSlide.calloutLabel}:</span>
                      <span className="font-semibold text-indigo-800">{currentSlide.calloutValue}</span>
                    </div>
                  )}
                </div>

                {/* Controls + Speaker Notes */}
                <div className="p-5 bg-white space-y-4">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setActiveSlideIdx((prev) => Math.max(0, prev - 1))}
                      disabled={activeSlideIdx === 0}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous</span>
                    </button>

                    <span className="text-xs font-mono text-slate-600 tabular-nums">
                      Slide {activeSlideIdx + 1} / {PRESENTATION_SLIDES.length}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setActiveSlideIdx((prev) => Math.min(PRESENTATION_SLIDES.length - 1, prev + 1))
                      }
                      disabled={activeSlideIdx === PRESENTATION_SLIDES.length - 1}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                    <div className="font-semibold text-slate-900">Presenter Notes &amp; Handoff</div>
                    <p className="leading-relaxed">{currentSlide.speakerNotes}</p>
                  </div>
                </div>
              </div>

              {/* Presentation Rubric Alignment */}
              <div className="bg-white/90 border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    IS 4545 Presentation Rubric Coverage (100 Points)
                  </h3>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    All 9 Criteria Covered
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  {PRESENTATION_RUBRIC_CHECK.map((item) => (
                    <div key={item.criterion} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="font-semibold text-slate-900">{item.criterion}</div>
                      <div className="text-slate-600 font-mono tabular-nums mt-0.5">
                        {item.points} pts · {item.slideRef}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
