import React, { useEffect } from 'react';
import { X, Bot, BarChart3, Inbox, Send, SlidersHorizontal, ArrowUpRight, Github, ExternalLink, Users, FileSpreadsheet, Globe } from 'lucide-react';
import { LLMConfig } from '../types/triage';

interface SideMenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: 'inbox' | 'agents' | 'forwarding' | 'analytics';
  setActiveTab: (tab: 'inbox' | 'agents' | 'forwarding' | 'analytics') => void;
  showAgentsPage: boolean;
  onToggleAgentsPage: () => void;
  showAnalyticsPage: boolean;
  onToggleAnalyticsPage: () => void;
  emailCount: number;
  processedCount: number;
  llmConfig: LLMConfig;
}

export const SideMenuDrawer: React.FC<SideMenuDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  setActiveTab,
  showAgentsPage,
  onToggleAgentsPage,
  showAnalyticsPage,
  onToggleAnalyticsPage,
  emailCount,
  processedCount,
  llmConfig
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleNavigate = (tab: 'inbox' | 'agents' | 'forwarding' | 'analytics') => {
    setActiveTab(tab);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden bg-slate-900/30 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div className="absolute inset-y-0 right-0 flex max-w-full pl-8">
        <aside
          onClick={(e) => e.stopPropagation()}
          className="w-80 max-w-[90vw] h-full bg-white/88 backdrop-blur-2xl border-l border-white/80 shadow-[-16px_0_45px_-12px_rgba(79,70,229,0.2)] p-5 flex flex-col justify-between overflow-y-auto"
          aria-label="Side menu"
        >
          <div className="space-y-6">
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-200/80">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl bg-indigo-50 border border-indigo-200/80 text-indigo-700 flex items-center justify-center">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 leading-tight">
                    Workspace Menu
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Pages &amp; view controls
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close side menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Project & Authors */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">
                Project &amp; Authors
              </div>

              <div className="p-3 rounded-2xl bg-white/80 border border-slate-200/80 shadow-2xs space-y-2.5">
                <a
                  href="https://github.com/epolla300/AI-Triage-Email-System"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-900 text-white hover:bg-indigo-700 transition-colors text-xs font-semibold"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Github className="w-4 h-4 shrink-0" />
                    <span className="truncate">epolla300/AI-Triage-Email-System</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" />
                </a>

                <a
                  href="https://ai.studio/apps/b4334a03-aac9-4bdd-8004-adccf6d56414?fullscreenApplet=true"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 transition-colors text-xs font-semibold"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Globe className="w-4 h-4 shrink-0" />
                    <span className="truncate">AI Studio Live App</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" />
                </a>

                <div className="pt-1 border-t border-slate-100 space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <Users className="w-3 h-3 text-indigo-600" />
                    <span>Authors · Team TriageIQ</span>
                  </div>
                  <div className="text-xs font-medium text-slate-700 leading-relaxed">
                    Evan Pollard · Andrew Nava · Christopher Manley · Ryan Azadi
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Evaluation &amp; Run Logs
                  </div>
                  <a
                    href="/AI_Email_Triage_Capstone_Evaluation_1.1.xlsx"
                    download="AI_Email_Triage_Capstone_Evaluation_1.1.xlsx"
                    className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors text-xs font-medium"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">Capstone Evaluation 1.1.xlsx</span>
                    </span>
                    <ArrowUpRight className="w-3 h-3 shrink-0 opacity-70" />
                  </a>
                  <a
                    href="/scored_run_log.xlsx"
                    download="scored_run_log.xlsx"
                    className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors text-xs font-medium"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">Scored Run Log.xlsx</span>
                    </span>
                    <ArrowUpRight className="w-3 h-3 shrink-0 opacity-70" />
                  </a>
                </div>
              </div>
            </div>

            {/* Page Visibility Toggles */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">
                Page Toggles
              </div>

              {/* Agents Page Toggle */}
              <div className="p-3 rounded-2xl bg-white/80 border border-slate-200/80 shadow-2xs space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                        showAgentsPage
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          : 'bg-slate-100 text-slate-400 border-slate-200'
                      }`}
                    >
                      <Bot className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        Agents Page
                      </div>
                      <div className="text-[10px] text-slate-500 font-medium truncate">
                        5-stage blackboard &amp; LLM setup
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={showAgentsPage}
                    aria-label="Toggle Agents page"
                    onClick={onToggleAgentsPage}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      showAgentsPage ? 'bg-indigo-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                        showAgentsPage ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {showAgentsPage && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('agents')}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100/80 transition-colors cursor-pointer"
                  >
                    <span>Open Agents Page</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Analytics Page Toggle */}
              <div className="p-3 rounded-2xl bg-white/80 border border-slate-200/80 shadow-2xs space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                        showAnalyticsPage
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          : 'bg-slate-100 text-slate-400 border-slate-200'
                      }`}
                    >
                      <BarChart3 className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        Analytics Page
                      </div>
                      <div className="text-[10px] text-slate-500 font-medium truncate">
                        Token cost &amp; run history
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={showAnalyticsPage}
                    aria-label="Toggle Analytics page"
                    onClick={onToggleAnalyticsPage}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      showAnalyticsPage ? 'bg-indigo-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                        showAnalyticsPage ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {showAnalyticsPage && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('analytics')}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100/80 transition-colors cursor-pointer"
                  >
                    <span>Open Analytics Page</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Quick Navigation */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">
                Navigation
              </div>

              <button
                type="button"
                onClick={() => handleNavigate('inbox')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'inbox'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100/90'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Inbox className="w-4 h-4" />
                  <span>Inbox</span>
                </span>
                {emailCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      activeTab === 'inbox'
                        ? 'bg-white/20 text-white'
                        : 'bg-indigo-100 text-indigo-800'
                    }`}
                  >
                    {emailCount}
                  </span>
                )}
              </button>

              {showAgentsPage && (
                <button
                  type="button"
                  onClick={() => handleNavigate('agents')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'agents'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100/90'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Bot className="w-4 h-4" />
                    <span>Agents</span>
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleNavigate('forwarding')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'forwarding'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100/90'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Send className="w-4 h-4" />
                  <span>Forwarding</span>
                </span>
                {processedCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      activeTab === 'forwarding'
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {processedCount}
                  </span>
                )}
              </button>

              {showAnalyticsPage && (
                <button
                  type="button"
                  onClick={() => handleNavigate('analytics')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'analytics'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100/90'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <BarChart3 className="w-4 h-4" />
                    <span>Analytics</span>
                  </span>
                </button>
              )}

            </div>
          </div>

          {/* Drawer Footer */}
          <div className="pt-4 mt-4 border-t border-slate-200/80">
            <div className="px-3 py-2.5 rounded-xl bg-slate-50/90 border border-slate-200/80 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-600 capitalize">
                {llmConfig.provider}
              </span>
              <span className="font-mono font-bold text-indigo-700 truncate max-w-[150px]">
                {llmConfig.model}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
