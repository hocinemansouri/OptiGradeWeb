import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Image as ImageIcon,
  Pencil,
  Search,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import { buildScanResultFromAnswers, gradeQuiz } from '../core/omrGrader';
import { useOptiGrade } from '../data/OptiGradeContext';
import {
  QuestionType,
  QuizTemplate,
  ScanResult,
  getQuizAllowMultipleFor,
  getQuizValidOptionsFor,
} from '../types/models';
import {
  ConfirmDialog,
  EmptyState,
  ModalShell,
  QuizSelectorBar,
  ScorePill,
  ZoomableSheetModal,
} from '../components/Common';

export const ResultsScreen: React.FC = () => {
  const {
    quizzes,
    classes,
    results,
    selectedQuiz,
    selectedQuizId,
    strings,
    prefs,
    selectQuiz,
    updateResult,
    deleteResult,
    setActiveTab,
    setStatusMessage,
  } = useOptiGrade();

  const [filterAllQuizzes, setFilterAllQuizzes] = useState(false);
  const [filterClassId, setFilterClassId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingResult, setEditingResult] = useState<ScanResult | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ScanResult | null>(null);
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return results.filter((r) => {
      if (!filterAllQuizzes && selectedQuizId && r.quizId !== selectedQuizId) return false;
      if (filterClassId !== 'ALL' && r.classId !== filterClassId) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.studentCode.toLowerCase().includes(q) ||
        r.quizTitle.toLowerCase().includes(q) ||
        r.className.toLowerCase().includes(q)
      );
    });
  }, [results, filterAllQuizzes, selectedQuizId, filterClassId, searchQuery]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            {strings.studentResultsHeading}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {strings.localizedNumber(filteredResults.length)} {strings.gradedUnit}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('scan')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold self-start sm:self-auto"
        >
          <Camera className="w-4 h-4" />
          <span>{strings.openScanner}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!filterAllQuizzes ? (
            <QuizSelectorBar
              quizzes={quizzes}
              selectedQuizId={selectedQuizId}
              onSelect={selectQuiz}
              label={strings.selectQuizLabel}
            />
          ) : (
            <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              {strings.allQuizzesFilter}
            </div>
          )}

          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-950 text-xs">
            <button
              type="button"
              onClick={() => setFilterAllQuizzes(false)}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                !filterAllQuizzes
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {strings.activeQuizFilter}
            </button>
            <button
              type="button"
              onClick={() => setFilterAllQuizzes(true)}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                filterAllQuizzes
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {strings.allQuizzesFilter}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={strings.searchResultsPlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ps-9 pe-3 py-2 text-xs sm:text-sm"
            />
          </div>

          {classes.length > 0 && (
            <select
              value={filterClassId}
              onChange={(e) => setFilterClassId(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
            >
              <option value="ALL">{strings.allClassesFilter}</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {filteredResults.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="w-7 h-7" />}
          title={strings.noResultsTitle}
          subtitle={strings.noResultsSubtitle}
          action={
            <button
              type="button"
              onClick={() => setActiveTab('scan')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
            >
              <Camera className="w-4 h-4" />
              <span>{strings.openScanner}</span>
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredResults.map((res) => (
            <div
              key={res.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center gap-3.5 shadow-2xs"
            >
              {res.sheetImageDataUrl ? (
                <button
                  type="button"
                  onClick={() => setZoomPhotoUrl(res.sheetImageDataUrl)}
                  className="w-14 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950 shrink-0 relative group"
                >
                  <img
                    src={res.sheetImageDataUrl}
                    alt={res.studentName}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <ZoomIn className="w-4 h-4 text-white" />
                  </div>
                </button>
              ) : (
                <div className="w-14 h-16 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </div>
              )}

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                    {res.studentName}
                  </span>
                  {res.studentCode && (
                    <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {res.studentCode}
                    </span>
                  )}
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {res.quizTitle}
                  {res.className ? ` • ${res.className}` : ''}
                </div>

                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                    {strings.localizedNumber(res.score)} / {strings.localizedNumber(res.maxScore)}
                  </span>
                  <ScorePill percentage={res.percentage} />
                  <span className="text-[11px] font-mono text-slate-500">
                    {strings.localizedNumber(res.correctCount)}✓ /{' '}
                    {strings.localizedNumber(res.wrongCount)}✗ /{' '}
                    {strings.localizedNumber(res.blankCount)}○
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingResult(res)}
                  title={strings.sheetBreakdown}
                  className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(res)}
                  title={strings.delete}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editingResult && (
        <ResultDetailEditModal
          result={editingResult}
          quiz={quizzes.find((q) => q.id === editingResult.quizId) ?? selectedQuiz}
          onClose={() => setEditingResult(null)}
          onSave={async (updated) => {
            await updateResult(updated);
            setEditingResult(null);
            setStatusMessage(
              prefs.isArabic ? 'تم تحديث الدرجة والتعديلات' : 'Student result updated'
            );
          }}
        />
      )}

      <ZoomableSheetModal
        open={Boolean(zoomPhotoUrl)}
        imageUrl={zoomPhotoUrl}
        title={strings.viewSheetPicture}
        onClose={() => setZoomPhotoUrl(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={strings.deleteResultTitle}
        body={confirmDelete ? `${confirmDelete.studentName} (${confirmDelete.percentage}%)` : ''}
        confirmLabel={strings.delete}
        cancelLabel={strings.cancel}
        destructive
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (confirmDelete) {
            await deleteResult(confirmDelete.id, confirmDelete.quizId);
            setConfirmDelete(null);
          }
        }}
      />
    </div>
  );
};

const ResultDetailEditModal: React.FC<{
  result: ScanResult;
  quiz: QuizTemplate | null;
  onClose: () => void;
  onSave: (updated: ScanResult) => Promise<void>;
}> = ({ result, quiz, onClose, onSave }) => {
  const { strings } = useOptiGrade();
  const [name, setName] = useState(result.studentName);
  const [code, setCode] = useState(result.studentCode);
  const [answers, setAnswers] = useState<Record<string, string[]>>(result.answers);
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>(result.textAnswers);
  const [zoomOpen, setZoomOpen] = useState(false);

  const evalRes = useMemo(
    () => (quiz ? gradeQuiz(quiz, answers, textAnswers) : null),
    [quiz, answers, textAnswers]
  );

  const toggleAnswer = (qNum: number, letter: string) => {
    if (!quiz) return;
    const k = String(qNum);
    const allowMulti = getQuizAllowMultipleFor(quiz, qNum);
    const cur = answers[k] ?? [];
    const nextList = allowMulti
      ? cur.includes(letter)
        ? cur.filter((x) => x !== letter)
        : [...cur, letter].sort()
      : cur.includes(letter) && cur.length === 1
      ? []
      : [letter];
    setAnswers((prev) => ({ ...prev, [k]: nextList }));
  };

  const handleSave = async () => {
    if (!quiz) {
      await onSave({
        ...result,
        studentName: name.trim() || result.studentName,
        studentCode: code.trim(),
      });
      return;
    }
    const rebuilt = buildScanResultFromAnswers({
      quiz,
      studentName: name,
      studentCode: code,
      answers,
      confidence: result.confidence,
      textAnswers,
      sheetImageDataUrl: result.sheetImageDataUrl,
      existingId: result.id,
      classId: result.classId,
      className: result.className,
      studentRosterId: result.studentRosterId,
      createdAtMillis: result.createdAtMillis,
    });
    await onSave(rebuilt);
  };

  return (
    <>
      <ModalShell
        open
        onClose={onClose}
        title={strings.sheetBreakdown}
        subtitle={result.quizTitle}
        maxWidth="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              {strings.cancel}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{strings.saveCorrections}</span>
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.studentNameRequired}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.studentIdLabel}
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          {evalRes && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between">
              <span className="font-mono text-lg font-bold text-teal-600 dark:text-teal-400">
                {strings.localizedNumber(evalRes.score)} / {strings.localizedNumber(evalRes.maxScore)}
              </span>
              <ScorePill percentage={evalRes.percentage} />
            </div>
          )}

          {result.sheetImageDataUrl && (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950 overflow-hidden relative group"
            >
              <img
                src={result.sheetImageDataUrl}
                alt={result.studentName}
                className="max-h-56 w-full object-contain"
              />
              <div className="absolute bottom-2 end-2 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-xs font-semibold flex items-center gap-1">
                <ZoomIn className="w-3.5 h-3.5" />
                <span>{strings.viewSheetPicture}</span>
              </div>
            </button>
          )}

          {evalRes && quiz && (
            <div className="max-h-72 overflow-y-auto space-y-2 pe-1">
              {evalRes.breakdowns.map((b) => {
                const k = String(b.questionNumber);
                return (
                  <div
                    key={b.questionNumber}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold">
                        Q{String(b.questionNumber).padStart(2, '0')}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {strings.expectedKeyPrefix}{' '}
                        {b.questionType === QuestionType.TEXT_ANSWER
                          ? b.expectedText || '—'
                          : b.correctAnswers.join(',') || '—'}
                      </span>
                    </div>

                    {b.questionType === QuestionType.TEXT_ANSWER ? (
                      <input
                        type="text"
                        value={textAnswers[k] ?? ''}
                        onChange={(e) =>
                          setTextAnswers((prev) => ({ ...prev, [k]: e.target.value }))
                        }
                        placeholder={strings.typeStudentTextAnswer}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs min-w-[180px]"
                      />
                    ) : (
                      <div className="flex items-center gap-1 flex-wrap">
                        {getQuizValidOptionsFor(quiz, b.questionNumber).map((letter) => {
                          const sel = (answers[k] ?? []).includes(letter);
                          const isKey = b.correctAnswers.includes(letter);
                          return (
                            <button
                              key={letter}
                              type="button"
                              onClick={() => toggleAnswer(b.questionNumber, letter)}
                              className={`w-7 h-7 rounded-full font-mono text-[11px] font-bold border ${
                                sel && isKey
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : sel && !isKey
                                  ? 'bg-rose-600 border-rose-600 text-white'
                                  : !sel && isKey
                                  ? 'border-amber-500 text-amber-600'
                                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {letter}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </ModalShell>

      <ZoomableSheetModal
        open={zoomOpen}
        imageUrl={result.sheetImageDataUrl || null}
        title={result.studentName}
        onClose={() => setZoomOpen(false)}
      />
    </>
  );
};
