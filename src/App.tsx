import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { InboxTab } from './components/InboxTab';
import { AgentsTab } from './components/AgentsTab';
import { ForwardingTab } from './components/ForwardingTab';
import { AnalyticsDrawer } from './components/AnalyticsDrawer';
import { AnalyticsTab } from './components/AnalyticsTab';
import { CapstoneWrapUpTab } from './components/CapstoneWrapUpTab';
import { ComposeModal } from './components/ComposeModal';
import { ConnectInboxModal, ImportedInboxMessage } from './components/ConnectInboxModal';
import { SmtpConfig } from './components/SmtpConfigModal';
import { SideMenuDrawer } from './components/SideMenuDrawer';
import {
  EmailItem,
  LLMConfig,
  BlackboardSlate,
  TriageRunRecord,
  EvaluationWeights,
  ModelPricingRule,
  ExpectedReference
} from './types/triage';
import { DEFAULT_LLM_CONFIG, DEFAULT_EVALUATION_WEIGHTS } from './constants/agents';
import {
  computeRunCostUSD,
  evaluateSingleRun,
  extractReferenceFromRecord,
  parseCsvRows
} from './utils/evaluation';

export default function App() {
  const [activeTab, setActiveTab] = useState<'inbox' | 'agents' | 'forwarding' | 'analytics' | 'wrapup'>(() => {
    try {
      return localStorage.getItem('centelli_show_wrapup_page') === 'false' ? 'inbox' : 'wrapup';
    } catch {
      return 'wrapup';
    }
  });
  
  // Emails start empty strictly per prompt constraint:
  // "Do not add unnesscary test data or fill in any for examples, that is for the user to do."
  const [emails, setEmails] = useState<EmailItem[]>([]);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);

  // Run history memory from past tests across models, persisted in localStorage
  const [runHistory, setRunHistory] = useState<TriageRunRecord[]>(() => {
    try {
      const saved = localStorage.getItem('centelli_triage_run_history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(Boolean);
        }
      }
    } catch (e) {
      console.error('Failed to load past run history from localStorage', e);
    }
    return [];
  });

  const [llmConfig, setLLMConfig] = useState<LLMConfig>(DEFAULT_LLM_CONFIG);
  const [evaluationWeights, setEvaluationWeights] = useState<EvaluationWeights>(() => {
    try {
      const saved = localStorage.getItem('centelli_eval_weights');
      if (saved) return { ...DEFAULT_EVALUATION_WEIGHTS, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_EVALUATION_WEIGHTS;
  });
  const [modelPricing, setModelPricing] = useState<Record<string, ModelPricingRule>>(() => {
    try {
      const saved = localStorage.getItem('centelli_model_pricing');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isSideMenuOpen, setIsSideMenuOpen] = useState(false);
  const [showAgentsPage, setShowAgentsPage] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('centelli_show_agents_page');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [showAnalyticsPage, setShowAnalyticsPage] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('centelli_show_analytics_page');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [showWrapUpPage, setShowWrapUpPage] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('centelli_show_wrapup_page');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [isConnectInboxOpen, setIsConnectInboxOpen] = useState(false);
  const [smtpConfig, setSmtpConfig] = useState<SmtpConfig | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [draftingEmailId, setDraftingEmailId] = useState<string | null>(null);
  const [activeAgentIndex, setActiveAgentIndex] = useState<number>(0);

  const [feedEvents, setFeedEvents] = useState<
    Array<{ time: string; agent: string; message: string; type: 'info' | 'warn' | 'threat' | 'success' }>
  >([]);

  // Log feed event helper
  const addFeedEvent = (agent: string, message: string, type: 'info' | 'warn' | 'threat' | 'success' = 'info') => {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setFeedEvents((prev) => [{ time, agent, message, type }, ...prev.slice(0, 49)]);
  };

  // Add custom email from compose modal
  const handleAddEmail = (data: {
    from: string;
    subject: string;
    body: string;
    datasetName?: string;
    caseId?: string;
    testGroup?: string;
    reference?: ExpectedReference;
  }) => {
    const ds = data.datasetName || 'Manual QA Suite';
    const newEmail: EmailItem = {
      id: Math.random().toString(36).slice(2, 10),
      from: data.from,
      subject: data.subject,
      body: data.body,
      datasetName: ds,
      caseId: data.caseId || data.reference?.caseId,
      testGroup: data.testGroup || data.reference?.testGroup,
      reference: data.reference,
      receivedAt: Date.now(),
      status: 'Pending'
    };
    setEmails((prev) => [newEmail, ...prev]);
    setSelectedEmailId(newEmail.id);
    addFeedEvent('System', `New incoming payload queued from ${data.from}: "${data.subject}" [Dataset: ${ds}]`, 'info');
  };

  // Import fetched messages from a connected IMAP inbox
  const handleImportFromInbox = (messages: ImportedInboxMessage[], sourceLabel: string) => {
    if (!messages || messages.length === 0) {
      addFeedEvent('Inbox Sync', `Connected to ${sourceLabel}, but mailbox is empty.`, 'warn');
      return;
    }
    const newItems: EmailItem[] = messages.map((msg) => ({
      id: Math.random().toString(36).slice(2, 10),
      from: msg.from,
      subject: msg.subject,
      body: msg.body,
      datasetName: sourceLabel,
      receivedAt: msg.receivedAt || Date.now(),
      status: 'Pending'
    }));
    setEmails((prev) => [...newItems, ...prev]);
    setSelectedEmailId(newItems[0].id);
    addFeedEvent('Inbox Sync', `Imported ${newItems.length} email(s) from ${sourceLabel}.`, 'success');
  };

  // Toggle Telemetry Agent (Agent 5) ON / OFF
  const handleToggleTelemetry = () => {
    setLLMConfig((prev) => {
      const next = prev.enableTelemetry === false ? true : false;
      addFeedEvent(
        'Pipeline Config',
        `Agent 5 (Token Telemetry & Advisory Agent) is now ${next ? 'ACTIVATED' : 'BYPASSED / OFF'}`,
        next ? 'success' : 'warn'
      );
      return {
        ...prev,
        enableTelemetry: next
      };
    });
  };

  // Toggle Agents Page visibility
  const handleToggleAgentsPage = () => {
    setShowAgentsPage((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('centelli_show_agents_page', String(next));
      } catch {}
      if (!next && activeTab === 'agents') {
        setActiveTab('inbox');
      }
      return next;
    });
  };

  // Toggle Analytics Page visibility
  const handleToggleAnalyticsPage = () => {
    setShowAnalyticsPage((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('centelli_show_analytics_page', String(next));
      } catch {}
      if (!next && activeTab === 'analytics') {
        setActiveTab('inbox');
      }
      return next;
    });
  };

  // Toggle Wrap-Up Page visibility
  const handleToggleWrapUpPage = () => {
    setShowWrapUpPage((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('centelli_show_wrapup_page', String(next));
      } catch {}
      if (!next && activeTab === 'wrapup') {
        setActiveTab('inbox');
      }
      return next;
    });
  };

  // Process a single email through the pipeline
  const handleProcessSingle = async (emailId: string, repeatNumber: number = 1) => {
    const target = emails.find((e) => e.id === emailId);
    if (!target) return;

    const isTelemetryActive = llmConfig.enableTelemetry !== false;
    setIsProcessing(true);
    addFeedEvent(
      'Pipeline',
      `Starting triage (Run #${repeatNumber}) for: "${target.subject}" [Dataset: ${target.datasetName || 'General Queue'}] using ${llmConfig.provider} (${llmConfig.model})${!isTelemetryActive ? ' · Telemetry Bypassed' : ''}`,
      'info'
    );

    setEmails((prev) =>
      prev.map((e) => (e.id === emailId ? { ...e, status: 'Processing', activeStepIndex: 0 } : e))
    );

    const stepDelays = [90, 220, 260];
    const stepsToAnimate = isTelemetryActive ? 3 : 2;
    for (let i = 0; i < stepsToAnimate; i++) {
      setActiveAgentIndex(i);
      setEmails((prev) =>
        prev.map((e) => (e.id === emailId ? { ...e, activeStepIndex: i } : e))
      );
      await new Promise((r) => setTimeout(r, stepDelays[i]));
    }
    setActiveAgentIndex(isTelemetryActive ? 3 : 2);

    try {
      const response = await fetch('/api/triage/single', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: {
            from: target.from,
            subject: target.subject,
            body: target.body
          },
          config: llmConfig
        })
      });

      const rawResponseText = await response.text();
      let result: any;
      try {
        result = JSON.parse(rawResponseText);
      } catch {
        throw new Error(
          `Server returned non-JSON HTTP ${response.status}: ${rawResponseText.slice(0, 140) || 'Empty response'}`
        );
      }

      if (result.success && result.slate) {
        const slate: BlackboardSlate = result.slate;
        const isSafe = slate.agent1_sanitizer?.is_safe !== false;

        if (!isSafe) {
          addFeedEvent(
            'Agent 1: Sanitizer',
            `[Code Firewall · 0 tokens] SECURITY ALERT: ${slate.agent1_sanitizer?.security_flag} detected! Payload quarantined.`,
            'threat'
          );
        } else {
          addFeedEvent(
            'Agent 1: Sanitizer',
            `[Code Firewall · 0 tokens] Clean payload. PII scrubbed: ${slate.agent1_sanitizer?.pii_redacted ? 'Yes' : 'None detected'}`,
            'success'
          );
        }

        const isDnd =
          Boolean(slate.agent2_classifier?.do_not_decide) ||
          slate.agent2_classifier?.category === 'Insufficient Info / Do Not Decide';

        addFeedEvent(
          'Agent 2: Classifier',
          `[${llmConfig.classifierMode === 'code' ? 'Code Baseline' : 'LLM Eval'}] Category: "${slate.agent2_classifier?.category}" · Intent: "${slate.agent2_classifier?.intent}" (Urgency ${slate.agent2_classifier?.urgency}/5)${isDnd ? ' · ABSTAINED (Do Not Decide)' : ''}`,
          isDnd ? 'warn' : 'info'
        );

        addFeedEvent(
          'Agent 3: Router',
          `Dispatched to queue: [${slate.agent3_router?.target_queue}] · Action: ${slate.agent3_router?.crm_action}`,
          'info'
        );

        if (isTelemetryActive) {
          addFeedEvent(
            'Agent 5: Telemetry',
            `Consumed ${slate.agent5_telemetry?.telemetry_summary.total_input_tokens} in / ${slate.agent5_telemetry?.telemetry_summary.total_output_tokens} out tokens.`,
            'success'
          );
        }

        const inTok = slate.agent5_telemetry?.telemetry_summary.total_input_tokens ?? 0;
        const outTok = slate.agent5_telemetry?.telemetry_summary.total_output_tokens ?? 0;
        const calcCost = computeRunCostUSD(
          {
            provider: llmConfig.provider,
            model: llmConfig.model,
            inputTokens: inTok,
            outputTokens: outTok,
            costUSD: 0
          },
          modelPricing
        );

        const draftRecord: TriageRunRecord = {
          runId: `RUN-${Date.now().toString(36).toUpperCase()}-${repeatNumber}`,
          timestamp: Date.now(),
          dateStr: new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'medium' }),
          datasetName: target.datasetName || 'General Queue',
          telemetryEnabled: isTelemetryActive,
          emailId,
          caseId: target.caseId || target.reference?.caseId || target.id,
          testGroup: target.testGroup || target.reference?.testGroup || 'Common / Simple',
          repeatNumber,
          promptId: llmConfig.promptId || 'EVAL-PROMPT-v2.0',
          temperatureSetting: llmConfig.provider === 'gemini' ? 0 : llmConfig.temperature ?? 0,
          classifierMode: llmConfig.classifierMode || 'llm',
          strictBenchmark: llmConfig.strictBenchmark !== false,
          status: 'SUCCESS',
          from: target.from,
          subject: target.subject,
          provider: llmConfig.provider,
          model: llmConfig.model,
          durationMs: slate.execution_meta?.totalDurationMs ?? 0,
          inputTokens: inTok,
          outputTokens: outTok,
          totalTokens: inTok + outTok,
          costUSD: calcCost,
          isSafe,
          securityFlag: slate.agent1_sanitizer?.security_flag || 'NONE',
          piiRedacted: Boolean(slate.agent1_sanitizer?.pii_redacted),
          category: slate.agent2_classifier?.category || 'Insufficient Info / Do Not Decide',
          intent: slate.agent2_classifier?.intent || 'General',
          urgency: slate.agent2_classifier?.urgency || 1,
          sentiment: slate.agent2_classifier?.sentiment || 'Neutral',
          confidenceScore: slate.agent2_classifier?.confidence_score ?? 0.85,
          needsHumanReview: Boolean(slate.agent2_classifier?.needs_human_review),
          doNotDecide: isDnd,
          refusalReason: slate.agent2_classifier?.refusal_reason ?? null,
          targetQueue: slate.agent3_router?.target_queue || 'Human_Triage_Queue',
          priorityTag: slate.agent3_router?.priority_tag || 'NORMAL',
          notificationChannel: slate.agent3_router?.notification_channel || 'NONE',
          crmAction: slate.agent3_router?.crm_action || 'LOG_ONLY',
          routingReason: slate.agent3_router?.routing_reason || '',
          draftStatus: slate.agent4_reply?.draft_status || 'NOT_DRAFTED',
          draftSubject: slate.agent4_reply?.subject_line || '',
          draftBody: slate.agent4_reply?.body_text || '',
          templateUsed: slate.agent4_reply?.template_used || '',
          costTip: slate.agent5_telemetry?.cost_optimization_recommendation || '',
          businessAdvisory: slate.agent5_telemetry?.business_process_advisory || '',
          extractedMetadata: slate.agent2_classifier?.extracted_metadata || {
            account_id: null,
            requested_dates: null,
            party_size: null,
            estimated_value: null
          },
          expectedCategory: target.reference?.expectedCategory,
          expectedQueue: target.reference?.expectedQueue,
          expectedUrgency: target.reference?.expectedUrgency,
          expectedHumanReview: target.reference?.expectedHumanReview,
          expectedDoNotDecide: target.reference?.expectedDoNotDecide,
          formatCompliant: true,
          slate
        };

        const evalCheck = evaluateSingleRun(draftRecord, evaluationWeights);
        draftRecord.failureType = evalCheck.failureType;

        setRunHistory((prev) => {
          const updated = [draftRecord, ...prev];
          try {
            localStorage.setItem('centelli_triage_run_history', JSON.stringify(updated.slice(0, 400)));
          } catch (e) {
            console.error('Failed to persist run history', e);
          }
          return updated;
        });

        setEmails((prev) =>
          prev.map((e) =>
            e.id === emailId
              ? {
                  ...e,
                  status: isSafe ? 'Processed' : 'Security_Flagged',
                  activeStepIndex: undefined,
                  slate
                }
              : e
          )
        );
      } else {
        // Strict Benchmark Mode failure logging (API_ERROR or FORMAT_ERROR)
        const failStatus: 'API_ERROR' | 'FORMAT_ERROR' =
          result.failureStatus === 'FORMAT_ERROR' ? 'FORMAT_ERROR' : 'API_ERROR';
        const errMsg = result.error || 'Server error processing triage';
        const failRecord: TriageRunRecord = {
          runId: `ERR-${Date.now().toString(36).toUpperCase()}-${repeatNumber}`,
          timestamp: Date.now(),
          dateStr: new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'medium' }),
          datasetName: target.datasetName || 'General Queue',
          telemetryEnabled: isTelemetryActive,
          emailId,
          caseId: target.caseId || target.reference?.caseId || target.id,
          testGroup: target.testGroup || target.reference?.testGroup || 'Common / Simple',
          repeatNumber,
          promptId: llmConfig.promptId || 'EVAL-PROMPT-v2.0',
          temperatureSetting: llmConfig.provider === 'gemini' ? 0 : llmConfig.temperature ?? 0,
          classifierMode: llmConfig.classifierMode || 'llm',
          strictBenchmark: llmConfig.strictBenchmark !== false,
          status: failStatus,
          errorMessage: errMsg,
          from: target.from,
          subject: target.subject,
          provider: llmConfig.provider,
          model: llmConfig.model,
          durationMs: result.durationMs || 0,
          inputTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          costUSD: 0,
          isSafe: result.slate?.agent1_sanitizer?.is_safe !== false,
          securityFlag: result.slate?.agent1_sanitizer?.security_flag || 'NONE',
          piiRedacted: Boolean(result.slate?.agent1_sanitizer?.pii_redacted),
          category: failStatus,
          intent: errMsg.slice(0, 80),
          urgency: 0,
          sentiment: 'Neutral',
          confidenceScore: 0,
          needsHumanReview: true,
          doNotDecide: true,
          targetQueue: 'Human_Triage_Queue',
          priorityTag: 'HIGH',
          notificationChannel: 'NONE',
          crmAction: 'LOG_ONLY',
          routingReason: errMsg,
          draftStatus: 'NOT_DRAFTED',
          draftSubject: '',
          draftBody: '',
          templateUsed: '',
          costTip: '',
          businessAdvisory: '',
          extractedMetadata: {
            account_id: null,
            requested_dates: null,
            party_size: null,
            estimated_value: null
          },
          expectedCategory: target.reference?.expectedCategory,
          expectedQueue: target.reference?.expectedQueue,
          expectedUrgency: target.reference?.expectedUrgency,
          expectedHumanReview: target.reference?.expectedHumanReview,
          expectedDoNotDecide: target.reference?.expectedDoNotDecide,
          formatCompliant: false,
          failureType: failStatus === 'FORMAT_ERROR' ? 'FORMAT_SCHEMA_ERROR' : 'API_TIMEOUT_OR_ERROR',
          slate: result.slate || {
            raw_input: { from: target.from, subject: target.subject, body: target.body }
          }
        };

        setRunHistory((prev) => {
          const updated = [failRecord, ...prev];
          try {
            localStorage.setItem('centelli_triage_run_history', JSON.stringify(updated.slice(0, 400)));
          } catch {}
          return updated;
        });

        throw new Error(errMsg);
      }
    } catch (err: any) {
      addFeedEvent('Error', `Triage failed (Run #${repeatNumber}): ${err.message}`, 'threat');
      setEmails((prev) =>
        prev.map((e) =>
          e.id === emailId ? { ...e, status: 'Error', error: err.message, activeStepIndex: undefined } : e
        )
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // On-demand Reply Drafter triggered from the Forwarding tab
  const handleGenerateResponseDraft = async (emailId: string) => {
    const target = emails.find((e) => e.id === emailId);
    if (!target || !target.slate) return;

    setDraftingEmailId(emailId);
    try {
      const response = await fetch('/api/triage/draft-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slate: target.slate,
          config: llmConfig
        })
      });
      const result = await response.json();
      if (result.success && result.replyDrafter) {
        setEmails((prev) =>
          prev.map((e) =>
            e.id === emailId && e.slate
              ? {
                  ...e,
                  slate: {
                    ...e.slate,
                    agent4_reply: result.replyDrafter
                  }
                }
              : e
          )
        );
        addFeedEvent(
          'Reply Drafter',
          `Generated response draft for "${target.subject}" with status: [${result.replyDrafter.draft_status}]`,
          'success'
        );
      } else {
        throw new Error(result.error || 'Failed to generate response draft');
      }
    } catch (err: any) {
      addFeedEvent('Error', `Reply Drafter failed: ${err.message}`, 'threat');
    } finally {
      setDraftingEmailId(null);
    }
  };

  // Process all pending emails in sequence
  const handleProcessAll = async () => {
    const pending = emails.filter((e) => e.status === 'Pending');
    if (pending.length === 0 || isProcessing) return;

    if (showAgentsPage) {
      setActiveTab('agents');
    }
    for (const email of pending) {
      setSelectedEmailId(email.id);
      await handleProcessSingle(email.id, 1);
    }
  };

  // Run 3x Repeat Benchmark across all emails in queue on the active model
  const handleBenchmark3x = async () => {
    if (emails.length === 0 || isProcessing) return;
    addFeedEvent(
      'Benchmark',
      `Starting 3-repeat controlled benchmark across ${emails.length} email(s) on ${llmConfig.provider} (${llmConfig.model}).`,
      'info'
    );
    for (let repeat = 1; repeat <= 3; repeat++) {
      addFeedEvent('Benchmark', `Executing Repeat Pass ${repeat} of 3...`, 'info');
      for (const email of emails) {
        setSelectedEmailId(email.id);
        await handleProcessSingle(email.id, repeat);
      }
    }
    addFeedEvent(
      'Benchmark',
      `Completed 3-repeat benchmark (${emails.length * 3} runs logged) on ${llmConfig.model}.`,
      'success'
    );
  };

  // Clear all emails
  const handleClearAll = () => {
    if (window.confirm('Clear all emails from the triage queue?')) {
      setEmails([]);
      setSelectedEmailId(null);
      setFeedEvents([]);
    }
  };

  // Clear past run test memory
  const handleClearHistory = () => {
    if (window.confirm('Clear all historical test memory and spreadsheet runs? This cannot be undone.')) {
      setRunHistory([]);
      try {
        localStorage.removeItem('centelli_triage_run_history');
      } catch (e) {}
    }
  };

  // Delete single email
  const handleDeleteSingle = (id: string) => {
    setEmails((prev) => prev.filter((e) => e.id !== id));
    if (selectedEmailId === id) {
      const remaining = emails.filter((e) => e.id !== id);
      setSelectedEmailId(remaining.length > 0 ? remaining[0].id : null);
    }
  };

  // File import (JSON, NDJSON, or RFC-4180 CSV with optional ground-truth reference columns)
  const handleImportFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const rawText = await file.text();
        const text = rawText.replace(/^\uFEFF/, '').trim();
        let importedRecords: Array<Record<string, any>> = [];
        const lowerName = file.name.toLowerCase();

        if (lowerName.endsWith('.json')) {
          try {
            const parsed = JSON.parse(text);
            if (Array.isArray(parsed)) {
              importedRecords = parsed;
            } else if (parsed && typeof parsed === 'object') {
              const nestedArray =
                parsed.emails ||
                parsed.data ||
                parsed.records ||
                parsed.items ||
                parsed.cases ||
                parsed.dataset ||
                parsed.rows;
              importedRecords = Array.isArray(nestedArray) ? nestedArray : [parsed];
            }
          } catch (jsonErr) {
            // Try NDJSON (one JSON object per line)
            const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
            if (lines.length > 1) {
              importedRecords = lines.map((line) => JSON.parse(line));
            } else {
              throw jsonErr;
            }
          }
        } else if (lowerName.endsWith('.csv')) {
          const rows = parseCsvRows(text);
          if (rows.length > 1) {
            const headers = rows[0].map((h) =>
              h.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[\s-]+/g, '_')
            );
            for (let r = 1; r < rows.length; r++) {
              const cells = rows[r];
              const obj: Record<string, string> = {};
              headers.forEach((h, idx) => {
                if (h) obj[h] = cells[idx] ?? '';
              });
              const hasKnownBodyHeader = [
                'body',
                'message',
                'content',
                'text',
                'email_body',
                'body_text',
                'description',
                'snippet'
              ].some((k) => headers.includes(k));
              // Fallback positional mapping if standard headers aren't present
              if (!hasKnownBodyHeader && cells.length >= 3) {
                obj.from = cells[0];
                obj.subject = cells[1];
                obj.body = cells.slice(2).join(', ');
              }
              const resolvedBody =
                obj.body ||
                obj.message ||
                obj.content ||
                obj.text ||
                obj.email_body ||
                obj.body_text ||
                obj.description ||
                obj.snippet ||
                '';
              const resolvedSubject = obj.subject || obj.title || obj.email_subject || '';
              if (resolvedBody || resolvedSubject) {
                importedRecords.push(obj);
              }
            }
          }
        } else {
          throw new Error('Unsupported file format. Please upload a .json or .csv dataset.');
        }

        const normalizedRecords = importedRecords
          .filter((item) => item && typeof item === 'object')
          .map((item) => {
            const normalized: Record<string, any> = {};
            Object.entries(item).forEach(([k, v]) => {
              normalized[k] = v;
              normalized[k.trim().toLowerCase().replace(/[\s-]+/g, '_')] = v;
            });
            return normalized;
          });

        const newItems: EmailItem[] = normalizedRecords
          .map((item, idx) => {
            const fromVal =
              item.from ||
              item.sender ||
              item.from_email ||
              item.email_from ||
              item.author ||
              'imported@client.com';
            const subjectVal =
              item.subject || item.title || item.email_subject || '(Imported Subject)';
            const bodyVal =
              item.body ??
              item.message ??
              item.content ??
              item.text ??
              item.email_body ??
              item.body_text ??
              item.description ??
              item.snippet ??
              '';

            const ref = extractReferenceFromRecord(item);
            const hasRef = Boolean(
              ref.expectedCategory ||
                ref.expectedQueue ||
                ref.expectedUrgency !== undefined ||
                ref.expectedHumanReview !== undefined ||
                ref.expectedDoNotDecide !== undefined
            );
            return {
              id: Math.random().toString(36).slice(2, 10),
              from: String(fromVal).trim() || 'imported@client.com',
              subject: String(subjectVal).trim() || '(Imported Subject)',
              body: String(bodyVal),
              datasetName: file.name,
              caseId: ref.caseId || `CASE-${String(idx + 1).padStart(3, '0')}`,
              testGroup: ref.testGroup || 'Common / Simple',
              reference: hasRef ? ref : undefined,
              receivedAt: Date.now(),
              status: 'Pending' as const
            };
          })
          .filter((it) => it.body.trim().length > 0 || it.subject !== '(Imported Subject)');

        if (newItems.length > 0) {
          setEmails((prev) => [...newItems, ...prev]);
          setSelectedEmailId(newItems[0].id);
          const refCount = newItems.filter((it) => it.reference).length;
          addFeedEvent(
            'Import',
            `Imported ${newItems.length} records from ${file.name}${refCount > 0 ? ` (${refCount} with ground-truth reference answers)` : ''}`,
            'success'
          );
        } else {
          addFeedEvent(
            'Error',
            `No valid email rows found in ${file.name}. Ensure the file includes subject/body columns (or download the CSV Template).`,
            'threat'
          );
        }
      } catch (err: any) {
        addFeedEvent('Error', `Failed to import ${file.name}: ${err.message}`, 'threat');
      }
    }
  };

  const selectedEmail = emails.find((e) => e.id === selectedEmailId) || (emails.length > 0 ? emails[0] : null);
  const processedCount = emails.filter((e) => e.status === 'Processed' || e.status === 'Security_Flagged').length;

  return (
    <div className="min-h-screen flex flex-col transition-colors selection:bg-indigo-500 selection:text-white">
      {/* Top Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        llmConfig={llmConfig}
        onOpenAnalytics={() => {
          if (showAnalyticsPage) setActiveTab('analytics');
        }}
        emailCount={emails.length}
        processedCount={processedCount}
        isProcessing={isProcessing}
        showAgentsPage={showAgentsPage}
        showAnalyticsPage={showAnalyticsPage}
        showWrapUpPage={showWrapUpPage}
        onOpenSideMenu={() => setIsSideMenuOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 lg:p-8">
        {activeTab === 'inbox' && (
          <InboxTab
            emails={emails}
            selectedEmailId={selectedEmailId}
            onSelectEmail={(id) => setSelectedEmailId(id)}
            onOpenCompose={() => setIsComposeOpen(true)}
            onOpenConnectInbox={() => setIsConnectInboxOpen(true)}
            onProcessAll={handleProcessAll}
            onBenchmark3x={handleBenchmark3x}
            onProcessSingle={(id) => handleProcessSingle(id, 1)}
            onClearAll={handleClearAll}
            onDeleteSingle={handleDeleteSingle}
            onImportFiles={handleImportFiles}
            isProcessing={isProcessing}
            onNavigateToAgents={() => {
              if (!showAgentsPage) handleToggleAgentsPage();
              setActiveTab('agents');
            }}
          />
        )}

        {activeTab === 'agents' && showAgentsPage && (
          <AgentsTab
            llmConfig={llmConfig}
            setLLMConfig={setLLMConfig}
            selectedEmail={selectedEmail}
            feedEvents={feedEvents}
            onClearFeed={() => setFeedEvents([])}
            isProcessing={isProcessing}
            activeAgentIndex={activeAgentIndex}
          />
        )}

        {activeTab === 'forwarding' && (
          <ForwardingTab
            emails={emails}
            selectedEmailId={selectedEmailId}
            onSelectEmail={(id) => setSelectedEmailId(id)}
            onGenerateDraft={handleGenerateResponseDraft}
            draftingEmailId={draftingEmailId}
            smtpConfig={smtpConfig}
            onSaveSmtpConfig={(cfg) => {
              setSmtpConfig(cfg);
              addFeedEvent('SMTP', `Configured outbound SMTP server: ${cfg.host}:${cfg.port} (${cfg.user})`, 'success');
            }}
            onClearSmtpConfig={() => {
              setSmtpConfig(null);
              addFeedEvent('SMTP', 'Cleared outbound SMTP configuration.', 'info');
            }}
            onSmtpSent={(to, subject) => {
              addFeedEvent('SMTP', `Sent response to ${to} ("${subject}")`, 'success');
            }}
          />
        )}

        {activeTab === 'analytics' && showAnalyticsPage && (
          <AnalyticsTab
            emails={emails}
            runHistory={runHistory}
            onClearHistory={handleClearHistory}
            activeProvider={llmConfig.provider}
            activeModel={llmConfig.model}
            telemetryEnabled={llmConfig.enableTelemetry !== false}
            onToggleTelemetry={handleToggleTelemetry}
            evaluationWeights={evaluationWeights}
            onUpdateWeights={(w) => {
              setEvaluationWeights(w);
              try {
                localStorage.setItem('centelli_eval_weights', JSON.stringify(w));
              } catch {}
            }}
            modelPricing={modelPricing}
            onUpdatePricing={(p) => {
              setModelPricing(p);
              try {
                localStorage.setItem('centelli_model_pricing', JSON.stringify(p));
              } catch {}
            }}
          />
        )}

        {activeTab === 'wrapup' && showWrapUpPage && <CapstoneWrapUpTab />}
      </main>

      {/* Compose Email Modal */}
      <ComposeModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onSubmit={handleAddEmail}
      />

      {/* Connect Inbox (IMAP) Modal */}
      <ConnectInboxModal
        isOpen={isConnectInboxOpen}
        onClose={() => setIsConnectInboxOpen(false)}
        onImportEmails={handleImportFromInbox}
      />

      {/* Right-Side Pancake Drawer Menu */}
      <SideMenuDrawer
        isOpen={isSideMenuOpen}
        onClose={() => setIsSideMenuOpen(false)}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        showAgentsPage={showAgentsPage}
        onToggleAgentsPage={handleToggleAgentsPage}
        showAnalyticsPage={showAnalyticsPage}
        onToggleAnalyticsPage={handleToggleAnalyticsPage}
        showWrapUpPage={showWrapUpPage}
        onToggleWrapUpPage={handleToggleWrapUpPage}
        emailCount={emails.length}
        processedCount={processedCount}
        llmConfig={llmConfig}
      />

      {/* Telemetry & Analytics Sliding Drawer with Past Run Memory */}
      <AnalyticsDrawer
        isOpen={isAnalyticsOpen}
        onClose={() => setIsAnalyticsOpen(false)}
        emails={emails}
        runHistory={runHistory}
        onClearHistory={handleClearHistory}
        activeProvider={llmConfig.provider}
        activeModel={llmConfig.model}
      />
    </div>
  );
}
