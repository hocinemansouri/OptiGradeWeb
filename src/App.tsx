import React, { useMemo } from 'react';
import {
  BarChart3,
  Camera,
  ClipboardCheck,
  History,
  Laptop,
  LayoutGrid,
  Moon,
  Settings,
  Sun,
  Users,
} from 'lucide-react';
import { ImportConflictModal } from './components/ExamShareModals';
import { ToastBanner } from './components/Common';
import { OfflineIndicator, PWAInstallButton } from './components/PWAComponents';
import { MainTab, OptiGradeProvider, useOptiGrade } from './data/OptiGradeContext';
import { AnalyticsScreen } from './screens/AnalyticsScreen';
import { ClassesScreen } from './screens/ClassesScreen';
import { ExamHistoryScreen } from './screens/ExamHistoryScreen';
import { ExamTemplateEditScreen } from './screens/ExamTemplateEditScreen';
import { HostScreen } from './screens/HostScreen';
import { PortalApp } from './screens/PortalApp';
import { QuizEditorScreen } from './screens/QuizEditorScreen';
import { QuizzesScreen } from './screens/QuizzesScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { ScanScreen } from './screens/ScanScreen';
import { SettingsScreen } from './screens/SettingsScreen';

const MainShell: React.FC = () => {
  const {
    ready,
    strings,
    prefs,
    isDark,
    activeTab,
    editingQuiz,
    isCreatingNewQuiz,
    editingLayoutQuizId,
    readyBatchCount,
    statusMessage,
    setActiveTab,
    closeQuizEditor,
    closeLayoutEditor,
    cycleThemeMode,
    toggleLanguage,
    setStatusMessage,
  } = useOptiGrade();

  const navItems: {
    id: MainTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = useMemo(
    () => [
      { id: 'quizzes', label: strings.navQuizzes, icon: LayoutGrid },
      { id: 'classes', label: strings.navClasses, icon: Users },
      {
        id: 'scan',
        label: strings.navScan,
        icon: Camera,
        badge: readyBatchCount > 0 ? readyBatchCount : undefined,
      },
      { id: 'results', label: strings.navResults, icon: ClipboardCheck },
      { id: 'reports', label: strings.navReports, icon: BarChart3 },
    ],
    [strings, readyBatchCount]
  );

  const handleSelectNav = (tab: MainTab) => {
    closeQuizEditor();
    closeLayoutEditor();
    setActiveTab(tab);
  };

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 text-sm">
        Loading OptiGrade...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Application Header */}
      <header className="sticky top-0 z-30 safe-pt border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleSelectNav('quizzes')}
            className="flex items-center gap-2.5 text-start"
          >
            <img
              src="/optigrade-icon.jpg"
              alt={strings.appTitle}
              className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shadow-2xs"
            />
            <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {strings.appTitle}
            </span>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-teal-500/12 text-teal-700 dark:text-teal-300 text-[11px] font-semibold">
              {strings.localBadge}
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            <PWAInstallButton isArabic={prefs.isArabic} />
            <button
              type="button"
              onClick={() => handleSelectNav('host')}
              title={strings.navHost}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                activeTab === 'host'
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Laptop className="w-4 h-4" />
              <span className="hidden sm:inline">{strings.navHost}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav('history')}
              title={strings.navExamHistory}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                activeTab === 'history'
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <History className="w-4 h-4" />
              <span className="hidden sm:inline">{strings.navExamHistory}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav('settings')}
              title={strings.navSettings}
              className={`p-2 rounded-xl border transition-colors ${
                activeTab === 'settings'
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={cycleThemeMode}
              title={strings.toggleThemeDesc}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={toggleLanguage}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {strings.languageToggleLabel}
            </button>
          </div>
        </div>
      </header>

      {/* Body Layout: Desktop Sidebar + Main Canvas */}
      <div className="flex-1 max-w-7xl w-full mx-auto flex">
        <aside className="hidden md:flex flex-col w-56 shrink-0 border-e border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 p-3 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              activeTab === item.id &&
              !editingQuiz &&
              !isCreatingNewQuiz &&
              !editingLayoutQuizId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md font-mono text-[11px] font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                    }`}
                  >
                    {strings.localizedNumber(item.badge)}
                  </span>
                )}
              </button>
            );
          })}

          <div className="my-2 border-t border-slate-200 dark:border-slate-800" />

          {(
            [
              ['history', strings.navExamHistory, History],
              ['host', strings.navHost, Laptop],
              ['settings', strings.navSettings, Settings],
            ] as const
          ).map(([id, label, Icon]) => {
            const active =
              activeTab === id && !editingQuiz && !isCreatingNewQuiz && !editingLayoutQuizId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectNav(id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </aside>

        <main className="flex-1 min-w-0 p-4 sm:p-6 pb-24 md:pb-8">
          {editingLayoutQuizId ? (
            <ExamTemplateEditScreen />
          ) : editingQuiz || isCreatingNewQuiz ? (
            <QuizEditorScreen />
          ) : activeTab === 'quizzes' ? (
            <QuizzesScreen />
          ) : activeTab === 'classes' ? (
            <ClassesScreen />
          ) : activeTab === 'scan' ? (
            <ScanScreen />
          ) : activeTab === 'results' ? (
            <ResultsScreen />
          ) : activeTab === 'reports' ? (
            <AnalyticsScreen />
          ) : activeTab === 'history' ? (
            <ExamHistoryScreen />
          ) : activeTab === 'host' ? (
            <HostScreen />
          ) : (
            <SettingsScreen />
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 safe-pb border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
        <div className="grid grid-cols-5 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              activeTab === item.id &&
              !editingQuiz &&
              !isCreatingNewQuiz &&
              !editingLayoutQuizId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'text-teal-600 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -end-2.5 min-w-4 h-4 px-1 rounded-full bg-teal-600 text-white font-mono text-[10px] font-bold flex items-center justify-center">
                      {prefs.isArabic ? strings.localizedNumber(item.badge) : item.badge}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full px-1">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <ImportConflictModal />
      <OfflineIndicator isArabic={prefs.isArabic} />
      <ToastBanner message={statusMessage} onDismiss={() => setStatusMessage(null)} />
    </div>
  );
};

export function App(): React.ReactElement {
  const isPortal =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('portal') === '1';

  return (
    <OptiGradeProvider>{isPortal ? <PortalApp /> : <MainShell />}</OptiGradeProvider>
  );
}

export default App;
