import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  ClipboardCheck,
  FileText,
  KeyRound,
  LayoutGrid,
  Lock,
  Moon,
  Sun,
} from 'lucide-react';
import { useOptiGrade } from '../data/OptiGradeContext';
import { AnalyticsScreen } from './AnalyticsScreen';
import { ExamTemplateEditScreen } from './ExamTemplateEditScreen';
import { QuizEditorScreen } from './QuizEditorScreen';
import { QuizzesScreen } from './QuizzesScreen';
import { ResultsScreen } from './ResultsScreen';
import { ToastBanner } from '../components/Common';

type PortalTab = 'exams' | 'results' | 'analytics';

export const PortalApp: React.FC = () => {
  const {
    ready,
    hostState,
    strings,
    prefs,
    isDark,
    cycleThemeMode,
    toggleLanguage,
    editingQuiz,
    isCreatingNewQuiz,
    editingLayoutQuizId,
    statusMessage,
    setStatusMessage,
    appendHostLog,
  } = useOptiGrade();

  const [unlocked, setUnlocked] = useState(!hostState.pinEnabled);
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState(false);
  const [tab, setTab] = useState<PortalTab>('exams');

  useEffect(() => {
    if (!hostState.pinEnabled) setUnlocked(true);
  }, [hostState.pinEnabled]);

  useEffect(() => {
    if (hostState.isRunning && unlocked) {
      appendHostLog('GET', `/portal/${tab}`, 200, 'Companion Studio');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, unlocked]);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 text-sm">
        Loading OptiGrade Studio...
      </div>
    );
  }

  if (!hostState.isRunning) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3 shadow-lg">
          <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {strings.hostOfflineTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {strings.hostSubtitle}
          </p>
        </div>
      </div>
    );
  }

  if (hostState.pinEnabled && !unlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (pinEntry.trim() === hostState.pinCode) {
              setUnlocked(true);
              setPinError(false);
              appendHostLog('POST', '/portal/auth', 200, 'Companion Studio');
            } else {
              setPinError(true);
              appendHostLog('POST', '/portal/auth', 401, 'Companion Studio');
            }
          }}
          className="max-w-sm w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xl"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-teal-500/12 text-teal-600 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {strings.portSecurityTitle}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {strings.browserPinLabel}
              </p>
            </div>
          </div>

          <input
            type="password"
            inputMode="numeric"
            value={pinEntry}
            onChange={(e) => {
              setPinEntry(e.target.value.replace(/\D/g, '').slice(0, 8));
              setPinError(false);
            }}
            placeholder="••••"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-center font-mono text-xl tracking-[0.4em]"
            autoFocus
          />

          {pinError && (
            <div className="text-xs text-rose-600 font-semibold text-center">
              Incorrect PIN
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
          >
            Unlock Studio
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/optigrade-icon.jpg"
              alt="OptiGrade"
              className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
            />
            <div>
              <div className="text-sm font-bold leading-tight">
                {strings.appTitle} Studio
              </div>
              <div className="text-[11px] text-teal-600 dark:text-teal-400 font-semibold">
                {strings.hostingActivePrefix}
              </div>
            </div>
          </div>

          <nav className="flex items-center gap-1">
            {(
              [
                ['exams', strings.navQuizzes, LayoutGrid],
                ['results', strings.navResults, ClipboardCheck],
                ['analytics', strings.navReports, BarChart3],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  tab === id
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={cycleThemeMode}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title={strings.toggleThemeDesc}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleLanguage}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold"
            >
              {prefs.isArabic ? 'EN' : 'عربي'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        {editingLayoutQuizId ? (
          <ExamTemplateEditScreen />
        ) : editingQuiz || isCreatingNewQuiz ? (
          <QuizEditorScreen />
        ) : tab === 'exams' ? (
          <QuizzesScreen />
        ) : tab === 'results' ? (
          <ResultsScreen />
        ) : (
          <AnalyticsScreen />
        )}
      </main>

      <ToastBanner message={statusMessage} onDismiss={() => setStatusMessage(null)} />
    </div>
  );
};
