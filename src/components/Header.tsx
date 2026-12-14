import React from 'react';
import { Bot, BarChart3, Inbox, Send, Menu, FileCheck2 } from 'lucide-react';
import { LLMConfig } from '../types/triage';

interface HeaderProps {
  activeTab: 'inbox' | 'agents' | 'forwarding' | 'analytics' | 'wrapup';
  setActiveTab: (tab: 'inbox' | 'agents' | 'forwarding' | 'analytics' | 'wrapup') => void;
  llmConfig: LLMConfig;
  onOpenAnalytics: () => void;
  emailCount: number;
  processedCount: number;
  isProcessing: boolean;
  showAgentsPage: boolean;
  showAnalyticsPage: boolean;
  showWrapUpPage: boolean;
  onOpenSideMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  llmConfig,
  onOpenAnalytics,
  emailCount,
  processedCount,
  isProcessing,
  showAgentsPage,
  showAnalyticsPage,
  showWrapUpPage,
  onOpenSideMenu
}) => {
  return (
    <header className="sticky top-0 z-30 w-full px-4 md:px-8 py-3.5 bg-white/35 backdrop-blur-xl border-b border-white/60 shadow-[0_8px_30px_-12px_rgba(79,70,229,0.12)] transition-colors">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 items-center gap-3">
        {/* Top Left: AI Email Triage as the ONLY text with a pill background */}
        <div className="pointer-events-auto flex items-center justify-start">
          <span className="bp">
            AI Email Triage
          </span>
        </div>

        {/* Center: Floating Navigation Pill */}
        <nav className="pointer-events-auto justify-self-center flex items-center p-1 rounded-full bg-white/70 border border-white/80 backdrop-blur-xl shadow-md shadow-indigo-500/5">
          <button
            onClick={() => setActiveTab('inbox')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs md:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'inbox'
                ? 'bg-white text-indigo-700 shadow-[0_3px_10px_-2px_rgba(79,70,229,0.22),0_1px_3px_rgba(15,23,42,0.08)] ring-1 ring-indigo-500/10'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Inbox className="w-4 h-4" />
            <span>Inbox</span>
            {emailCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">
                {emailCount}
              </span>
            )}
          </button>

          {showAgentsPage && (
            <button
              onClick={() => setActiveTab('agents')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs md:text-sm font-semibold transition-all relative cursor-pointer ${
                activeTab === 'agents'
                  ? 'bg-white text-indigo-700 shadow-[0_3px_10px_-2px_rgba(79,70,229,0.22),0_1px_3px_rgba(15,23,42,0.08)] ring-1 ring-indigo-500/10'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span>Agents</span>
              {isProcessing && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping absolute top-1 right-2" />
              )}
            </button>
          )}

          <button
            onClick={() => setActiveTab('forwarding')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs md:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'forwarding'
                ? 'bg-white text-indigo-700 shadow-[0_3px_10px_-2px_rgba(79,70,229,0.22),0_1px_3px_rgba(15,23,42,0.08)] ring-1 ring-indigo-500/10'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>Forwarding</span>
            {processedCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                {processedCount}
              </span>
            )}
          </button>

          {showAnalyticsPage && (
            <button
              onClick={() => setActiveTab('analytics')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs md:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'analytics'
                  ? 'bg-white text-indigo-700 shadow-[0_3px_10px_-2px_rgba(79,70,229,0.22),0_1px_3px_rgba(15,23,42,0.08)] ring-1 ring-indigo-500/10'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Analytics</span>
            </button>
          )}

          {showWrapUpPage && (
            <button
              onClick={() => setActiveTab('wrapup')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs md:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'wrapup'
                  ? 'bg-white text-indigo-700 shadow-[0_3px_10px_-2px_rgba(79,70,229,0.22),0_1px_3px_rgba(15,23,42,0.08)] ring-1 ring-indigo-500/10'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileCheck2 className="w-4 h-4" />
              <span>Wrap-Up</span>
            </button>
          )}
        </nav>

        {/* Top Right: Model Pill + Pancake Side Menu Button */}
        <div className="pointer-events-auto flex items-center gap-2.5 justify-end">
          <button
            onClick={() => (showAgentsPage ? setActiveTab('agents') : onOpenSideMenu())}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/70 border border-white/80 text-slate-800 shadow-sm backdrop-blur-xl hover:border-indigo-400 transition-colors cursor-pointer"
            title={showAgentsPage ? 'Active Model - Click to configure' : 'Active Model - Open menu to enable Agents'}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="capitalize">{llmConfig.provider}:</span>
            <span className="font-mono text-[11px] text-indigo-700 font-bold">
              {llmConfig.model}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSideMenu}
            className="flex items-center justify-center w-11 h-8 rounded-full bg-white/75 border border-white/80 text-slate-700 shadow-sm backdrop-blur-xl hover:border-indigo-400 hover:text-indigo-700 transition-colors cursor-pointer"
            aria-label="Open side menu"
            title="Open side menu"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
