import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileSpreadsheet,
  Plus,
  Save,
  Settings2,
} from 'lucide-react';
import { ExamBounds } from '../core/config';
import { renderMultiVersionExamPdfBlob, sheetFileSlug, triggerFileDownload } from '../core/exporters';
import { useOptiGrade } from '../data/OptiGradeContext';
import {
  CUSTOM_QUESTION_TYPE_PREFIX,
  CustomQuestionType,
  QuestionType,
  QuizTemplate,
  ScoringMode,
  createBlankQuiz,
  customTypeIdFromRaw,
  defaultExamLabelPlacements,
  defaultOmrFieldConfig,
  getQuizAllowMultipleFor,
  getQuizOptionLetters,
  getQuizRawTypeFor,
  getQuizTypeFor,
  getQuizValidOptionsFor,
  minimalOmrFieldConfig,
  sanitizeQuizAnswerKey,
  sanitizeQuizCustomTypeDefs,
  sanitizeQuizQuestionContents,
  sanitizeQuizQuestionTypes,
  sanitizeQuizTextAnswerKeys,
} from '../types/models';
import { OmrCanvasPreview } from '../components/Common';
import { ExcelAiWorkflowModal } from './QuizzesScreen';

const QUESTION_COUNT_PRESETS = [10, 15, 20, 25, 30, 40, 50, 60];

