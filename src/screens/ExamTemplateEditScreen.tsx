import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookmarkPlus,
  Check,
  EyeOff,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import { ExamBounds } from '../core/config';
import {
  renderExamDocumentPages,
  renderMultiVersionExamPdfBlob,
  sheetFileSlug,
  triggerFileDownload,
} from '../core/exporters';
import { computeStripDimensionsCm } from '../core/omrGeometry';
import { useOptiGrade } from '../data/OptiGradeContext';
import {
  ExamLabelId,
  ExamLabelZone,
  ExamLayoutTemplate,
  FOOTER_ZONES,
  HEADER_ZONES,
  OmrBoxPlacement,
  QuizTemplate,
  defaultExamLabelPlacements,
  defaultOmrFieldConfig,
  hasAnySubjectBand,
  minimalOmrFieldConfig,
  newId,
  sanitizeLabelPlacements,
  studentLineCount,
} from '../types/models';
import { ModalShell, OmrCanvasPreview } from '../components/Common';

export const ExamTemplateEditScreen: React.FC = () => {
  const {
    quizzes,
    editingLayoutQuizId,
    prefs,
    strings,
    closeLayoutEditor,
    saveExamLayout,
    applyLayoutToAllExams,
    saveReusableLayoutTemplate,
    setDefaultExamLayout,
    setStatusMessage,
  } = useOptiGrade();

  const sourceQuiz = useMemo(
    () => quizzes.find((q) => q.id === editingLayoutQuizId) ?? quizzes[0] ?? null,
    [editingLayoutQuizId, quizzes]
  );

  const [draft, setDraft] = useState<QuizTemplate | null>(sourceQuiz);
  const [selectedLabel, setSelectedLabel] = useState<ExamLabelId>(ExamLabelId.SCHOOL_NAME);
  const [previewTab, setPreviewTab] = useState<'a4' | 'omr'>('a4');
  const [saveTplModalOpen, setSaveTplModalOpen] = useState(false);
  const [tplNameInput, setTplNameInput] = useState('');
  const [tplAlsoDefault, setTplAlsoDefault] = useState(true);
  const a4CanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (sourceQuiz) setDraft(sourceQuiz);
  }, [sourceQuiz]);

  const firstPageCanvas = useMemo(() => {
    if (!draft) return null;
    const pages = renderExamDocumentPages({
      quiz: draft,
      fallbackSchoolName: prefs.defaultSchoolName,
      fallbackSubject: prefs.defaultSubject,
      fallbackCurriculum: prefs.defaultCurriculum,
      fallbackExamTime: prefs.defaultExamTime,
      includeOmrSheetPage: draft.omrPlacement !== OmrBoxPlacement.OFF,
      includeAnswerKeyPage: false,
      pageWidth: 740,
      arabicNumeralStyle: prefs.arabicNumeralStyle,
    });
    return pages[0] ?? null;
  }, [
    draft,
    prefs.defaultSchoolName,
    prefs.defaultSubject,
    prefs.defaultCurriculum,
    prefs.defaultExamTime,
    prefs.arabicNumeralStyle,
  ]);

  useEffect(() => {
    if (previewTab !== 'a4' || !firstPageCanvas || !a4CanvasRef.current) return;
    const dst = a4CanvasRef.current;
    dst.width = firstPageCanvas.width;
    dst.height = firstPageCanvas.height;
    dst.getContext('2d')?.drawImage(firstPageCanvas, 0, 0);
  }, [firstPageCanvas, previewTab]);

  if (!draft) return null;

  const placements = sanitizeLabelPlacements(draft.labelPlacements);
  const cfg = draft.omrFieldConfig ?? defaultOmrFieldConfig();

  const labelTitles: Record<ExamLabelId, string> = {
    [ExamLabelId.SCHOOL_NAME]: strings.lblSchoolName,
    [ExamLabelId.EXAM_TITLE]: strings.lblExamTitle,
    [ExamLabelId.SUBJECT]: strings.lblSubject,
    [ExamLabelId.EXAM_TIME]: strings.lblExamTime,
    [ExamLabelId.TEMPLATE_CODE]: strings.lblTemplateCode,
    [ExamLabelId.STUDENT_NAME]: strings.lblStudentName,
    [ExamLabelId.STUDENT_ID]: strings.lblStudentId,
    [ExamLabelId.SCORE_BOX]: strings.lblScoreBox,
    [ExamLabelId.PAGE_NUMBER]: strings.lblPageNumber,
  };

  const labelByZone = useMemo(() => {
    const map = new Map<ExamLabelZone, ExamLabelId[]>();
    for (const id of Object.values(ExamLabelId)) {
      const z = placements[id] ?? ExamLabelZone.HIDDEN;
      const list = map.get(z) ?? [];
      list.push(id);
      map.set(z, list);
    }
    return map;
  }, [placements]);

  const moveSelectedToZone = (zone: ExamLabelZone) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            labelPlacements: {
              ...sanitizeLabelPlacements(prev.labelPlacements),
              [selectedLabel]: zone,
            },
          }
        : prev
    );
  };

  const applySavedTemplate = (tpl: ExamLayoutTemplate) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            examPageCount: tpl.examPageCount,
            examColumnCount: tpl.examColumnCount,
            omrWidthCm: tpl.omrWidthCm,
            omrPlacement: tpl.omrPlacement,
            labelPlacements: { ...tpl.labelPlacements },
            omrFieldConfig: { ...tpl.omrFieldConfig },
          }
        : prev
    );
    setStatusMessage(
      prefs.isArabic ? `تم تطبيق قالب "${tpl.name}"` : `Loaded template "${tpl.name}"`
    );
  };

  const stripDims = computeStripDimensionsCm({
    questionCount: draft.questionCount,
    columnsCount: draft.columnsCount,
    omrWidthCm: draft.omrWidthCm,
    showTitle: cfg.showTitle,
    showSubject: hasAnySubjectBand(cfg),
    showStudentInfo: studentLineCount(cfg) > 0,
    showCode: cfg.showCode,
    studentLines: studentLineCount(cfg),
    showColumnHeaders: cfg.showColumnHeaders,
  });

  const handleSave = async (exportPdfAfter: boolean) => {
    await saveExamLayout(draft.id, {
      examPageCount: draft.examPageCount,
      examColumnCount: draft.examColumnCount,
      omrWidthCm: draft.omrWidthCm,
      omrPlacement: draft.omrPlacement,
      labelPlacements: draft.labelPlacements,
      omrFieldConfig: draft.omrFieldConfig,
    });
    if (exportPdfAfter) {
      const blob = renderMultiVersionExamPdfBlob({
        quizzes: [draft],
        fallbackSchoolName: prefs.defaultSchoolName,
        fallbackSubject: prefs.defaultSubject,
        fallbackCurriculum: prefs.defaultCurriculum,
        fallbackExamTime: prefs.defaultExamTime,
        includeOmrSheetPage: draft.omrPlacement !== OmrBoxPlacement.OFF,
        includeAnswerKeyPage: false,
        arabicNumeralStyle: prefs.arabicNumeralStyle,
      });
      triggerFileDownload(blob, `${sheetFileSlug(draft)}_exam_a4.pdf`, 'application/pdf');
    }
    setStatusMessage(
      prefs.isArabic ? 'تم حفظ تخطيط القالب' : 'Template layout saved'
    );
    closeLayoutEditor();
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={closeLayoutEditor}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
              {strings.templateEditorHeading}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {draft.title} ({draft.templateCode}) — {strings.templateEditorSubtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setTplNameInput(`${draft.examColumnCount}-Col Layout`);
              setSaveTplModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <BookmarkPlus className="w-4 h-4 text-teal-600" />
            <span>{strings.saveAsReusableTemplateBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold"
          >
            <Save className="w-4 h-4" />
            <span>{strings.saveTemplateLayout}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs sm:text-sm font-semibold"
          >
            <span>{strings.saveAndPreviewA4}</span>
          </button>
        </div>
      </div>

      {/* Reusable Layout Templates Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {strings.layoutTemplatesTitle}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {strings.layoutTemplatesSubtitle}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {prefs.defaultExamLayout && (
              <>
                <button
                  type="button"
                  onClick={() => applySavedTemplate(prefs.defaultExamLayout!)}
                  className="px-3 py-1.5 rounded-lg bg-teal-500/12 text-teal-700 dark:text-teal-300 text-xs font-semibold"
                >
                  {strings.loadDefaultLayoutBtn}: {prefs.defaultExamLayout.name}
                </button>
                <button
                  type="button"
                  onClick={() => setDefaultExamLayout(null)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
                >
                  {strings.resetDefaultLayoutBtn}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => applyLayoutToAllExams(draft)}
              className="px-3 py-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-xs font-semibold"
            >
              {strings.applyToAllExistingBtn}
            </button>
          </div>
        </div>

        {prefs.savedLayoutTemplates.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {prefs.savedLayoutTemplates.map((tpl) => {
              const isDef = prefs.defaultExamLayout?.id === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applySavedTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-teal-500 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <span>{tpl.name}</span>
                  {isDef && (
                    <span className="px-1.5 py-0.5 rounded bg-teal-600 text-white text-[10px]">
                      {strings.defaultLayoutActiveBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Editor Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 space-y-5">
          {/* Pages, Columns & Compact OMR Box */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                  {strings.examPagesLabel}:{' '}
                  <span className="font-mono font-bold text-teal-600 dark:text-teal-400">
                    {draft.examPageCount === 0
                      ? strings.examPagesAuto
                      : `${strings.localizedNumber(draft.examPageCount)} ${strings.examPagesUnit}`}
                  </span>
                </span>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {[0, 1, 2, 3, 4, 6, 8].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setDraft((p) => (p ? { ...p, examPageCount: n } : p))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                        draft.examPageCount === n
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {n === 0 ? strings.examPagesAuto : strings.localizedNumber(n)}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={0}
                  max={ExamBounds.MaxPages}
                  value={draft.examPageCount}
                  onChange={(e) =>
                    setDraft((p) => (p ? { ...p, examPageCount: Number(e.target.value) } : p))
                  }
                  className="w-full accent-teal-600"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                  {strings.examColumnsLabel}
                </span>
                <div className="flex gap-2">
                  {[1, 2, 3].map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setDraft((p) => (p ? { ...p, examColumnCount: col } : p))}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border ${
                        draft.examColumnCount === col
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {strings.localizedNumber(col)} {strings.examColumnUnit}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Compact OMR Width & Placement */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {strings.omrSectionTitle}
                </span>
                <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md bg-teal-500/12 text-teal-700 dark:text-teal-300">
                  {strings.omrStripSizePreview(stripDims.totalWidthCm, stripDims.totalHeightCm)}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
                  <span>{strings.omrWidthLabel}</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {draft.omrWidthCm.toFixed(1)} cm
                  </span>
                </div>
                <input
                  type="range"
                  min={ExamBounds.MinOmrWidthCm}
                  max={ExamBounds.MaxOmrWidthCm}
                  step={0.1}
                  value={draft.omrWidthCm}
                  onChange={(e) =>
                    setDraft((p) => (p ? { ...p, omrWidthCm: Number(e.target.value) } : p))
                  }
                  className="w-full accent-teal-600"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  {strings.omrPlacementLabel}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      [OmrBoxPlacement.TOP_RIGHT, strings.omrPosTopRight],
                      [OmrBoxPlacement.TOP_LEFT, strings.omrPosTopLeft],
                      [OmrBoxPlacement.BOTTOM_RIGHT, strings.omrPosBottomRight],
                      [OmrBoxPlacement.BOTTOM_LEFT, strings.omrPosBottomLeft],
                      [OmrBoxPlacement.OFF, strings.omrPosOff],
                    ] as const
                  ).map(([pos, label]) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setDraft((p) => (p ? { ...p, omrPlacement: pos } : p))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        draft.omrPlacement === pos
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Header & Footer Zone Editor */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {strings.labelPlacementTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {strings.labelPlacementHint}
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) =>
                      p ? { ...p, labelPlacements: defaultExamLabelPlacements(false) } : p
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{strings.resetLtrPreset}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) =>
                      p ? { ...p, labelPlacements: defaultExamLabelPlacements(true) } : p
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-teal-500/40 bg-teal-500/10 text-teal-700 dark:text-teal-300 text-xs font-semibold"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{strings.rtlArabicPreset}</span>
                </button>
              </div>
            </div>

            {/* Label Palette */}
            <div className="flex flex-wrap gap-1.5">
              {Object.values(ExamLabelId).map((id) => {
                const isSel = selectedLabel === id;
                const isHidden = placements[id] === ExamLabelZone.HIDDEN;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedLabel(id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      isSel
                        ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                        : isHidden
                        ? 'bg-slate-100 dark:bg-slate-800/50 text-slate-400 border-dashed border-slate-300 dark:border-slate-700'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {labelTitles[id]}
                    {isHidden ? ` (${strings.hiddenZoneTag})` : ''}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => moveSelectedToZone(ExamLabelZone.HIDDEN)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-semibold"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>
                  {strings.hideSelectedLabel}: {labelTitles[selectedLabel]}
                </span>
              </button>
            </div>

            {/* Interactive A4 Page Wireframe */}
            <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 space-y-2.5">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                {strings.headerSectionLabel} • {strings.tapZoneToPlaceHint}{' '}
                <span className="text-teal-600 dark:text-teal-400">
                  {labelTitles[selectedLabel]}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {HEADER_ZONES.map((zone) => {
                  const items = labelByZone.get(zone) ?? [];
                  return (
                    <button
                      key={zone}
                      type="button"
                      onClick={() => moveSelectedToZone(zone)}
                      className={`min-h-14 rounded-lg border p-2 flex flex-wrap items-center justify-center gap-1 transition-colors ${
                        items.includes(selectedLabel)
                          ? 'border-teal-500 bg-teal-500/12'
                          : 'border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-400'
                      }`}
                    >
                      {items.length === 0 ? (
                        <span className="text-[10px] text-slate-400">+</span>
                      ) : (
                        items.map((lblId) => (
                          <span
                            key={lblId}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              lblId === selectedLabel
                                ? 'bg-teal-600 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {labelTitles[lblId]}
                          </span>
                        ))
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="h-14 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/40 flex items-center justify-center text-xs text-slate-400">
                {strings.questionsBodyPreviewLabel} ({draft.examColumnCount}{' '}
                {strings.examColumnUnit})
              </div>

              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                {strings.footerSectionLabel}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {FOOTER_ZONES.map((zone) => {
                  const items = labelByZone.get(zone) ?? [];
                  return (
                    <button
                      key={zone}
                      type="button"
                      onClick={() => moveSelectedToZone(zone)}
                      className={`min-h-11 rounded-lg border p-1.5 flex flex-wrap items-center justify-center gap-1 transition-colors ${
                        items.includes(selectedLabel)
                          ? 'border-teal-500 bg-teal-500/12'
                          : 'border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-400'
                      }`}
                    >
                      {items.length === 0 ? (
                        <span className="text-[10px] text-slate-400">+</span>
                      ) : (
                        items.map((lblId) => (
                          <span
                            key={lblId}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              lblId === selectedLabel
                                ? 'bg-teal-600 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {labelTitles[lblId]}
                          </span>
                        ))
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* OMR Fields Quick Toggles */}
            <div className="pt-2 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {strings.omrCustomizeFieldsTitle}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) =>
                        p ? { ...p, omrFieldConfig: defaultOmrFieldConfig() } : p
                      )
                    }
                    className="px-2 py-1 rounded text-[11px] font-semibold bg-teal-500/12 text-teal-700 dark:text-teal-300"
                  >
                    {strings.omrPresetShowAll}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) =>
                        p ? { ...p, omrFieldConfig: minimalOmrFieldConfig(p.omrFieldConfig) } : p
                      )
                    }
                    className="px-2 py-1 rounded text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    {strings.omrPresetMinimal}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs">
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
                    className="flex items-center gap-2 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(cfg[fieldKey])}
                      onChange={(e) =>
                        setDraft((p) =>
                          p
                            ? { ...p, omrFieldConfig: { ...cfg, [fieldKey]: e.target.checked } }
                            : p
                        )
                      }
                      className="accent-teal-600 rounded"
                    />
                    <span className="truncate">{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live Preview Pane */}
        <div className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 xl:sticky xl:top-20">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {strings.omrLivePreviewTitle}
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950 text-xs">
              <button
                type="button"
                onClick={() => setPreviewTab('a4')}
                className={`px-2.5 py-1 rounded-md font-semibold ${
                  previewTab === 'a4'
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                A4 Page 1
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('omr')}
                className={`px-2.5 py-1 rounded-md font-semibold ${
                  previewTab === 'omr'
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                OMR Box
              </button>
            </div>
          </div>

          {previewTab === 'a4' ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-2 flex justify-center">
              <canvas
                ref={a4CanvasRef}
                className="w-full max-w-[440px] h-auto rounded shadow-sm bg-white"
              />
            </div>
          ) : (
            <OmrCanvasPreview quiz={draft} maxHeightClass="max-h-[460px]" />
          )}
        </div>
      </div>

      {/* Save Reusable Layout Template Modal */}
      <ModalShell
        open={saveTplModalOpen}
        onClose={() => setSaveTplModalOpen(false)}
        title={strings.saveLayoutTemplateDialogTitle}
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSaveTplModalOpen(false)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              {strings.cancel}
            </button>
            <button
              type="button"
              onClick={() => {
                const name = tplNameInput.trim();
                if (!name) return;
                const tpl: ExamLayoutTemplate = {
                  id: newId(),
                  name,
                  examPageCount: draft.examPageCount,
                  examColumnCount: draft.examColumnCount,
                  omrWidthCm: draft.omrWidthCm,
                  omrPlacement: draft.omrPlacement,
                  labelPlacements: { ...placements },
                  omrFieldConfig: { ...cfg },
                  updatedAtMillis: Date.now(),
                };
                saveReusableLayoutTemplate(tpl, tplAlsoDefault);
                setStatusMessage(
                  prefs.isArabic ? `تم حفظ القالب "${name}"` : `Saved layout template "${name}"`
                );
                setSaveTplModalOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{strings.saveActionBtn}</span>
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {strings.templateNameLabel}
            </label>
            <input
              type="text"
              value={tplNameInput}
              onChange={(e) => setTplNameInput(e.target.value)}
              placeholder={strings.templateNamePlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={tplAlsoDefault}
              onChange={(e) => setTplAlsoDefault(e.target.checked)}
              className="accent-teal-600 mt-0.5"
            />
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {strings.applyDefaultForUpcomingLabel}
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                {strings.applyDefaultForUpcomingHint}
              </div>
            </div>
          </label>
        </div>
      </ModalShell>
    </div>
  );
};
