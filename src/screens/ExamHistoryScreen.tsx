import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  ClipboardCheck,
  FileText,
  History,
  Layers,
  Search,
  Trash2,
} from 'lucide-react';
import { useOptiGrade } from '../data/OptiGradeContext';
import { ExamHistoryEventType } from '../types/models';
import { ConfirmDialog, EmptyState, ScorePill } from '../components/Common';

type HistoryFilter = 'ALL' | 'SCANS' | 'EXPORTS' | 'EXAMS';

export const ExamHistoryScreen: React.FC = () => {
  const {
    history,
    quizzes,
    strings,
    clearHistory,
    selectQuiz,
    setActiveTab,
  } = useOptiGrade();

  const [filter, setFilter] = useState<HistoryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const quizIds = useMemo(() => new Set(quizzes.map((q) => q.id)), [quizzes]);

  const stats = useMemo(() => {
    const batchSessions = history.filter(
      (h) => h.eventType === ExamHistoryEventType.BATCH_SCAN
    ).length;
    const sheetsGraded = history
      .filter(
        (h) =>
          h.eventType === ExamHistoryEventType.SINGLE_SCAN ||
          h.eventType === ExamHistoryEventType.BATCH_SCAN
      )
      .reduce((acc, h) => acc + h.sheetsProcessed, 0);
    return {
      totalEvents: history.length,
      batchSessions,
      sheetsGraded,
    };
  }, [history]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((h) => {
      if (
        filter === 'SCANS' &&
        h.eventType !== ExamHistoryEventType.SINGLE_SCAN &&
        h.eventType !== ExamHistoryEventType.BATCH_SCAN
      ) {
        return false;
      }
      if (
        filter === 'EXPORTS' &&
        h.eventType !== ExamHistoryEventType.EXPORT_DOCX &&
        h.eventType !== ExamHistoryEventType.EXPORT_PDF &&
        h.eventType !== ExamHistoryEventType.EXPORT_OMR
      ) {
        return false;
      }
      if (
        filter === 'EXAMS' &&
        h.eventType !== ExamHistoryEventType.CREATED &&
        h.eventType !== ExamHistoryEventType.UPDATED &&
        h.eventType !== ExamHistoryEventType.VERSIONS_GENERATED
      ) {
        return false;
      }
      if (!q) return true;
      return (
        h.quizTitle.toLowerCase().includes(q) ||
        h.templateCode.toLowerCase().includes(q) ||
        h.className.toLowerCase().includes(q) ||
        h.subject.toLowerCase().includes(q)
      );
    });
  }, [history, filter, searchQuery]);

  const eventLabel = (ev: ExamHistoryEventType) => {
    switch (ev) {
      case ExamHistoryEventType.CREATED:
        return strings.historyEventCreated;
      case ExamHistoryEventType.UPDATED:
        return strings.historyEventUpdated;
      case ExamHistoryEventType.SINGLE_SCAN:
        return strings.historyEventSingleScan;
      case ExamHistoryEventType.BATCH_SCAN:
        return strings.historyEventBatchScan;
      case ExamHistoryEventType.EXPORT_DOCX:
        return strings.historyEventExportDocx;
      case ExamHistoryEventType.EXPORT_PDF:
        return strings.historyEventExportPdf;
      case ExamHistoryEventType.EXPORT_OMR:
        return strings.historyEventExportOmr;
      case ExamHistoryEventType.VERSIONS_GENERATED:
        return strings.historyEventVersions;
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            {strings.examHistoryHeading}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {strings.examHistorySubtitle}
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 self-start sm:self-auto"
          >
            <Trash2 className="w-4 h-4" />
            <span>{strings.clearHistoryBtn}</span>
          </button>
        )}
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {strings.historyTotalEventsLabel}
          </div>
          <div className="text-2xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1">
            {strings.localizedNumber(stats.totalEvents)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {strings.historyBatchSessionsLabel}
          </div>
          <div className="text-2xl font-mono font-bold text-teal-600 dark:text-teal-400 mt-1">
            {strings.localizedNumber(stats.batchSessions)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {strings.historySheetsGradedLabel}
          </div>
          <div className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {strings.localizedNumber(stats.sheetsGraded)}
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['ALL', strings.historyFilterAll],
              ['SCANS', strings.historyFilterScans],
              ['EXPORTS', strings.historyFilterExports],
              ['EXAMS', strings.historyFilterExams],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                filter === id
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={strings.searchHistoryPlaceholder}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ps-9 pe-3 py-2 text-xs sm:text-sm"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<History className="w-7 h-7" />}
          title={strings.noExamHistoryTitle}
          subtitle={strings.noExamHistorySubtitle}
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const exists = quizIds.has(item.quizId);
            const dt = new Date(item.createdAtMillis).toLocaleString();
            const isScan =
              item.eventType === ExamHistoryEventType.BATCH_SCAN ||
              item.eventType === ExamHistoryEventType.SINGLE_SCAN;

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isScan
                        ? 'bg-teal-500/12 text-teal-600 dark:text-teal-400'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {item.eventType === ExamHistoryEventType.BATCH_SCAN ? (
                      <Layers className="w-5 h-5" />
                    ) : (
                      <FileText className="w-5 h-5" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-teal-500/12 text-teal-700 dark:text-teal-300 text-[11px] font-semibold">
                        {eventLabel(item.eventType)}
                      </span>
                      <span className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                        {item.quizTitle}
                      </span>
                      {item.templateCode && (
                        <span className="font-mono text-xs text-slate-500">{item.templateCode}</span>
                      )}
                      {!exists && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-semibold text-slate-500">
                          {strings.historyDeletedExamTag}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
                      <span>{dt}</span>
                      {item.details && <span>• {item.details}</span>}
                      {item.sheetsProcessed > 0 && (
                        <span>
                          • {strings.localizedNumber(item.sheetsProcessed)} {strings.sheetsUnitShort}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {item.meanPercentage !== null && (
                    <ScorePill
                      percentage={item.meanPercentage}
                      text={`${strings.meanShortLabel}: ${strings.localizedNumber(
                        item.meanPercentage
                      )}%`}
                    />
                  )}
                  {exists && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          selectQuiz(item.quizId);
                          setActiveTab('reports');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-teal-500"
                      >
                        <BarChart3 className="w-3.5 h-3.5 text-teal-600" />
                        <span>{strings.historyOpenAnalytics}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          selectQuiz(item.quizId);
                          setActiveTab('results');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-teal-500"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5 text-teal-600" />
                        <span>{strings.historyOpenResults}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        title={strings.clearHistoryConfirmTitle}
        body={strings.clearHistoryConfirmBody}
        confirmLabel={strings.clearHistoryBtn}
        cancelLabel={strings.cancel}
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={async () => {
          await clearHistory();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
};