export const QuizEditorScreen: React.FC = () => {
  const {
    editingQuiz,
    isCreatingNewQuiz,
    customTypes,
    prefs,
    strings,
    closeQuizEditor,
    saveQuiz,
    setActiveTab,
    setStatusMessage,
  } = useOptiGrade();

  const initialQuiz: QuizTemplate = useMemo(() => {
    if (editingQuiz) return editingQuiz;
    const defLay = prefs.defaultExamLayout;
    return createBlankQuiz({
      schoolName: prefs.defaultSchoolName,
      subject: prefs.defaultSubject,
      curriculum: prefs.defaultCurriculum,
      examTime: prefs.defaultExamTime,
      scoringMode: prefs.defaultScoringMode,
      pointsPerQuestion: prefs.defaultPointsPerQuestion,
      examPageCount: defLay?.examPageCount ?? 0,
      examColumnCount: defLay?.examColumnCount ?? 2,
      omrWidthCm: defLay?.omrWidthCm ?? ExamBounds.DefaultOmrWidthCm,
      omrPlacement: defLay?.omrPlacement,
      labelPlacements: defLay?.labelPlacements
        ? { ...defLay.labelPlacements }
        : defaultExamLabelPlacements(prefs.isArabic),
      omrFieldConfig: defLay?.omrFieldConfig
        ? { ...defLay.omrFieldConfig }
        : defaultOmrFieldConfig(),
    });
  }, [editingQuiz, prefs]);

  const [draft, setDraft] = useState<QuizTemplate>(initialQuiz);
  const [stepperMode, setStepperMode] = useState(true);
  const [currentQ, setCurrentQ] = useState(1);
  const [showOmrCustomize, setShowOmrCustomize] = useState(false);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const customTypeMap = useMemo(() => {
    const map: Record<string, CustomQuestionType> = { ...draft.customTypeDefs };
    for (const ct of customTypes) {
      map[ct.id] = ct;
    }
    return map;
  }, [customTypes, draft.customTypeDefs]);

  const updateQuizField = (patch: Partial<QuizTemplate>) => {
    setDraft((prev) => {
      const next: QuizTemplate = { ...prev, ...patch };
      const qCount = Math.min(ExamBounds.MaxQuestions, Math.max(1, next.questionCount));
      next.questionCount = qCount;
      const mergedDefs = { ...next.customTypeDefs, ...customTypeMap };
      next.questionTypes = sanitizeQuizQuestionTypes(next.questionTypes, qCount, mergedDefs);
      next.customTypeDefs = sanitizeQuizCustomTypeDefs(mergedDefs, next.questionTypes);
      const validOpts = getQuizOptionLetters({ choicesPerQuestion: next.choicesPerQuestion });
      next.answerKey = sanitizeQuizAnswerKey(
        next.answerKey,
        qCount,
        validOpts,
        next.questionTypes,
        next.customTypeDefs
      );
      next.textAnswerKeys = sanitizeQuizTextAnswerKeys(
        next.textAnswerKeys,
        qCount,
        next.questionTypes
      );
      next.questionContents = sanitizeQuizQuestionContents(next.questionContents, qCount);
      return next;
    });
  };

  const setQuestionTypeFor = (qNum: number, rawType: string) => {
    const nextTypes = { ...draft.questionTypes, [String(qNum)]: rawType };
    const ctId = customTypeIdFromRaw(rawType);
    const nextDefs = { ...draft.customTypeDefs };
    if (ctId && customTypeMap[ctId]) {
      nextDefs[ctId] = customTypeMap[ctId];
    }
    updateQuizField({ questionTypes: nextTypes, customTypeDefs: nextDefs });
  };

  const applyBulkType = (rawType: string) => {
    const nextTypes: Record<string, string> = {};
    for (let q = 1; q <= draft.questionCount; q++) {
      nextTypes[String(q)] = rawType;
    }
    const ctId = customTypeIdFromRaw(rawType);
    const nextDefs = { ...draft.customTypeDefs };
    if (ctId && customTypeMap[ctId]) {
      nextDefs[ctId] = customTypeMap[ctId];
    }
    updateQuizField({ questionTypes: nextTypes, customTypeDefs: nextDefs });
  };

  const toggleBubbleAnswer = (qNum: number, letter: string) => {
    const key = String(qNum);
    const allowMulti = getQuizAllowMultipleFor(draft, qNum);
    const current = draft.answerKey[key] ?? [];
    const nextList = allowMulti
      ? current.includes(letter)
        ? current.filter((x) => x !== letter)
        : [...current, letter].sort()
      : [letter];
    setDraft((prev) => ({
      ...prev,
      answerKey: { ...prev.answerKey, [key]: nextList },
    }));
  };

  const updateQuestionPrompt = (qNum: number, prompt: string) => {
    const key = String(qNum);
    const existing = draft.questionContents[key] ?? { prompt: '', optionTexts: {} };
    setDraft((prev) => ({
      ...prev,
      questionContents: {
        ...prev.questionContents,
        [key]: { ...existing, prompt },
      },
    }));
  };

  const updateQuestionOptionText = (qNum: number, letter: string, text: string) => {
    const key = String(qNum);
    const existing = draft.questionContents[key] ?? { prompt: '', optionTexts: {} };
    setDraft((prev) => ({
      ...prev,
      questionContents: {
        ...prev.questionContents,
        [key]: {
          ...existing,
          optionTexts: { ...existing.optionTexts, [letter]: text },
        },
      },
    }));
  };

  const handleSave = async (exportA4After: boolean) => {
    if (!draft.title.trim()) {
      setStatusMessage(
        prefs.isArabic ? 'يرجى إدخال عنوان الاختبار' : 'Please enter a quiz title'
      );
      return;
    }
    setSaving(true);
    try {
      const prepared: QuizTemplate = {
        ...draft,
        title: draft.title.trim().slice(0, 80),
        templateCode: draft.templateCode.trim().toUpperCase() || 'QZ-101',
      };
      const saved = await saveQuiz(prepared, isCreatingNewQuiz);
      if (exportA4After) {
        const blob = renderMultiVersionExamPdfBlob({
          quizzes: [saved],
          fallbackSchoolName: prefs.defaultSchoolName,
          fallbackSubject: prefs.defaultSubject,
          fallbackCurriculum: prefs.defaultCurriculum,
          fallbackExamTime: prefs.defaultExamTime,
          includeOmrSheetPage: true,
          includeAnswerKeyPage: false,
          arabicNumeralStyle: prefs.arabicNumeralStyle,
        });
        triggerFileDownload(blob, `${sheetFileSlug(saved)}_exam_a4.pdf`, 'application/pdf');
      }
      setStatusMessage(
        prefs.isArabic ? 'تم حفظ الاختبار بنجاح' : 'Quiz template saved'
      );
      closeQuizEditor();
    } finally {
      setSaving(false);
    }
  };

  const rawTypeOptions = useMemo(() => {
    const builtIn = [
      { value: QuestionType.SINGLE_CHOICE, label: strings.typeSingleChoice },
      { value: QuestionType.MULTI_CHOICE_3, label: strings.typeMultiChoice3 },
      { value: QuestionType.MULTI_CHOICE, label: strings.typeMultiChoice4 },
      { value: QuestionType.YES_NO, label: strings.typeYesNo },
      { value: QuestionType.TEXT_ANSWER, label: strings.typeTextAnswer },
    ];
    const seenIds = new Set<string>();
    const customList: CustomQuestionType[] = [];
    for (const ct of customTypes) {
      seenIds.add(ct.id);
      customList.push(ct);
    }
    for (const ct of Object.values(draft.customTypeDefs)) {
      if (!seenIds.has(ct.id)) {
        seenIds.add(ct.id);
        customList.push(ct);
      }
    }
    const custom = customList.map((ct) => ({
      value: `${CUSTOM_QUESTION_TYPE_PREFIX}${ct.id}`,
      label: ct.name,
    }));
    return [...builtIn, ...custom];
  }, [customTypes, draft.customTypeDefs, strings]);

  const activeQ = Math.min(draft.questionCount, Math.max(1, currentQ));
  const activeKey = String(activeQ);
  const activeType = getQuizTypeFor(draft, activeQ);
  const activeRawType = getQuizRawTypeFor(draft, activeQ);
  const activeValidOpts = getQuizValidOptionsFor(draft, activeQ);
  const activeContent = draft.questionContents[activeKey] ?? { prompt: '', optionTexts: {} };
  const cfg = draft.omrFieldConfig ?? defaultOmrFieldConfig();

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={closeQuizEditor}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
              {isCreatingNewQuiz ? strings.newQuizTemplate : strings.editQuizTemplate}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {draft.templateCode} • {strings.localizedNumber(draft.questionCount)}{' '}
              {strings.questionsShort}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowExcelModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>{strings.excelAiBtn}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>
              {isCreatingNewQuiz ? strings.saveAndGenerateTemplate : strings.updateTemplate}
            </span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
          >
            <span>
              {isCreatingNewQuiz ? strings.saveAndGenerateExam : strings.updateAndGenerateExam}
            </span>
          </button>
        </div>
      </div>

      {/* General Settings Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {strings.quizTitleLabel}
            </label>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Midterm Exam — Biology"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {strings.lblTemplateCode}
            </label>
            <input
              type="text"
              value={draft.templateCode}
              onChange={(e) =>
                setDraft((p) => ({ ...p, templateCode: e.target.value.slice(0, 16) }))
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono uppercase text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {strings.ptsPerQuestion}
            </label>
            <input
              type="number"
              min={0.25}
              max={100}
              step={0.25}
              value={draft.pointsPerQuestion}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (Number.isFinite(v)) {
                  setDraft((p) => ({
                    ...p,
                    pointsPerQuestion: Math.min(100, Math.max(0.25, v)),
                  }));
                }
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        {/* School / Subject / Curriculum / Exam Time */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {strings.schoolNameLabel}
            </label>
            <input
              type="text"
              value={draft.schoolName}
              onChange={(e) => setDraft((p) => ({ ...p, schoolName: e.target.value }))}
              placeholder={prefs.defaultSchoolName || strings.schoolNamePlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {strings.subjectLabel}
            </label>
            <input
              type="text"
              value={draft.subject}
              onChange={(e) => setDraft((p) => ({ ...p, subject: e.target.value }))}
              placeholder={prefs.defaultSubject || strings.defaultSubjectPlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {strings.curriculumLabel}
            </label>
            <input
              type="text"
              value={draft.curriculum}
              onChange={(e) => setDraft((p) => ({ ...p, curriculum: e.target.value }))}
              placeholder={prefs.defaultCurriculum || strings.curriculumPlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {strings.examTimeLabel}
              </label>
              <button
                type="button"
                onClick={() => {
                  closeQuizEditor();
                  setActiveTab('settings');
                }}
                className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 hover:underline"
              >
                {strings.editInSettings}
              </button>
            </div>
            <input
              type="text"
              value={draft.examTime}
              onChange={(e) => setDraft((p) => ({ ...p, examTime: e.target.value }))}
              placeholder={prefs.defaultExamTime || strings.examTimePlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Question count, options per question, columns, scoring */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {strings.questionsLabel}:{' '}
                <span className="font-mono text-teal-600 dark:text-teal-400 font-bold">
                  {strings.localizedNumber(draft.questionCount)}
                </span>
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {QUESTION_COUNT_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => updateQuizField({ questionCount: n })}
                  className={`px-2.5 py-1 rounded-lg font-mono text-xs font-semibold border transition-colors ${
                    draft.questionCount === n
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {strings.localizedNumber(n)}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={1}
              max={ExamBounds.MaxQuestions}
              value={draft.questionCount}
              onChange={(e) => updateQuizField({ questionCount: Number(e.target.value) })}
              className="w-full accent-teal-600"
            />
          </div>

          <div className="space-y-3">
            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                {strings.choicesLabel}
              </span>
              <div className="flex gap-2">
                {[3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => updateQuizField({ choicesPerQuestion: n })}
                    className={`flex-1 py-1.5 rounded-lg font-mono text-xs font-bold border transition-colors ${
                      draft.choicesPerQuestion === n
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {strings.localizedNumber(n)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                {strings.columnsLabel}
              </span>
              <div className="flex gap-2">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => updateQuizField({ columnsCount: n })}
                    className={`flex-1 py-1.5 rounded-lg font-mono text-xs font-bold border transition-colors ${
                      draft.columnsCount === n
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {strings.localizedNumber(n)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              {strings.scoringRuleLabel}
            </span>
            <div className="flex flex-col gap-1.5">
              {(
                [
                  [ScoringMode.PARTIAL_CREDIT, strings.scorePartialCredit],
                  [ScoringMode.ALL_OR_NOTHING, strings.scoreExactMatch],
                  [ScoringMode.PENALTY_WRONG, strings.scoreNegativePenalty],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updateQuizField({ scoringMode: mode })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-start border transition-colors ${
                    draft.scoringMode === mode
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

      {/* Collapsible OMR Field Customizer */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowOmrCustomize((v) => !v)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-start hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <Settings2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {strings.omrCustomizeFieldsTitle}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {strings.omrCustomizeFieldsSubtitle}
              </div>
            </div>
          </div>
          {showOmrCustomize ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showOmrCustomize && (
          <div className="p-5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <div className="space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({ ...p, omrFieldConfig: defaultOmrFieldConfig() }))
                  }
                  className="px-3 py-1.5 rounded-lg bg-teal-500/12 text-teal-700 dark:text-teal-300 text-xs font-semibold"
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
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold"
                >
                  {strings.omrPresetMinimal}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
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
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(cfg[fieldKey])}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          omrFieldConfig: { ...cfg, [fieldKey]: e.target.checked },
                        }))
                      }
                      className="accent-teal-600 rounded"
                    />
                    <span className="truncate text-slate-700 dark:text-slate-300">{label}</span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <input
                  type="text"
                  value={cfg.customTitleLabel}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      omrFieldConfig: { ...cfg, customTitleLabel: e.target.value },
                    }))
                  }
                  placeholder={strings.omrCustomTitlePlaceholder}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={cfg.customNameLabel}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      omrFieldConfig: { ...cfg, customNameLabel: e.target.value },
                    }))
                  }
                  placeholder={strings.omrCustomNameLabel}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={cfg.customIdLabel}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      omrFieldConfig: { ...cfg, customIdLabel: e.target.value },
                    }))
                  }
                  placeholder={strings.omrCustomIdLabel}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={cfg.customScoreLabel}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      omrFieldConfig: { ...cfg, customScoreLabel: e.target.value },
                    }))
                  }
                  placeholder={strings.omrCustomScoreLabel}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <OmrCanvasPreview quiz={draft} maxHeightClass="max-h-[340px]" />
          </div>
        )}
      </div>

      {/* Bulk Question Type Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            {strings.defaultTypeForAll}:
          </span>
          {rawTypeOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => applyBulkType(opt.value)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-teal-500 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            closeQuizEditor();
            setActiveTab('settings');
          }}
          className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
        >
          {strings.customTypesInSettings}
        </button>
      </div>

      {/* Questions & Answer Key Section */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {strings.answerKeyHeading}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{strings.answerKeyHint}</p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setStepperMode(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                stepperMode
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {strings.questionsModeStepper}
            </button>
            <button
              type="button"
              onClick={() => setStepperMode(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                !stepperMode
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {strings.questionsModeQuickKey}
            </button>
          </div>
        </div>

        {stepperMode ? (
          <div className="space-y-4">
            {/* Number Strip */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {Array.from({ length: draft.questionCount }, (_, i) => i + 1).map((q) => {
                const k = String(q);
                const qType = getQuizTypeFor(draft, q);
                const hasAns =
                  qType === QuestionType.TEXT_ANSWER
                    ? Boolean((draft.textAnswerKeys[k] ?? '').trim())
                    : (draft.answerKey[k] ?? []).length > 0;
                const isSelected = q === activeQ;
                return (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setCurrentQ(q)}
                    className={`min-w-9 h-9 px-2 rounded-lg font-mono text-xs font-bold border transition-colors shrink-0 ${
                      isSelected
                        ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                        : hasAns
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {strings.localizedNumber(q)}
                  </button>
                );
              })}
              {draft.questionCount < ExamBounds.MaxQuestions && (
                <button
                  type="button"
                  onClick={() => {
                    const nextCount = draft.questionCount + 1;
                    updateQuizField({ questionCount: nextCount });
                    setCurrentQ(nextCount);
                  }}
                  className="px-3 h-9 rounded-lg border border-dashed border-teal-500 text-teal-600 dark:text-teal-400 text-xs font-semibold shrink-0 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{strings.addQuestionBtn}</span>
                </button>
              )}
            </div>

            {/* Active Question Card */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  {strings.questionOfFormat(activeQ, draft.questionCount)}
                </div>

                <select
                  value={activeRawType}
                  onChange={(e) => setQuestionTypeFor(activeQ, e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  {rawTypeOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {strings.questionPromptLabel}
                </label>
                <textarea
                  rows={2}
                  value={activeContent.prompt}
                  onChange={(e) => updateQuestionPrompt(activeQ, e.target.value)}
                  placeholder={strings.questionPromptPlaceholder}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
                />
              </div>

              {activeType === QuestionType.TEXT_ANSWER ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {strings.expectedTextKeyPlaceholder}
                  </label>
                  <input
                    type="text"
                    value={draft.textAnswerKeys[activeKey] ?? ''}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        textAnswerKeys: { ...p.textAnswerKeys, [activeKey]: e.target.value },
                      }))
                    }
                    placeholder={strings.expectedTextKeyPlaceholder}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {strings.markCorrectHint}
                  </div>
                  {activeValidOpts.map((letter) => {
                    const selected = (draft.answerKey[activeKey] ?? []).includes(letter);
                    return (
                      <div key={letter} className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggleBubbleAnswer(activeQ, letter)}
                          className={`w-9 h-9 rounded-full font-mono text-xs font-bold border-2 flex items-center justify-center shrink-0 transition-colors ${
                            selected
                              ? 'bg-teal-600 border-teal-600 text-white shadow-xs'
                              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:border-teal-500'
                          }`}
                        >
                          {letter}
                        </button>
                        <input
                          type="text"
                          value={activeContent.optionTexts[letter] ?? ''}
                          onChange={(e) => updateQuestionOptionText(activeQ, letter, e.target.value)}
                          placeholder={`${strings.optionTextPlaceholder} ${letter}`}
                          className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={activeQ <= 1}
                  onClick={() => setCurrentQ((q) => Math.max(1, q - 1))}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>{strings.prevQuestion}</span>
                </button>
                <button
                  type="button"
                  disabled={activeQ >= draft.questionCount}
                  onClick={() => setCurrentQ((q) => Math.min(draft.questionCount, q + 1))}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold disabled:opacity-40"
                >
                  <span>{strings.nextQuestion}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Quick Key Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {Array.from({ length: draft.questionCount }, (_, i) => i + 1).map((q) => {
              const k = String(q);
              const qType = getQuizTypeFor(draft, q);
              const rawType = getQuizRawTypeFor(draft, q);
              const validOpts = getQuizValidOptionsFor(draft, q);
              const ans = draft.answerKey[k] ?? [];
              return (
                <div
                  key={q}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50"
                >
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="w-7 text-center font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                      {String(q).padStart(2, '0')}
                    </span>
                    <select
                      value={rawType}
                      onChange={(e) => setQuestionTypeFor(q, e.target.value)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-semibold"
                    >
                      {rawTypeOptions.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {qType === QuestionType.TEXT_ANSWER ? (
                    <input
                      type="text"
                      value={draft.textAnswerKeys[k] ?? ''}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          textAnswerKeys: { ...p.textAnswerKeys, [k]: e.target.value },
                        }))
                      }
                      placeholder={strings.expectedTextKeyPlaceholder}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
                    />
                  ) : (
                    <div className="flex items-center gap-1 flex-wrap justify-end">
                      {validOpts.map((letter) => {
                        const sel = ans.includes(letter);
                        return (
                          <button
                            key={letter}
                            type="button"
                            onClick={() => toggleBubbleAnswer(q, letter)}
                            className={`w-7 h-7 rounded-full font-mono text-[11px] font-bold border transition-colors ${
                              sel
                                ? 'bg-teal-600 border-teal-600 text-white'
                                : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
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

      {showExcelModal && (
        <ExcelAiWorkflowModal
          quiz={draft}
          onClose={() => setShowExcelModal(false)}
          onUpdatedQuiz={async (updated) => {
            setDraft(updated);
            setShowExcelModal(false);
          }}
        />
      )}
    </div>
  );
};
