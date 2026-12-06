import React, { useMemo } from 'react';
import {
  AlertCircle,
  BarChart3,
  Camera,
  Download,
  FileSpreadsheet,
  Layers,
} from 'lucide-react';
import { computeQuizAnalytics } from '../core/analyticsCalculator';
import {
  renderAnalyticsPdfBlob,
  renderResultsCsvBlob,
  sheetFileSlug,
  triggerFileDownload,
} from '../core/exporters';
import { useOptiGrade } from '../data/OptiGradeContext';
import { EmptyState, QuizSelectorBar, ScorePill } from '../components/Common';

export const AnalyticsScreen: React.FC = () => {
  const {
    quizzes,
    results,
    selectedQuiz,
    selectedQuizId,
    readyBatchCount,
    strings,
    prefs,
    selectQuiz,
    syncBatchToAnalytics,
    setActiveTab,
    setStatusMessage,
  } = useOptiGrade();

  const analytics = useMemo(
    () => (selectedQuiz ? computeQuizAnalytics(selectedQuiz, results) : null),
    [selectedQuiz, results]
  );

  if (!selectedQuiz) {
    return (
      <EmptyState
        icon={<BarChart3 className="w-7 h-7" />}
        title={strings.noAnalyticsTitle}
        subtitle={strings.noAnalyticsSubtitle}
        action={
          <button
            type="button"
            onClick={() => setActiveTab('quizzes')}
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
          >
            {strings.goToQuizzes}
          </button>
        }
      />
    );
  }

  const maxBucket = analytics ? Math.max(1, ...analytics.buckets.map((b) => b.count)) : 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            {strings.analyticsHeading}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {selectedQuiz.title} ({selectedQuiz.templateCode})
          </p>
        </div>

        {analytics && analytics.totalStudents > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const blob = renderResultsCsvBlob(selectedQuiz, results);
                triggerFileDownload(
                  blob,
                  `${sheetFileSlug(selectedQuiz)}_results.csv`,
                  'text/csv;charset=utf-8'
                );
                setStatusMessage(prefs.isArabic ? 'تم تصدير CSV' : 'Exported CSV');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>{strings.exportCsv}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const blob = renderAnalyticsPdfBlob(selectedQuiz, analytics, results);
                triggerFileDownload(
                  blob,
                  `${sheetFileSlug(selectedQuiz)}_analytics.pdf`,
                  'application/pdf'
                );
                setStatusMessage(prefs.isArabic ? 'تم تحميل تقرير PDF' : 'Downloaded PDF Report');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              <Download className="w-4 h-4" />
              <span>{strings.pdfReport}</span>
            </button>
          </div>
        )}
      </div>

      {/* Pending Batch Queue Banner */}
      {readyBatchCount > 0 && (
        <div className="rounded-2xl border border-teal-500/35 bg-teal-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-medium text-teal-900 dark:text-teal-200">
            <Layers className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
            <span>{strings.pendingBatchBanner(readyBatchCount)}</span>
          </div>
          <button
            type="button"
            onClick={() => syncBatchToAnalytics(selectedQuiz)}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
          >
            {strings.syncBatchNowBtn(readyBatchCount)}
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <QuizSelectorBar
          quizzes={quizzes}
          selectedQuizId={selectedQuizId}
          onSelect={selectQuiz}
          label={strings.selectQuizLabel}
        />
      </div>

      {!analytics || analytics.totalStudents === 0 ? (
        <EmptyState
          icon={<BarChart3 className="w-7 h-7" />}
          title={strings.noGradedPapersTitle}
          subtitle={strings.noAnalyticsSubtitle}
          action={
            <button
              type="button"
              onClick={() => setActiveTab('scan')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
            >
              <Camera className="w-4 h-4" />
              <span>{strings.scanFirstSheet}</span>
            </button>
          }
        />
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {strings.classMean}
              </div>
              <div className="text-2xl font-mono font-bold text-teal-600 dark:text-teal-400 mt-1">
                {strings.localizedNumber(analytics.meanPercentage)}%
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {strings.passRateLabel}
              </div>
              <div className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {strings.localizedNumber(analytics.passRate)}%
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {strings.medianStdDev}
              </div>
              <div className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1">
                {strings.localizedNumber(analytics.medianPercentage)}% /{' '}
                {strings.localizedNumber(analytics.stdDeviation)}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {strings.scoreRangeLabel} ({strings.localizedNumber(analytics.totalStudents)})
              </div>
              <div className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1">
                {strings.localizedNumber(analytics.lowestPercentage)}% –{' '}
                {strings.localizedNumber(analytics.highestPercentage)}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Score Distribution Histogram */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {strings.scoreDistribution}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {strings.scoreDistributionSub}
                </p>
              </div>

              <div className="h-52 flex items-end justify-between gap-3 pt-4">
                {analytics.buckets.map((bucket) => {
                  const pctHeight = Math.round((bucket.count / maxBucket) * 100);
                  return (
                    <div key={bucket.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                      <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                        {strings.localizedNumber(bucket.count)}
                      </span>
                      <div className="w-full max-w-14 bg-slate-100 dark:bg-slate-800 rounded-t-xl h-36 flex items-end overflow-hidden">
                        <div
                          style={{ height: `${Math.max(bucket.count > 0 ? 12 : 0, pctHeight)}%` }}
                          className="w-full bg-teal-600 dark:bg-teal-500 rounded-t-xl transition-all duration-300"
                        />
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {bucket.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Needs Review (Hardest 5) */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500" />
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {strings.needsReviewTitle}
                </h2>
              </div>

              <div className="space-y-2.5">
                {analytics.hardestQuestions.map((hq) => (
                  <div
                    key={hq.questionNumber}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                        Q{String(hq.questionNumber).padStart(2, '0')}
                        <span className="text-xs font-normal text-slate-500 ms-2">
                          Key: {hq.correctOptions.join(',') || '—'}
                        </span>
                      </div>
                      {hq.topDistractor && (
                        <div className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">
                          Top distractor: {hq.topDistractor}
                        </div>
                      )}
                    </div>
                    <ScorePill
                      percentage={hq.correctRate}
                      text={`${strings.localizedNumber(hq.correctRate)}% ${strings.correctRateSuffix}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Item-by-Item Breakdown */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {strings.itemBreakdownHeading}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-start">
                    <th className="py-2 px-2 text-start">Q#</th>
                    <th className="py-2 px-2 text-start">Key</th>
                    <th className="py-2 px-2 text-start">Accuracy</th>
                    <th className="py-2 px-2 text-start">Choices Distribution</th>
                    <th className="py-2 px-2 text-start">Distractor</th>
                    <th className="py-2 px-2 text-start">{strings.blankWord}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {analytics.questionStats.map((st) => (
                    <tr key={st.questionNumber}>
                      <td className="py-2.5 px-2 font-mono font-bold">
                        Q{String(st.questionNumber).padStart(2, '0')}
                      </td>
                      <td className="py-2.5 px-2 font-mono font-semibold text-teal-600 dark:text-teal-400">
                        {st.correctOptions.join(',') || '—'}
                      </td>
                      <td className="py-2.5 px-2">
                        <ScorePill percentage={st.correctRate} />
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(st.optionCounts).map(([opt, count]) => (
                            <span
                              key={opt}
                              className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px]"
                            >
                              {opt}:{strings.localizedNumber(count)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 font-mono text-rose-600 dark:text-rose-400">
                        {st.topDistractor ?? '—'}
                      </td>
                      <td className="py-2.5 px-2 font-mono text-slate-500">
                        {strings.localizedNumber(st.blankCount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
