import React, { useState, useEffect } from 'react';
import { X, Server, Zap, CheckCircle2, AlertCircle, Lock, Save } from 'lucide-react';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  fromName?: string;
}

interface SmtpConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentConfig: SmtpConfig | null;
  onSave: (config: SmtpConfig) => void;
  onClear?: () => void;
}

interface SmtpPreset {
  id: 'custom' | 'gmail' | 'outlook' | 'yahoo' | 'icloud';
  label: string;
  host: string;
  port: number;
  secure: boolean;
  hint: string;
}

const SMTP_PRESETS: SmtpPreset[] = [
  {
    id: 'custom',
    label: 'Custom SMTP',
    host: '',
    port: 465,
    secure: true,
    hint: 'Works with any SMTP relay (port 465 SSL/TLS or port 587 STARTTLS).'
  },
  {
    id: 'gmail',
    label: 'Gmail',
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    hint: 'Use your Gmail address and a Google App Password (port 465 SSL).'
  },
  {
    id: 'outlook',
    label: 'Outlook / 365',
    host: 'smtp.office365.com',
    port: 587,
    secure: false,
    hint: 'Microsoft 365 uses port 587 with STARTTLS (SSL/TLS unchecked).'
  },
  {
    id: 'yahoo',
    label: 'Yahoo',
    host: 'smtp.mail.yahoo.com',
    port: 465,
    secure: true,
    hint: 'Requires a Yahoo Account Security App Password.'
  },
  {
    id: 'icloud',
    label: 'iCloud',
    host: 'smtp.mail.me.com',
    port: 587,
    secure: false,
    hint: 'Requires an Apple ID app-specific password on port 587 STARTTLS.'
  }
];

export const SmtpConfigModal: React.FC<SmtpConfigModalProps> = ({
  isOpen,
  onClose,
  currentConfig,
  onSave,
  onClear
}) => {
  const [presetId, setPresetId] = useState<SmtpPreset['id']>('custom');
  const [fromName, setFromName] = useState('');
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [host, setHost] = useState('');
  const [port, setPort] = useState(465);
  const [secure, setSecure] = useState(true);

  const [isTesting, setIsTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (isOpen && currentConfig) {
      setFromName(currentConfig.fromName || '');
      setUser(currentConfig.user || '');
      setPassword(currentConfig.password || '');
      setHost(currentConfig.host || '');
      setPort(currentConfig.port || 465);
      setSecure(currentConfig.secure);
    }
    if (isOpen) {
      setStatusMsg(null);
    }
  }, [isOpen, currentConfig]);

  if (!isOpen) return null;

  const activePreset = SMTP_PRESETS.find((p) => p.id === presetId) || SMTP_PRESETS[0];

  const handleSelectPreset = (preset: SmtpPreset) => {
    setPresetId(preset.id);
    if (preset.host) {
      setHost(preset.host);
    }
    setPort(preset.port);
    setSecure(preset.secure);
    setStatusMsg(null);
  };

  const handleTest = async () => {
    setIsTesting(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/forwarding/smtp-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host,
          port,
          secure,
          user,
          password
        })
      });
      const data = await res.json();
      setStatusMsg({
        ok: Boolean(data.success),
        text: data.message || (data.success ? 'SMTP connection verified.' : 'SMTP verification failed.')
      });
    } catch (err: any) {
      setStatusMsg({ ok: false, text: err.message || 'Network error verifying SMTP server.' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!host.trim() || !user.trim() || !password) return;
    onSave({
      host: host.trim(),
      port,
      secure,
      user: user.trim(),
      password,
      fromName: fromName.trim() || undefined
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
              <Server className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>Outbound SMTP Settings</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                  Forwarding &amp; Replies
                </span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 font-medium">
                Configure an SMTP server to send approved responses and forwarded emails.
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
            SMTP Provider Preset:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SMTP_PRESETS.map((preset) => (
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Sender Display Name (Optional):
            </label>
            <input
              type="text"
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
              placeholder="e.g. Support Team"
              className="w-full px-3 py-2 text-xs rounded-xl bg-white text-slate-900 border border-slate-300 shadow-2xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                SMTP Email / Username:
              </label>
              <input
                type="text"
                value={user}
                onChange={(e) => setUser(e.target.value)}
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

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-6">
              <label className="block text-xs font-bold text-slate-800 mb-1">
                SMTP Host:
              </label>
              <input
                type="text"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="smtp.domain.com"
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
                onChange={(e) => {
                  const p = parseInt(e.target.value, 10) || 465;
                  setPort(p);
                  if (p === 465) setSecure(true);
                  if (p === 587) setSecure(false);
                }}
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
                <span className="text-xs font-bold text-slate-700">SSL/TLS</span>
              </label>
            </div>
          </div>

          {/* Security note */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 font-medium">
            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>SMTP credentials stay in active browser memory only and are cleared when you close this tab.</span>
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
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTest}
                disabled={isTesting || !host.trim() || !user.trim() || !password}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full border border-indigo-300 text-indigo-700 hover:bg-indigo-50 disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{isTesting ? 'Verifying...' : 'Test SMTP'}</span>
              </button>

              {currentConfig && onClear && (
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    onClose();
                  }}
                  className="px-3 py-2 text-xs font-semibold text-red-600 hover:text-red-800 cursor-pointer"
                >
                  Disconnect
                </button>
              )}
            </div>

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
                disabled={!host.trim() || !user.trim() || !password}
                className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold rounded-full text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed shadow-md shadow-indigo-500/25 transition-all cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save SMTP</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
