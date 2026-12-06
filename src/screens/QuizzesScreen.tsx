import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Send,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { generateExamVersions } from '../core/examVersionGenerator';
import {
  renderExamDocxBlob,
  renderExamDocumentPages,
  renderMultiVersionExamPdfBlob,
  renderSheetPngCanvas,
  renderTiledOmrPdfBlob,
  sheetFileSlug,
  triggerFileDownload,
} from '../core/exporters';
import {
  buildAiPromptTemplate,
  parseExamSpreadsheetBuffer,
  renderExamTemplateCsvString,
  renderExamTemplateXlsxBlob,
} from '../core/spreadsheetCodec';
import { useOptiGrade } from '../data/OptiGradeContext';
import {
  ExamHistoryEventType,
  QuizTemplate,
  ScoringMode,
  countWrittenQuestions,
  defaultOmrFieldConfig,
  hasMixedQuestionTypes,
  hasMultiAnswerQuestions,
  minimalOmrFieldConfig,
} from '../types/models';
import { ConfirmDialog, EmptyState, ModalShell, OmrCanvasPreview } from '../components/Common';
import { ImportExamModal, QrCodeViewerModal, ShareExamModal } from '../components/ExamShareModals';

export const QuizzesScreen: React.FC = () => {
  const {
    quizzes,
    results,
    strings,
    prefs,
    startCreateQuiz,
    startEditQuiz,
    startEditLayout,
    saveQuiz,
    saveManyQuizzes,
    deleteQuiz,
    selectQuiz,
    setActiveTab,
    recordHistory,
    setStatusMessage,
  } = useOptiGrade();

  const [omrPreviewQuiz, setOmrPreviewQuiz] = useState<QuizTemplate | null>(null);
  const [a4PreviewQuiz, setA4PreviewQuiz] = useState<QuizTemplate | null>(null);
  const [excelQuiz, setExcelQuiz] = useState<QuizTemplate | null>(null);
  const [shuffleQuiz, setShuffleQuiz] = useState<QuizTemplate | null>(null);
  const [shareQuiz, setShareQuiz] = useState<QuizTemplate | null>(null);
  const [qrViewerVersions, setQrViewerVersions] = useState<QuizTemplate[] | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [confirmDeleteQuiz, setConfirmDeleteQuiz] = useState<QuizTemplate | null>(null);

  const scoringLabel = (mode: ScoringMode) => {
    if (mode === ScoringMode.ALL_OR_NOTHING) return strings.scoreExactMatch;
    if (mode === ScoringMode.PENALTY_WRONG) return strings.scoreNegativePenalty;
    return strings.scorePartialCredit;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            {strings.quizzesHeading}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {strings.quizzesSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors"
          >
            <Download className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>{strings.importExamTitle}</span>
          </button>

          <button
            type="button"
            onClick={startCreateQuiz}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{strings.createQuizTemplate}</span>
          </button>
        </div>
      </div>

      {quizzes.length === 0 ? (
        <EmptyState
          icon={<LayoutGrid className="w-7 h-7" />}
          title={strings.noQuizzesTitle}
          subtitle={strings.noQuizzesSubtitle}
          action={
            <button
              type="button"
              onClick={startCreateQuiz}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>{strings.createQuizTemplate}</span>
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {quizzes.map((quiz) => {
            const gradedCount = results.filter((r) => r.quizId === quiz.id).length;
            const hasMulti = hasMultiAnswerQuestions(quiz);
            const isMixed = hasMixedQuestionTypes(quiz);
            const writtenCount = countWrittenQuestions(quiz);

            return (
              <div
                key={quiz.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-2xs hover:border-teal-500/40 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                          {quiz.title}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-xs font-semibold">
                          {quiz.templateCode}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {(quiz.subject || prefs.defaultSubject || '—') +
                          (quiz.curriculum || prefs.defaultCurriculum
                            ? ` • ${quiz.curriculum || prefs.defaultCurriculum}`
                            : '')}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditQuiz(quiz)}
                        title={strings.editQuizTemplate}
                        className="p-2 rounded-lg text-slate-500 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditLayout(quiz.id)}
                        title={strings.editTemplateLayout}
                        className="p-2 rounded-lg text-slate-500 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShareQuiz(quiz)}
                        title={strings.shareExamTitle}
                        className="p-2 rounded-lg text-slate-500 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteQuiz(quiz)}
                        title={strings.delete}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="px-2 py-0.5 rounded-md bg-teal-500/12 text-teal-700 dark:text-teal-300 font-semibold font-mono">
                      {strings.localizedNumber(quiz.questionCount)} {strings.questionsShort}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                      {strings.localizedNumber(gradedCount)} {strings.gradedUnit}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {scoringLabel(quiz.scoringMode)}
                    </span>
                    {hasMulti && (
                      <span className="px-2 py-0.5 rounded-md bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 font-medium">
                        {strings.multiAnswerBadge}
                      </span>
                    )}
                    {isMixed && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/12 text-amber-700 dark:text-amber-300 font-medium">
                        {strings.mixedTypesBadge}
                      </span>
                    )}
                    {writtenCount > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-medium">
                        {strings.localizedNumber(writtenCount)} {strings.writtenQuestionsBadge}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      selectQuiz(quiz.id);
                      setActiveTab('scan');
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{strings.scanSheets}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOmrPreviewQuiz(quiz)}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
                  >
                    <QrCode className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    <span>{strings.pngPdf}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setA4PreviewQuiz(quiz)}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    <span>{strings.a4ExamPdf}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExcelQuiz(quiz)}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{strings.excelAiBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShuffleQuiz(quiz)}
                    className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>{strings.shuffleVersionsBtn}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* OMR Sheet Preview & Export Modal */}
      {omrPreviewQuiz && (
        <OmrSheetExportModal
          quiz={omrPreviewQuiz}
          onClose={() => setOmrPreviewQuiz(null)}
          onUpdateQuiz={async (updated) => {
            await saveQuiz(updated, false);
            setOmrPreviewQuiz(updated);
          }}
        />
      )}

      {/* A4 Exam Document Modal */}
      {a4PreviewQuiz && (
        <A4ExamDocumentModal
          quiz={a4PreviewQuiz}
          onClose={() => setA4PreviewQuiz(null)}
        />
      )}

      {/* Excel / AI Modal */}
      {excelQuiz && (
        <ExcelAiWorkflowModal
          quiz={excelQuiz}
          onClose={() => setExcelQuiz(null)}
          onUpdatedQuiz={async (updated) => {
            await saveQuiz(updated, false);
            setExcelQuiz(null);
          }}
        />
      )}

      {/* Shuffle Versions Modal */}
      {shuffleQuiz && (
        <ShuffleVersionsModal
          quiz={shuffleQuiz}
          onClose={() => setShuffleQuiz(null)}
          onGenerate={async (versions, exportPdf) => {
            await saveManyQuizzes(versions, shuffleQuiz);
            if (exportPdf) {
              const pdfBlob = renderMultiVersionExamPdfBlob({
                quizzes: versions,
                fallbackSchoolName: prefs.defaultSchoolName,
                fallbackSubject: prefs.defaultSubject,
                fallbackCurriculum: prefs.defaultCurriculum,
                fallbackExamTime: prefs.defaultExamTime,
                includeOmrSheetPage: true,
                includeAnswerKeyPage: true,
                arabicNumeralStyle: prefs.arabicNumeralStyle,
              });
              triggerFileDownload(
                pdfBlob,
                `${sheetFileSlug(shuffleQuiz)}_versions_A-${String.fromCharCode(
                  64 + versions.length
                )}.pdf`,
                'application/pdf'
              );
            }
            setStatusMessage(
              prefs.isArabic
                ? `تم إنشاء ${versions.length} نماذج مخلوطة`
                : `Generated ${versions.length} shuffled exam versions`
            );
            setShuffleQuiz(null);
          }}
        />
      )}

      <ShareExamModal
        quiz={shareQuiz}
        onClose={() => setShareQuiz(null)}
        onOpenQrViewer={(versions) => setQrViewerVersions(versions)}
      />

      <QrCodeViewerModal
        versions={qrViewerVersions}
        onClose={() => setQrViewerVersions(null)}
      />

      <ImportExamModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteQuiz)}
        title={strings.deleteQuizTitle}
        body={
          confirmDeleteQuiz
            ? `${confirmDeleteQuiz.title} (${confirmDeleteQuiz.templateCode})`
            : ''
        }
        confirmLabel={strings.delete}
        cancelLabel={strings.cancel}
        destructive
        onCancel={() => setConfirmDeleteQuiz(null)}
        onConfirm={async () => {
          if (confirmDeleteQuiz) {
            await deleteQuiz(confirmDeleteQuiz.id);
            await recordHistory({
              quizId: confirmDeleteQuiz.id,
              quizTitle: confirmDeleteQuiz.title,
              templateCode: confirmDeleteQuiz.templateCode,
              schoolName: confirmDeleteQuiz.schoolName,
              subject: confirmDeleteQuiz.subject,
              className: '',
              eventType: ExamHistoryEventType.UPDATED,
              sheetsProcessed: 0,
              meanPercentage: null,
              passRate: null,
              details: 'Deleted exam',
            });
            setConfirmDeleteQuiz(null);
          }
        }}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// OMR Sheet Export & Inline Field Customizer Modal
// ---------------------------------------------------------------------------
const OmrSheetExportModal: React.FC<{
  quiz: QuizTemplate;
  onClose: () => void;
  onUpdateQuiz: (quiz: QuizTemplate) => Promise<void>;
}> = ({ quiz, onClose, onUpdateQuiz }) => {
  const { strings, prefs, recordHistory, setStatusMessage } = useOptiGrade();
  const [draft, setDraft] = useState<QuizTemplate>(quiz);

  useEffect(() => {
    setDraft(quiz);
  }, [quiz]);

  const cfg = draft.omrFieldConfig ?? defaultOmrFieldConfig();
  const toggle = (key: keyof typeof cfg, val: boolean) => {
    setDraft((prev) => ({
      ...prev,
      omrFieldConfig: { ...cfg, [key]: val },
    }));
  };

  const handleSavePng = async () => {
    await onUpdateQuiz(draft);
    const canvas = renderSheetPngCanvas(draft, {
      widthPx: 1120,
      fallbackSchoolName: prefs.defaultSchoolName,
      fallbackSubject: prefs.defaultSubject,
      fallbackExamTime: prefs.defaultExamTime,
      arabicNumeralStyle: prefs.arabicNumeralStyle,
    });
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      triggerFileDownload(blob, `${sheetFileSlug(draft)}_omr.png`, 'image/png');
      await recordHistory({
        quizId: draft.id,
        quizTitle: draft.title,
        templateCode: draft.templateCode,
        schoolName: draft.schoolName || prefs.defaultSchoolName,
        subject: draft.subject || prefs.defaultSubject,
        className: '',
        eventType: ExamHistoryEventType.EXPORT_OMR,
        sheetsProcessed: 1,
        meanPercentage: null,
        passRate: null,
        details: 'PNG Sheet Export',
      });
      setStatusMessage(prefs.isArabic ? 'تم تحميل ورقة OMR كصورة PNG' : 'Downloaded OMR sheet PNG');
    }, 'image/png');
  };

  const handleCopyPng = async () => {
    const canvas = renderSheetPngCanvas(draft, {
      widthPx: 1120,
      fallbackSchoolName: prefs.defaultSchoolName,
      fallbackSubject: prefs.defaultSubject,
      fallbackExamTime: prefs.defaultExamTime,
      arabicNumeralStyle: prefs.arabicNumeralStyle,
    });
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setStatusMessage(prefs.isArabic ? 'تم نسخ صورة OMR إلى الحافظة' : 'Copied OMR PNG to clipboard');
      } catch {
        triggerFileDownload(blob, `${sheetFileSlug(draft)}_omr.png`, 'image/png');
      }
    }, 'image/png');
  };

  const handleSavePdf = async () => {
    await onUpdateQuiz(draft);
    const blob = renderTiledOmrPdfBlob(draft, {
      fallbackSchoolName: prefs.defaultSchoolName,
      fallbackSubject: prefs.defaultSubject,
      fallbackExamTime: prefs.defaultExamTime,
      arabicNumeralStyle: prefs.arabicNumeralStyle,
    });
    triggerFileDownload(blob, `${sheetFileSlug(draft)}_omr_strips.pdf`, 'application/pdf');
    await recordHistory({
      quizId: draft.id,
      quizTitle: draft.title,
      templateCode: draft.templateCode,
      schoolName: draft.schoolName || prefs.defaultSchoolName,
      subject: draft.subject || prefs.defaultSubject,
      className: '',
      eventType: ExamHistoryEventType.EXPORT_OMR,
      sheetsProcessed: 1,
      meanPercentage: null,
      passRate: null,
      details: 'Tiled OMR Strips PDF',
    });
    setStatusMessage(prefs.isArabic ? 'تم تحميل ملف PDF المجمع' : 'Downloaded tiled OMR PDF');
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      title={strings.sheetTemplateTitle}
      subtitle={strings.exportHelperText}
      maxWidth="max-w-3xl"
      footer={
        <>
          <button
            type="button"
            onClick={handleCopyPng}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{strings.sharePng}</span>
          </button>
          <button
            type="button"
            onClick={handleSavePng}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{strings.savePng}</span>
          </button>
          <button
            type="button"
            onClick={handleSavePdf}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{strings.savePdf}</span>
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        <OmrCanvasPreview quiz={draft} maxHeightClass="max-h-[420px]" />

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {strings.omrCustomizeFieldsTitle}
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({ ...p, omrFieldConfig: defaultOmrFieldConfig() }))
                }
                className="px-2 py-1 rounded-md text-[11px] font-semibold bg-teal-500/12 text-teal-700 dark:text-teal-300"
              >
                {strings.omrPresetShowAll}
              </button>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    omrFieldConfig: minimalOmrFieldConfig(p.omrFieldConfig),
                  }))
                }
                className="px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                {strings.omrPresetMinimal}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {(
              [
                ['showSchoolName', strings.omrFieldSchoolName],
                ['showTitle', strings.omrFieldExamTitle],
                ['showCode', strings.omrFieldTemplateCode],
                ['showSubject', strings.omrFieldSubject],
                ['showExamTime', strings.omrFieldExamTime],
                ['showQuestionSummary', strings.omrFieldQuestionSummary],
                ['showStudentName', strings.omrFieldStudentName],
                ['showStudentId', strings.omrFieldStudentId],
                ['showScoreBox', strings.omrFieldScoreBox],
                ['showColumnHeaders', strings.omrFieldColHeaders],
                ['showQuestionNumbers', strings.omrFieldQuestionNums],
                ['showBubbleLetters', strings.omrFieldBubbleLetters],
              ] as const
            ).map(([fieldKey, label]) => (
              <label
                key={fieldKey}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <input
                  type="checkbox"
                  checked={Boolean(cfg[fieldKey])}
                  onChange={(e) => toggle(fieldKey, e.target.checked)}
                  className="accent-teal-600 rounded"
                />
                <span className="truncate text-slate-700 dark:text-slate-300">{label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

// ---------------------------------------------------------------------------
// A4 Exam Document Preview & Export (PDF + Word DOCX)
// ---------------------------------------------------------------------------
const A4ExamDocumentModal: React.FC<{
  quiz: QuizTemplate;
  onClose: () => void;
}> = ({ quiz, onClose }) => {
  const { strings, prefs, recordHistory, setStatusMessage } = useOptiGrade();
  const [includeOmr, setIncludeOmr] = useState(true);
  const [includeKey, setIncludeKey] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const pages = useMemo(
    () =>
      renderExamDocumentPages({
        quiz,
        fallbackSchoolName: prefs.defaultSchoolName,
        fallbackSubject: prefs.defaultSubject,
        fallbackCurriculum: prefs.defaultCurriculum,
        fallbackExamTime: prefs.defaultExamTime,
        includeOmrSheetPage: includeOmr,
        includeAnswerKeyPage: includeKey,
        pageWidth: 960,
        arabicNumeralStyle: prefs.arabicNumeralStyle,
      }),
    [
      quiz,
      prefs.defaultSchoolName,
      prefs.defaultSubject,
      prefs.defaultCurriculum,
      prefs.defaultExamTime,
      prefs.arabicNumeralStyle,
      includeOmr,
      includeKey,
    ]
  );

  useEffect(() => {
    setPageIdx((i) => Math.min(i, Math.max(0, pages.length - 1)));
  }, [pages.length]);

  useEffect(() => {
    const src = pages[pageIdx];
    const dst = canvasRef.current;
    if (!src || !dst) return;
    dst.width = src.width;
    dst.height = src.height;
    dst.getContext('2d')?.drawImage(src, 0, 0);
  }, [pages, pageIdx]);

  const handleDownloadPdf = async () => {
    const blob = renderMultiVersionExamPdfBlob({
      quizzes: [quiz],
      fallbackSchoolName: prefs.defaultSchoolName,
      fallbackSubject: prefs.defaultSubject,
      fallbackCurriculum: prefs.defaultCurriculum,
      fallbackExamTime: prefs.defaultExamTime,
      includeOmrSheetPage: includeOmr,
      includeAnswerKeyPage: includeKey,
      arabicNumeralStyle: prefs.arabicNumeralStyle,
    });
    triggerFileDownload(blob, `${sheetFileSlug(quiz)}_exam_a4.pdf`, 'application/pdf');
    await recordHistory({
      quizId: quiz.id,
      quizTitle: quiz.title,
      templateCode: quiz.templateCode,
      schoolName: quiz.schoolName || prefs.defaultSchoolName,
      subject: quiz.subject || prefs.defaultSubject,
      className: '',
      eventType: ExamHistoryEventType.EXPORT_PDF,
      sheetsProcessed: pages.length,
      meanPercentage: null,
      passRate: null,
      details: `${pages.length} A4 page(s)`,
    });
    setStatusMessage(prefs.isArabic ? 'تم تحميل مستند الاختبار PDF' : 'Downloaded A4 Exam PDF');
  };

  const handleDownloadDocx = async () => {
    const blob = await renderExamDocxBlob({
      quiz,
      fallbackSchoolName: prefs.defaultSchoolName,
      fallbackSubject: prefs.defaultSubject,
      fallbackCurriculum: prefs.defaultCurriculum,
      fallbackExamTime: prefs.defaultExamTime,
      includeOmrSheetImage: includeOmr,
      includeAnswerKeyPage: includeKey,
      arabicNumeralStyle: prefs.arabicNumeralStyle,
    });
    triggerFileDownload(
      blob,
      `${sheetFileSlug(quiz)}_exam.docx`,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    await recordHistory({
      quizId: quiz.id,
      quizTitle: quiz.title,
      templateCode: quiz.templateCode,
      schoolName: quiz.schoolName || prefs.defaultSchoolName,
      subject: quiz.subject || prefs.defaultSubject,
      className: '',
      eventType: ExamHistoryEventType.EXPORT_DOCX,
      sheetsProcessed: 1,
      meanPercentage: null,
      passRate: null,
      details: 'Word .docx Export',
    });
    setStatusMessage(prefs.isArabic ? 'تم تحميل ملف Word (.docx)' : 'Downloaded Word (.docx)');
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      title={strings.examDocumentTitle}
      subtitle={strings.examDocHelperText}
      maxWidth="max-w-3xl"
      footer={
        <>
          <button
            type="button"
            onClick={handleDownloadDocx}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>{strings.saveWordDocx}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{strings.saveA4Pdf}</span>
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeOmr}
                onChange={(e) => setIncludeOmr(e.target.checked)}
                className="accent-teal-600 rounded"
              />
              <span>{strings.includeOmrPage}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeKey}
                onChange={(e) => setIncludeKey(e.target.checked)}
                className="accent-teal-600 rounded"
              />
              <span>{strings.includeAnswerKeyPage}</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageIdx === 0}
              onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-300">
              {strings.pageOfFormat(pageIdx + 1, pages.length)}
            </span>
            <button
              type="button"
              disabled={pageIdx >= pages.length - 1}
              onClick={() => setPageIdx((i) => Math.min(pages.length - 1, i + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-3 flex justify-center">
          <canvas ref={canvasRef} className="max-h-[54vh] w-auto max-w-full rounded shadow-md bg-white" />
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">{strings.examDocWordNote}</p>
      </div>
    </ModalShell>
  );
};

// ---------------------------------------------------------------------------
// Excel / AI Workflow Modal
// ---------------------------------------------------------------------------
export const ExcelAiWorkflowModal: React.FC<{
  quiz: QuizTemplate;
  onClose: () => void;
  onUpdatedQuiz: (updated: QuizTemplate) => Promise<void>;
}> = ({ quiz, onClose, onUpdatedQuiz }) => {
  const { strings, prefs, customTypes, setStatusMessage } = useOptiGrade();
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const effectiveSubject = quiz.subject || prefs.defaultSubject;
  const effectiveCurriculum = quiz.curriculum || prefs.defaultCurriculum;

  const handleCopyPrompt = async () => {
    const prompt = buildAiPromptTemplate({
      quiz,
      isArabic: prefs.isArabic,
      fallbackSubject: effectiveSubject,
      fallbackCurriculum: effectiveCurriculum,
      fallbackSchoolName: prefs.defaultSchoolName,
      fallbackExamTime: prefs.defaultExamTime,
    });
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(true);
      setStatusMessage(prefs.isArabic ? 'تم نسخ أمر AI والجدول' : 'AI prompt + table copied');
      setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleImportFile = async (file: File) => {
    setErrorMsg(null);
    try {
      const buf = await file.arrayBuffer();
      const parsed = parseExamSpreadsheetBuffer(buf, quiz, customTypes);
      if (parsed.importedCount === 0) {
        setErrorMsg(
          prefs.isArabic ? 'لم يتم العثور على صفوف صالحة في الملف' : 'No valid rows found in file'
        );
        return;
      }
      await onUpdatedQuiz(parsed.updatedQuiz);
      setStatusMessage(strings.importedSummaryFormat(parsed.importedCount, parsed.writtenPromptCount));
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to parse spreadsheet');
    }
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      title={strings.excelAiDialogTitle}
      subtitle={strings.excelAiDialogSubtitle}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) handleImportFile(f);
          }}
        />

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
          <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
            {strings.exportExcelTemplateTitle}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{strings.excelColumnsSummary}</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const blob = renderExamTemplateXlsxBlob(quiz);
                triggerFileDownload(
                  blob,
                  `${sheetFileSlug(quiz)}_template.xlsx`,
                  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                );
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{strings.saveXlsxBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const csv = renderExamTemplateCsvString(quiz);
                triggerFileDownload(csv, `${sheetFileSlug(quiz)}_template.csv`, 'text/csv;charset=utf-8');
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{strings.saveCsvTemplateBtn}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyPrompt}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-teal-600/40 bg-teal-500/10 text-teal-700 dark:text-teal-300 text-xs font-semibold"
            >
              {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{strings.copyAiPromptBtn}</span>
            </button>
          </div>
          {(effectiveSubject || effectiveCurriculum) && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {strings.aiContextHint}{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {[effectiveSubject, effectiveCurriculum].filter(Boolean).join(' • ')}
              </span>
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
          <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
            {strings.importExcelCsvTitle}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{strings.importExcelCsvSubtitle}</p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
          >
            <Upload className="w-4 h-4" />
            <span>{strings.importExcelCsvBtn}</span>
          </button>
          {errorMsg && <div className="text-xs text-rose-600 font-medium">{errorMsg}</div>}
        </div>
      </div>
    </ModalShell>
  );
};

// ---------------------------------------------------------------------------
// Shuffle Exam Versions Modal
// ---------------------------------------------------------------------------
const ShuffleVersionsModal: React.FC<{
  quiz: QuizTemplate;
  onClose: () => void;
  onGenerate: (versions: QuizTemplate[], exportPdf: boolean) => Promise<void>;
}> = ({ quiz, onClose, onGenerate }) => {
  const { strings, prefs } = useOptiGrade();
  const [versionCount, setVersionCount] = useState(3);
  const [keepOriginalA, setKeepOriginalA] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [busy, setBusy] = useState(false);

  const run = async (exportPdf: boolean) => {
    setBusy(true);
    try {
      const versions = generateExamVersions({
        baseQuiz: quiz,
        versionCount,
        keepVersionAOriginal: keepOriginalA,
        shuffleOptions,
        isArabic: prefs.isArabic,
      });
      await onGenerate(versions, exportPdf);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      title={strings.shuffleVersionsTitle}
      subtitle={strings.shuffleVersionsSubtitle}
      maxWidth="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            {strings.cancel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(false)}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            {strings.saveVersionsBtn}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(true)}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {strings.saveAndExportMultiPdfBtn}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-2">
            {strings.versionCountLabel}
          </label>
          <div className="flex gap-2">
            {[2, 3, 4, 5, 6].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setVersionCount(n)}
                className={`px-3.5 py-2 rounded-xl font-mono text-sm font-bold border transition-colors ${
                  versionCount === n
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {strings.localizedNumber(n)}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={keepOriginalA}
            onChange={(e) => setKeepOriginalA(e.target.checked)}
            className="accent-teal-600 mt-1"
          />
          <span>{strings.keepVersionAOriginalLabel}</span>
        </label>

        <label className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={shuffleOptions}
            onChange={(e) => setShuffleOptions(e.target.checked)}
            className="accent-teal-600 mt-1"
          />
          <span>{strings.shuffleOptionsLabel}</span>
        </label>

        <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl">
          {strings.shuffleOptionsHint}
        </p>
      </div>
    </ModalShell>
  );
};
