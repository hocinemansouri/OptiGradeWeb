import React, { useRef, useState } from 'react';
import {
  Check,
  DatabaseBackup,
  Download,
  Globe,
  Laptop,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { triggerFileDownload } from '../core/exporters';
import { useOptiGrade } from '../data/OptiGradeContext';
import { defaultExamTimePresetsFor } from '../data/repository';
import {
  AppThemeMode,
  ArabicNumeralStyle,
  CustomQuestionType,
  ScoringMode,
  newId,
  sanitizeCustomOptions,
} from '../types/models';
import { ConfirmDialog, ModalShell } from '../components/Common';
import { OfflinePwaSettingsCard } from '../components/PWAComponents';

export const SettingsScreen: React.FC = () => {
  const {
    prefs,
    strings,
    customTypes,
    setLanguage,
    setArabicNumeralStyle,
    setThemeMode,
    updatePreferences,
    saveCustomType,
    deleteCustomType,
    setDefaultExamLayout,
    deleteReusableLayoutTemplate,
    exportBackupJson,
    importBackupJson,
    setActiveTab,
    setStatusMessage,
  } = useOptiGrade();

  const [newTimePreset, setNewTimePreset] = useState('');
  const [editingCustomType, setEditingCustomType] = useState<{
    id: string;
    name: string;
    labelsCsv: string;
    allowMultiple: boolean;
  } | null>(null);
  const [confirmDeleteType, setConfirmDeleteType] = useState<CustomQuestionType | null>(null);
  const [pendingRestoreJson, setPendingRestoreJson] = useState<string | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const handleBackupDownload = () => {
    const json = exportBackupJson();
    const dateSlug = new Date().toISOString().slice(0, 10);
    triggerFileDownload(json, `optigrade_backup_${dateSlug}.json`, 'application/json');
    setStatusMessage(
      prefs.isArabic ? 'تم تحميل ملف النسخة الاحتياطية' : 'Downloaded workspace backup (.json)'
    );
  };

  const handleSelectRestoreFile = async (file: File) => {
    try {
      const txt = await file.text();
      setPendingRestoreJson(txt);
    } catch {
      setStatusMessage(prefs.isArabic ? 'فشل قراءة الملف' : 'Failed to read backup file');
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <input
        ref={restoreInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handleSelectRestoreFile(f);
        }}
      />

      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
          {strings.settingsHeading}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          {strings.settingsSubtitle}
        </p>
      </div>

      {/* Language & Theme */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Globe className="w-4 h-4 text-teal-600" />
            <span>{strings.languageSectionTitle}</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setLanguage(false)}
              className={`py-2 px-3 rounded-xl text-xs font-semibold border ${
                !prefs.isArabic
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage(true)}
              className={`py-2 px-3 rounded-xl text-xs font-semibold border ${
                prefs.isArabic
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              العربية (RTL)
            </button>
          </div>

          {prefs.isArabic && (
            <div className="pt-1">
              <div className="text-xs font-semibold text-slate-500 mb-1.5">
                {strings.arabicNumeralsLabel}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setArabicNumeralStyle(ArabicNumeralStyle.WESTERN)}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold border ${
                    prefs.arabicNumeralStyle === ArabicNumeralStyle.WESTERN
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {strings.numeralWesternLabel}
                </button>
                <button
                  type="button"
                  onClick={() => setArabicNumeralStyle(ArabicNumeralStyle.EASTERN)}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold border ${
                    prefs.arabicNumeralStyle === ArabicNumeralStyle.EASTERN
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {strings.numeralEasternLabel}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Sun className="w-4 h-4 text-teal-600" />
            <span>{strings.appearanceSectionTitle}</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                [AppThemeMode.LIGHT, strings.themeLight, Sun],
                [AppThemeMode.DARK, strings.themeDark, Moon],
                [AppThemeMode.SYSTEM, strings.themeSystem, Laptop],
              ] as const
            ).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setThemeMode(mode)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl text-xs font-semibold border ${
                  prefs.themeMode === mode
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Companion Computer Studio Portal Quick Link */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/12 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Laptop className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {strings.hostHeading}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {prefs.hostIsRunning ? strings.hostLive : strings.hostOff}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('host')}
          className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
        >
          {strings.openHostConsoleBtn}
        </button>
      </div>

      {/* Offline PWA & IndexedDB Status */}
      <OfflinePwaSettingsCard isArabic={prefs.isArabic} />

      {/* Local Backup & Restore (.json) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <DatabaseBackup className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {strings.backupSectionTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {strings.backupSectionSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleBackupDownload}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
          >
            <Download className="w-4 h-4" />
            <span>{strings.backupExportJsonBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Upload className="w-4 h-4" />
            <span>{strings.backupImportJsonBtn}</span>
          </button>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{strings.backupFileHint}</p>
      </div>

      {/* Exam Header Defaults */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {strings.examDefaultsTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {strings.examDefaultsSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {strings.schoolNameLabel}
            </label>
            <input
              type="text"
              value={prefs.defaultSchoolName}
              onChange={(e) => updatePreferences({ defaultSchoolName: e.target.value })}
              placeholder={strings.schoolNamePlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {strings.defaultSubjectLabel}
            </label>
            <input
              type="text"
              value={prefs.defaultSubject}
              onChange={(e) => updatePreferences({ defaultSubject: e.target.value })}
              placeholder={strings.defaultSubjectPlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Curriculum */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
            {strings.curriculumLabel}
          </label>
          <input
            type="text"
            value={prefs.defaultCurriculum}
            onChange={(e) => updatePreferences({ defaultCurriculum: e.target.value })}
            placeholder={strings.curriculumPlaceholder}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-1.5">
            {strings.curriculumDefaultPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => updatePreferences({ defaultCurriculum: preset })}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                  prefs.defaultCurriculum === preset
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Exam Duration + Presets */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
            {strings.examTimeLabel}
          </label>
          <input
            type="text"
            value={prefs.defaultExamTime}
            onChange={(e) => updatePreferences({ defaultExamTime: e.target.value })}
            placeholder={strings.examTimePlaceholder}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
          />
          <div className="text-[11px] text-slate-500">{strings.examTimePresetsHint}</div>
          <div className="flex flex-wrap gap-1.5">
            {prefs.examTimePresets.map((preset) => (
              <div
                key={preset}
                className={`inline-flex items-center rounded-lg border text-xs font-semibold overflow-hidden ${
                  prefs.defaultExamTime === preset
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => updatePreferences({ defaultExamTime: preset })}
                  className="px-2.5 py-1"
                >
                  {preset}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updatePreferences({
                      examTimePresets: prefs.examTimePresets.filter((x) => x !== preset),
                    })
                  }
                  className="px-1.5 py-1 opacity-70 hover:opacity-100"
                  title={strings.removePresetDesc}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={newTimePreset}
              onChange={(e) => setNewTimePreset(e.target.value)}
              placeholder={strings.examTimePlaceholder}
              className="flex-1 max-w-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                const v = newTimePreset.trim();
                if (!v || prefs.examTimePresets.includes(v)) return;
                updatePreferences({
                  examTimePresets: [...prefs.examTimePresets, v],
                  defaultExamTime: v,
                });
                setNewTimePreset('');
              }}
              className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold"
            >
              {strings.addPresetLabel}
            </button>
            <button
              type="button"
              onClick={() =>
                updatePreferences({ examTimePresets: defaultExamTimePresetsFor(prefs.isArabic) })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{strings.resetPresetsLabel}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Default Quiz Scoring */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {strings.defaultQuizSettingsTitle}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {strings.scoringRuleLabel}
            </label>
            <div className="flex flex-wrap gap-1.5">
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
                  onClick={() => updatePreferences({ defaultScoringMode: mode })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    prefs.defaultScoringMode === mode
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {strings.defaultPointsLabel}
            </label>
            <input
              type="number"
              min={0.25}
              max={100}
              step={0.25}
              value={prefs.defaultPointsPerQuestion}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (Number.isFinite(v)) {
                  updatePreferences({
                    defaultPointsPerQuestion: Math.min(100, Math.max(0.25, v)),
                  });
                }
              }}
              className="w-36 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>
      </div>

      {/* Saved Reusable Layout Templates */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {strings.settingsSavedLayoutsTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {strings.settingsSavedLayoutsSubtitle}
          </p>
        </div>

        {prefs.savedLayoutTemplates.length === 0 ? (
          <div className="text-xs text-slate-500">{strings.noSavedTemplatesHint}</div>
        ) : (
          <div className="space-y-2">
            {prefs.savedLayoutTemplates.map((tpl) => {
              const isDef = prefs.defaultExamLayout?.id === tpl.id;
              return (
                <div
                  key={tpl.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                      {tpl.name}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {tpl.examColumnCount} col • {tpl.omrWidthCm.toFixed(1)} cm OMR
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDefaultExamLayout(isDef ? null : tpl)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                        isDef
                          ? 'bg-teal-600 text-white'
                          : 'border border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {isDef ? strings.defaultLayoutActiveBadge : strings.setAsDefaultBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteReusableLayoutTemplate(tpl.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Custom Question Types */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {strings.customTypesSectionTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {strings.customTypesSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setEditingCustomType({
                id: '',
                name: '',
                labelsCsv: 'A, B, C, D, E',
                allowMultiple: false,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>{strings.createCustomType}</span>
          </button>
        </div>

        {customTypes.length === 0 ? (
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {strings.noCustomTypesSubtitle}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {customTypes.map((ct) => (
              <div
                key={ct.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {ct.name}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    {ct.optionLabels.map((lbl) => (
                      <span
                        key={lbl}
                        className="w-6 h-6 rounded-full border border-slate-300 dark:border-slate-700 font-mono text-[10px] font-bold flex items-center justify-center"
                      >
                        {lbl}
                      </span>
                    ))}
                    <span className="text-[11px] text-slate-500 ms-1">
                      {ct.allowMultiple ? strings.multiAnswerRule : strings.singleAnswerRule}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingCustomType({
                        id: ct.id,
                        name: ct.name,
                        labelsCsv: ct.optionLabels.join(', '),
                        allowMultiple: ct.allowMultiple,
                      })
                    }
                    className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteType(ct)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Custom Question Type Modal */}
      {editingCustomType && (
        <ModalShell
          open
          onClose={() => setEditingCustomType(null)}
          title={editingCustomType.id ? strings.editCustomType : strings.createCustomType}
          maxWidth="max-w-md"
          footer={
            <>
              <button
                type="button"
                onClick={() => setEditingCustomType(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                {strings.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!editingCustomType.name.trim()) return;
                  const parsed = sanitizeCustomOptions(
                    editingCustomType.labelsCsv.split(',').map((s) => s.trim())
                  );
                  await saveCustomType({
                    id: editingCustomType.id || newId(),
                    name: editingCustomType.name.trim(),
                    optionLabels: parsed,
                    allowMultiple: editingCustomType.allowMultiple,
                    createdAtMillis: Date.now(),
                  });
                  setEditingCustomType(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{strings.saveCustomType}</span>
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.customTypeNameLabel}
              </label>
              <input
                type="text"
                value={editingCustomType.name}
                onChange={(e) =>
                  setEditingCustomType((p) => (p ? { ...p, name: e.target.value } : p))
                }
                placeholder="e.g. 5-Choice MCQ"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.optionLabelsField}
              </label>
              <input
                type="text"
                value={editingCustomType.labelsCsv}
                onChange={(e) =>
                  setEditingCustomType((p) => (p ? { ...p, labelsCsv: e.target.value } : p))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.selectionRuleLabel}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setEditingCustomType((p) => (p ? { ...p, allowMultiple: false } : p))
                  }
                  className={`py-2 rounded-xl text-xs font-semibold border ${
                    !editingCustomType.allowMultiple
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {strings.singleAnswerRule}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEditingCustomType((p) => (p ? { ...p, allowMultiple: true } : p))
                  }
                  className={`py-2 rounded-xl text-xs font-semibold border ${
                    editingCustomType.allowMultiple
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {strings.multiAnswerRule}
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-500 mb-1.5">
                {strings.previewLabel}
              </div>
              <div className="flex gap-2">
                {sanitizeCustomOptions(
                  editingCustomType.labelsCsv.split(',').map((s) => s.trim())
                ).map((lbl) => (
                  <span
                    key={lbl}
                    className="w-8 h-8 rounded-full border-2 border-teal-600 text-teal-700 dark:text-teal-300 font-mono text-xs font-bold flex items-center justify-center"
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </ModalShell>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteType)}
        title={strings.deleteCustomTypeTitle}
        body={confirmDeleteType ? confirmDeleteType.name : ''}
        confirmLabel={strings.delete}
        cancelLabel={strings.cancel}
        destructive
        onCancel={() => setConfirmDeleteType(null)}
        onConfirm={async () => {
          if (confirmDeleteType) {
            await deleteCustomType(confirmDeleteType.id);
            setConfirmDeleteType(null);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingRestoreJson)}
        title={strings.backupConfirmRestoreTitle}
        body={strings.backupConfirmRestoreBody}
        confirmLabel={strings.confirmImportBtn}
        cancelLabel={strings.cancel}
        onCancel={() => setPendingRestoreJson(null)}
        onConfirm={async () => {
          if (pendingRestoreJson) {
            try {
              await importBackupJson(pendingRestoreJson);
            } catch (e) {
              setStatusMessage(
                e instanceof Error ? e.message : 'Invalid backup JSON file'
              );
            }
            setPendingRestoreJson(null);
          }
        }}
      />
    </div>
  );
};
