import React, { useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Laptop,
  Power,
  ShieldCheck,
} from 'lucide-react';
import { useOptiGrade } from '../data/OptiGradeContext';

export const HostScreen: React.FC = () => {
  const {
    hostState,
    strings,
    prefs,
    setHostRunning,
    setHostPinConfig,
    setStatusMessage,
  } = useOptiGrade();

  const [pinDraft, setPinDraft] = useState(hostState.pinCode);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const portalUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?portal=1`
      : 'http://localhost:3000/?portal=1';

  const pinTooShort = pinDraft.replace(/\D/g, '').length > 0 && !/^\d{4,8}$/.test(pinDraft);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopiedUrl(true);
      setStatusMessage(prefs.isArabic ? 'تم نسخ رابط البوابة' : 'Portal URL copied');
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
          {strings.hostHeading}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          {strings.hostSubtitle}
        </p>
      </div>

      {/* Portal Status Card */}
      <div
        className={`rounded-2xl border p-5 space-y-4 transition-colors ${
          hostState.isRunning
            ? 'border-teal-500/40 bg-teal-500/5 dark:bg-teal-950/20'
            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                hostState.isRunning
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
              }`}
            >
              <Laptop className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {hostState.isRunning ? strings.hostingActivePrefix : strings.hostOfflineTitle}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                    hostState.isRunning
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {hostState.isRunning ? strings.hostLive : strings.hostOff}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                {strings.localizedNumber(hostState.requestsServed)} requests served
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setHostRunning(!hostState.isRunning)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              hostState.isRunning
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-teal-600 hover:bg-teal-700 text-white'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{hostState.isRunning ? strings.stopHostBtn : strings.startHostBtn}</span>
          </button>
        </div>

        {/* Portal URL + Launch Link */}
        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {strings.browserUrlLabel}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-950 font-mono text-xs text-slate-800 dark:text-slate-200 truncate">
              {portalUrl}
            </code>

            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copiedUrl ? (
                <Check className="w-3.5 h-3.5 text-teal-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>Copy</span>
            </button>

            <a
              href={portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                hostState.isRunning
                  ? 'bg-teal-600 hover:bg-teal-700 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 pointer-events-none'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{strings.openPortalWindowBtn}</span>
            </a>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{strings.hostNetworkTip}</p>
        </div>
      </div>

      {/* PIN Security Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {strings.portSecurityTitle}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {strings.requirePinSubtitle}
              </div>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={hostState.pinEnabled}
              onChange={(e) => setHostPinConfig(e.target.checked, pinDraft)}
              className="accent-teal-600 w-4 h-4 rounded"
            />
            <span>{strings.requirePinTitle}</span>
          </label>
        </div>

        {hostState.pinEnabled && (
          <div className="pt-2 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              {strings.browserPinLabel}
            </label>
            <div className="flex items-center gap-2">
              <div className="relative max-w-[180px]">
                <KeyRound className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={pinDraft}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, '').slice(0, 8);
                    setPinDraft(clean);
                    if (/^\d{4,8}$/.test(clean)) {
                      setHostPinConfig(true, clean);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ps-9 pe-3 py-2 font-mono text-sm tracking-widest"
                />
              </div>
              <span className="text-xs font-mono text-teal-600 dark:text-teal-400 font-semibold">
                PIN: {hostState.pinCode}
              </span>
            </div>
            {pinTooShort && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                {strings.pinTooShortHint}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Live Activity Log */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
          <Activity className="w-4 h-4 text-teal-600" />
          <span>{strings.liveActivityTitle}</span>
        </div>

        {hostState.recentLogs.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            {strings.noRequestsYet}
          </div>
        ) : (
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 font-mono text-xs">
            {hostState.recentLogs.map((log) => (
              <div
                key={log.id}
                className="px-3 py-2 flex items-center justify-between gap-3 bg-slate-50/40 dark:bg-slate-950/30"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300 font-bold">
                    {log.method}
                  </span>
                  <span className="text-slate-800 dark:text-slate-200 truncate">{log.path}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-500">
                  <span
                    className={
                      log.statusCode >= 400 ? 'text-rose-500 font-bold' : 'text-emerald-600 font-bold'
                    }
                  >
                    {log.statusCode}
                  </span>
                  <span>{new Date(log.timestampMillis).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
