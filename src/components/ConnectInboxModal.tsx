import React, { useState } from 'react';
import { X, MailPlus, Zap, CheckCircle2, AlertCircle, Lock, Server, FolderOpen, Download } from 'lucide-react';

export interface ImportedInboxMessage {
  from: string;
  subject: string;
  body: string;
  receivedAt: number;
}

interface ConnectInboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportEmails: (emails: ImportedInboxMessage[], sourceLabel: string) => void;
}

interface ProviderPreset {
  id: 'custom' | 'gmail' | 'outlook' | 'yahoo' | 'icloud';
  label: string;
  host: string;
  port: number;
  secure: boolean;
  hint: string;
}

const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'custom',
    label: 'Custom IMAP',
    host: '',
    port: 993,
    secure: true,
    hint: 'Works with any standard IMAP/IMAPS mail server.'
  },
  {
    id: 'gmail',
    label: 'Gmail',
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    hint: 'Requires a Google App Password (with 2FA enabled).'
  },
  {
    id: 'outlook',
    label: 'Outlook / 365',
    host: 'outlook.office365.com',
    port: 993,
    secure: true,
    hint: 'Use your Microsoft 365 / Outlook address and app password.'
  },
  {
    id: 'yahoo',
    label: 'Yahoo',
    host: 'imap.mail.yahoo.com',
    port: 993,
    secure: true,
    hint: 'Requires a Yahoo Account Security App Password.'
  },
  {
    id: 'icloud',
    label: 'iCloud',
    host: 'imap.mail.me.com',
    port: 993,
    secure: true,
    hint: 'Requires an Apple ID app-specific password.'
  }
];

export const ConnectInboxModal: React.FC<ConnectInboxModalProps> = ({
  isOpen,
  onClose,
  onImportEmails
}) => {
  const [presetId, setPresetId] = useState<ProviderPreset['id']>('custom');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [host, setHost] = useState('');
  const [port, setPort] = useState(993);
  const [secure, setSecure] = useState(true);
  const [folder, setFolder] = useState('INBOX');
  const [availableFolders, setAvailableFolders] = useState<string[]>([]);
  const [limit, setLimit] = useState(10);

  const [isTesting, setIsTesting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!isOpen) return null;

  const activePreset = PROVIDER_PRESETS.find((p) => p.id === presetId) || PROVIDER_PRESETS[0];

  const handleSelectPreset = (preset: ProviderPreset) => {
    setPresetId(preset.id);
    if (preset.host) {
      setHost(preset.host);
    }
    setPort(preset.port);
    setSecure(preset.secure);
    setStatusMsg(null);
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/inbox/imap-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host,
          port,
          secure,
          user: email,
          password
        })
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.folders) && data.folders.length > 0) {
          setAvailableFolders(data.folders);
        }
        setStatusMsg({ ok: true, text: data.message });
      } else {
        setStatusMsg({ ok: false, text: data.message || 'Connection test failed.' });
      }
    } catch (err: any) {
      setStatusMsg({ ok: false, text: err.message || 'Network error testing IMAP connection.' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSync = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSyncing(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/inbox/imap-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host,
          port,
          secure,
          user: email,
          password,
          folder,
          limit
        })
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.emails)) {
        const label = email.trim() ? `IMAP: ${email.trim()}` : `IMAP: ${host.trim()}`;
        onImportEmails(data.emails, label);
        onClose();
      } else {
        setStatusMsg({ ok: false, text: data.message || 'Failed to sync inbox.' });
      }
    } catch (err: any) {
      setStatusMsg({ ok: false, text: err.message || 'Network error syncing inbox.' });
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
              <MailPlus className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>Connect Inbox (IMAP)</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                  Any Provider
                </span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 font-medium">
                Pull recent emails from any IMAP-compatible inbox into your triage queue.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Provider Presets */}
        <div className="mt-4 space-y-1.5">
          <span className="text-[11px] font-bold text-slate-600 block">
            Mail Provider Preset:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {PROVIDER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                  presetId === preset.id
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 font-medium">
            {activePreset.hint}
          </p>
        </div>

        <form onSubmit={handleSync} className="mt-4 space-y-3.5">
          {/* Credentials */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Email / Username:
              </label>
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full px-3 py-2 text-xs rounded-xl bg-white text-slate-900 border border-slate-300 shadow-2xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Password / App Password:
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3 py-2 pr-14 text-xs rounded-xl bg-white text-slate-900 border border-slate-300 shadow-2xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none font-mono"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
          </div>

          {/* Server Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-6">
              <label className="flex items-center gap-1 text-xs font-bold text-slate-800 mb-1">
                <Server className="w-3 h-3 text-slate-500" />
                <span>IMAP Host:</span>
              </label>
              <input
                type="text"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="imap.domain.com"
                className="w-full px-3 py-2 text-xs rounded-xl bg-white text-slate-900 border border-slate-300 shadow-2xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none font-mono"
                required
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Port:
              </label>
              <input
                type="number"
                min={1}
                max={65535}
                value={port}
                onChange={(e) => setPort(parseInt(e.target.value, 10) || 993)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-white text-slate-900 border border-slate-300 shadow-2xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none font-mono"
                required
              />
            </div>

            <div className="sm:col-span-3">
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={secure}
                  onChange={(e) => setSecure(e.target.checked)}
                  className="accent-indigo-600 cursor-pointer"
                />
                <span className="text-xs font-bold text-slate-700">SSL / TLS</span>
              </label>
            </div>
          </div>

          {/* Folder & Fetch Limit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1 text-xs font-bold text-slate-800 mb-1">
                <FolderOpen className="w-3 h-3 text-slate-500" />
                <span>Mailbox Folder:</span>
              </label>
              {availableFolders.length > 0 ? (
                <select
                  value={folder}
                  onChange={(e) => setFolder(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white text-slate-900 border border-slate-300 shadow-2xs focus:border-indigo-500 outline-none cursor-pointer"
                >
                  {availableFolders.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={folder}
                  onChange={(e) => setFolder(e.target.value)}
                  placeholder="INBOX"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white text-slate-900 border border-slate-300 shadow-2xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none font-mono"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Latest Messages to Import:
              </label>
              <select
                value={limit}
                onChange={(e) => setLimit(parseInt(e.target.value, 10))}
                className="w-full px-3 py-2 text-xs rounded-xl bg-white text-slate-900 border border-slate-300 shadow-2xs focus:border-indigo-500 outline-none cursor-pointer"
              >
                <option value={5}>Latest 5 emails</option>
                <option value={10}>Latest 10 emails</option>
                <option value={25}>Latest 25 emails</option>
                <option value={50}>Latest 50 emails</option>
              </select>
            </div>
          </div>

          {/* Security notice */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 font-medium">
            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>Credentials are used only for this sync request and are never saved to browser storage or disk.</span>
          </div>

          {/* Status Feedback */}
          {statusMsg && (
            <div
              className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
                statusMsg.ok
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-red-50 text-red-800 border-red-200'
              }`}
            >
              {statusMsg.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
              )}
              <span className="leading-relaxed font-medium">{statusMsg.text}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between flex-wrap gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isTesting || isSyncing || !host.trim() || !email.trim() || !password}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full border border-indigo-300 text-indigo-700 hover:bg-indigo-50 disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{isTesting ? 'Testing...' : 'Test Connection'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold rounded-full border border-slate-300 text-slate-700 hover:bg-slate-100 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSyncing || isTesting || !host.trim() || !email.trim() || !password}
                className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold rounded-full text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed shadow-md shadow-indigo-500/25 transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isSyncing ? 'Syncing...' : 'Import Emails'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
