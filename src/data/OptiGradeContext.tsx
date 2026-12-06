import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { computeQuizAnalytics } from '../core/analyticsCalculator';
import { decodeBackupSnapshotJson, encodeBackupSnapshotJson } from '../core/backupCodec';
import {
  ExamImportChoice,
  SharedExamError,
  decodeExamQrPayload,
  decodeSharedExamFile,
  findAlreadyHereExams,
  isExamQrCode,
  keepExistingPaperLayout,
  resolveImportedExams,
} from '../core/examShareCodec';
import {
  renderAnnotatedSheetDataUrl,
  renderSimulatedFilledSheetCanvas,
} from '../core/exporters';
import { findDuplicateResult, isPlaceholderStudentName, isSameStudent } from '../core/gradingSafeguards';
import { buildSheetSpecFromQuiz } from '../core/omrGeometry';
import { buildScanResultFromAnswers, gradeQuiz } from '../core/omrGrader';
import { cropTextBoxSnapshots, scanCanvas } from '../core/omrScanner';
import { AppStrings, buildStrings } from '../i18n/strings';
import {
  AppThemeMode,
  ArabicNumeralStyle,
  BatchItemStatus,
  BatchScanQueueItem,
  CustomQuestionType,
  ExamHistoryEntry,
  ExamHistoryEventType,
  ExamLayoutTemplate,
  HostLogEntry,
  HostState,
  OmrScanOutput,
  PendingScanReview,
  QuestionType,
  QuizTemplate,
  RosterStudent,
  ScanResult,
  ScanStatus,
  SchoolClass,
  ScoringMode,
  defaultExamLabelPlacements,
  getQuizAllowMultipleFor,
  getQuizValidOptionsFor,
  newId,
} from '../types/models';
import {
  AllDatabaseData,
  StoredPreferences,
  dbRepo,
  defaultExamTimeFor,
  defaultExamTimePresetsFor,
  loadAllDatabaseData,
  loadPreferences,
  mapStandardExamTime,
  savePreferencePatch,
} from './repository';

export type MainTab =
  | 'quizzes'
  | 'classes'
  | 'scan'
  | 'results'
  | 'reports'
  | 'history'
  | 'settings'
  | 'host';

export interface PendingExamImport {
  exams: QuizTemplate[];
  alreadyHere: QuizTemplate[];
  fromCode: boolean;
}

const SYNC_CHANNEL_NAME = 'optigrade_sync';
const HOST_LOGS_STORAGE_KEY = 'og_host_logs';
const HOST_REQS_STORAGE_KEY = 'og_host_requests_served';

function loadHostLogsFromStorage(): { requestsServed: number; recentLogs: HostLogEntry[] } {
  let requestsServed = Number(localStorage.getItem(HOST_REQS_STORAGE_KEY) || '0');
  if (!Number.isFinite(requestsServed)) requestsServed = 0;
  let recentLogs: HostLogEntry[] = [];
  try {
    const raw = localStorage.getItem(HOST_LOGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) recentLogs = parsed.slice(0, 60);
    }
  } catch {
    recentLogs = [];
  }
  return { requestsServed, recentLogs };
}

function makeThumbnailDataUrl(canvas: HTMLCanvasElement, maxWidth = 320): string {
  const ratio = canvas.width > maxWidth ? maxWidth / canvas.width : 1;
  const w = Math.max(40, Math.round(canvas.width * ratio));
  const h = Math.max(40, Math.round(canvas.height * ratio));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')?.drawImage(canvas, 0, 0, w, h);
  return c.toDataURL('image/jpeg', 0.82);
}

function makeSheetSnapshotDataUrl(canvas: HTMLCanvasElement, maxWidth = 960): string {
  const ratio = canvas.width > maxWidth ? maxWidth / canvas.width : 1;
  const w = Math.max(60, Math.round(canvas.width * ratio));
  const h = Math.max(60, Math.round(canvas.height * ratio));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')?.drawImage(canvas, 0, 0, w, h);
  return c.toDataURL('image/jpeg', 0.86);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function resolveEffectiveDark(mode: AppThemeMode): boolean {
  if (mode === AppThemeMode.DARK) return true;
  if (mode === AppThemeMode.LIGHT) return false;
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

interface OptiGradeContextValue {
  ready: boolean;
  prefs: StoredPreferences;
  strings: AppStrings;
  isDark: boolean;

  quizzes: QuizTemplate[];
  classes: SchoolClass[];
  students: RosterStudent[];
  results: ScanResult[];
  customTypes: CustomQuestionType[];
  history: ExamHistoryEntry[];

  selectedQuizId: string | null;
  selectedQuiz: QuizTemplate | null;
  selectedClassId: string | null;
  selectedClass: SchoolClass | null;
  selectedRosterStudentId: string | null;
  selectedRosterStudent: RosterStudent | null;

  activeTab: MainTab;
  editingQuiz: QuizTemplate | null;
  isCreatingNewQuiz: boolean;
  editingLayoutQuizId: string | null;

  pendingReview: PendingScanReview | null;
  isBatchMode: boolean;
  isBatchPaused: boolean;
  batchAutoAssignRoster: boolean;
  batchQueue: BatchScanQueueItem[];
  readyBatchCount: number;
  lastBatchCapturedSeq: number | null;
  pendingExamImport: PendingExamImport | null;
  hostState: HostState;
  statusMessage: string | null;

  setActiveTab: (tab: MainTab) => void;
  setStatusMessage: (msg: string | null) => void;
  selectQuiz: (quizId: string | null) => void;
  selectClass: (classId: string | null) => void;
  selectRosterStudent: (studentId: string | null) => void;

  startCreateQuiz: () => void;
  startEditQuiz: (quiz: QuizTemplate) => void;
  closeQuizEditor: () => void;
  startEditLayout: (quizId: string) => void;
  closeLayoutEditor: () => void;

  toggleLanguage: () => void;
  setLanguage: (isArabic: boolean) => void;
  setArabicNumeralStyle: (style: ArabicNumeralStyle) => void;
  setThemeMode: (mode: AppThemeMode) => void;
  cycleThemeMode: () => void;
  updatePreferences: (patch: Partial<StoredPreferences>) => void;

  saveQuiz: (quiz: QuizTemplate, isNew: boolean) => Promise<QuizTemplate>;
  saveManyQuizzes: (items: QuizTemplate[], sourceQuiz: QuizTemplate) => Promise<void>;
  deleteQuiz: (quizId: string) => Promise<void>;
  saveExamLayout: (quizId: string, layout: Partial<QuizTemplate>) => Promise<void>;
  applyLayoutToAllExams: (source: QuizTemplate) => Promise<void>;
  saveReusableLayoutTemplate: (tpl: ExamLayoutTemplate, alsoSetDefault: boolean) => void;
  deleteReusableLayoutTemplate: (templateId: string) => void;
  setDefaultExamLayout: (tpl: ExamLayoutTemplate | null) => void;

  saveClass: (cls: SchoolClass) => Promise<SchoolClass>;
  deleteClass: (classId: string) => Promise<void>;
  saveStudent: (student: RosterStudent) => Promise<RosterStudent>;
  deleteStudent: (studentId: string, classId: string) => Promise<void>;
  importRosterEntries: (entries: RosterStudent[], fallbackClassName: string) => Promise<void>;

  updateResult: (result: ScanResult) => Promise<void>;
  deleteResult: (resultId: string, quizId: string) => Promise<void>;

  saveCustomType: (ct: CustomQuestionType) => Promise<CustomQuestionType>;
  deleteCustomType: (typeId: string) => Promise<void>;

  recordHistory: (entry: Omit<ExamHistoryEntry, 'id' | 'createdAtMillis'>) => Promise<void>;
  clearHistory: () => Promise<void>;

  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => Promise<void>;

  // Single Scan & Review
  gradeImageFile: (file: File, quiz: QuizTemplate) => Promise<void>;
  gradeCanvasCapture: (sourceCanvas: HTMLCanvasElement, scanOutput: OmrScanOutput, quiz: QuizTemplate) => void;
  runSampleScan: (quiz: QuizTemplate) => void;
  togglePendingAnswer: (qNum: number, letter: string) => void;
  updatePendingTextAnswer: (qNum: number, val: string) => void;
  updatePendingStudentInfo: (name: string, code: string) => void;
  selectPendingRosterStudent: (student: RosterStudent | null) => void;
  selectPendingClass: (classId: string | null) => void;
  commitPendingReview: () => Promise<void>;
  dismissPendingReview: () => void;

  // Batch Queue
  setBatchMode: (enabled: boolean) => void;
  toggleBatchPaused: () => void;
  setBatchAutoAssignRoster: (enabled: boolean) => void;
  enqueueLiveCaptureInBatch: (sourceCanvas: HTMLCanvasElement, scanOutput: OmrScanOutput, quiz: QuizTemplate) => void;
  enqueuePhotoFilesInBatch: (files: File[], quiz: QuizTemplate) => Promise<void>;
  inspectBatchItem: (itemId: string) => void;
  retryBatchItem: (itemId: string) => Promise<void>;
  removeBatchItem: (itemId: string) => void;
  clearFailedBatchItems: () => void;
  clearBatchQueue: () => void;
  syncBatchToAnalytics: (quiz: QuizTemplate) => Promise<number>;

  // Exam Share / Import
  importOptigradeFile: (file: File) => Promise<void>;
  importExamQrText: (rawText: string) => { ok: boolean; error?: string };
  resolvePendingExamImport: (choice: ExamImportChoice | 'CANCEL') => Promise<void>;

  // Companion Portal Host
  setHostRunning: (running: boolean) => void;
  setHostPinConfig: (enabled: boolean, pin: string) => void;
  appendHostLog: (method: string, path: string, statusCode: number, client?: string) => void;
  refreshFromStorage: () => Promise<void>;
}

const OptiGradeContext = createContext<OptiGradeContextValue | null>(null);

export const OptiGradeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [prefs, setPrefs] = useState<StoredPreferences>(() => loadPreferences());
  const [db, setDb] = useState<AllDatabaseData>({
    quizzes: [],
    classes: [],
    students: [],
    results: [],
    customTypes: [],
    history: [],
  });

  const [selectedRosterStudentId, setSelectedRosterStudentId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('quizzes');
  const [editingQuiz, setEditingQuiz] = useState<QuizTemplate | null>(null);
  const [isCreatingNewQuiz, setIsCreatingNewQuiz] = useState(false);
  const [editingLayoutQuizId, setEditingLayoutQuizId] = useState<string | null>(null);

  const [pendingReview, setPendingReview] = useState<PendingScanReview | null>(null);
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [isBatchPaused, setIsBatchPaused] = useState(false);
  const [batchAutoAssignRoster, setBatchAutoAssignRoster] = useState(true);
  const [batchQueue, setBatchQueue] = useState<BatchScanQueueItem[]>([]);
  const [lastBatchCapturedSeq, setLastBatchCapturedSeq] = useState<number | null>(null);
  const batchSeqRef = useRef(0);

  const [pendingExamImport, setPendingExamImport] = useState<PendingExamImport | null>(null);
  const [statusMessage, setStatusMessageState] = useState<string | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
  );

  const [hostActivity, setHostActivity] = useState(() => loadHostLogsFromStorage());

  const strings = useMemo(
    () => buildStrings(prefs.isArabic, prefs.arabicNumeralStyle),
    [prefs.isArabic, prefs.arabicNumeralStyle]
  );

  const isDark = useMemo(() => {
    if (prefs.themeMode === AppThemeMode.DARK) return true;
    if (prefs.themeMode === AppThemeMode.LIGHT) return false;
    return systemPrefersDark;
  }, [prefs.themeMode, systemPrefersDark]);

  const channelRef = useRef<BroadcastChannel | null>(null);

  const setStatusMessage = useCallback((msg: string | null) => {
    setStatusMessageState(msg);
    if (statusTimerRef.current) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
    if (msg) {
      statusTimerRef.current = window.setTimeout(() => {
        setStatusMessageState(null);
      }, 4200);
    }
  }, []);

  const broadcastSync = useCallback((kind: string = 'db_update') => {
    try {
      channelRef.current?.postMessage({ kind, ts: Date.now() });
    } catch {
      // ignore
    }
  }, []);

  const refreshFromStorage = useCallback(async () => {
    const [allData, freshPrefs] = await Promise.all([loadAllDatabaseData(), Promise.resolve(loadPreferences())]);
    setDb(allData);
    setPrefs(freshPrefs);
    setHostActivity(loadHostLogsFromStorage());
  }, []);

  useEffect(() => {
    let mounted = true;
    loadAllDatabaseData().then((data) => {
      if (!mounted) return;
      setDb(data);
      setReady(true);
    });

    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onMql = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mql.addEventListener('change', onMql);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channelRef.current = bc;
      bc.onmessage = () => {
        refreshFromStorage();
      };
    }

    const onStorage = () => {
      setPrefs(loadPreferences());
      setHostActivity(loadHostLogsFromStorage());
    };
    window.addEventListener('storage', onStorage);

    return () => {
      mounted = false;
      mql.removeEventListener('change', onMql);
      window.removeEventListener('storage', onStorage);
      bc?.close();
    };
  }, [refreshFromStorage]);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('dark', isDark);
    html.dir = prefs.isArabic ? 'rtl' : 'ltr';
    html.lang = prefs.isArabic ? 'ar' : 'en';
  }, [isDark, prefs.isArabic]);

  const effectiveSelectedQuizId = useMemo(() => {
    if (prefs.selectedQuizId && db.quizzes.some((q) => q.id === prefs.selectedQuizId)) {
      return prefs.selectedQuizId;
    }
    return db.quizzes[0]?.id ?? null;
  }, [prefs.selectedQuizId, db.quizzes]);

  const selectedQuiz = useMemo(
    () => db.quizzes.find((q) => q.id === effectiveSelectedQuizId) ?? null,
    [db.quizzes, effectiveSelectedQuizId]
  );

  const selectedClassId = useMemo(() => {
    if (prefs.selectedClassId && db.classes.some((c) => c.id === prefs.selectedClassId)) {
      return prefs.selectedClassId;
    }
    return null;
  }, [prefs.selectedClassId, db.classes]);

  const selectedClass = useMemo(
    () => db.classes.find((c) => c.id === selectedClassId) ?? null,
    [db.classes, selectedClassId]
  );

  const selectedRosterStudent = useMemo(
    () => db.students.find((s) => s.id === selectedRosterStudentId) ?? null,
    [db.students, selectedRosterStudentId]
  );

  const updatePreferences = useCallback(
    (patch: Partial<StoredPreferences>) => {
      savePreferencePatch(patch);
      setPrefs((prev) => ({ ...prev, ...patch }));
      broadcastSync('prefs_update');
    },
    [broadcastSync]
  );

  const setLanguage = useCallback(
    (isArabic: boolean) => {
      setPrefs((prev) => {
        const nextTime =
          mapStandardExamTime(prev.defaultExamTime, isArabic) ??
          (prev.defaultExamTime || defaultExamTimeFor(isArabic));
        const defaultOld = defaultExamTimePresetsFor(prev.isArabic);
        const isStillStandard =
          prev.examTimePresets.length === defaultOld.length &&
          prev.examTimePresets.every((x, i) => x === defaultOld[i]);
        const nextPresets = isStillStandard
          ? defaultExamTimePresetsFor(isArabic)
          : prev.examTimePresets;
        const patch: Partial<StoredPreferences> = {
          isArabic,
          defaultExamTime: nextTime,
          examTimePresets: nextPresets,
        };
        savePreferencePatch(patch);
        return { ...prev, ...patch };
      });
      broadcastSync('prefs_update');
    },
    [broadcastSync]
  );

  const toggleLanguage = useCallback(() => {
    setLanguage(!prefs.isArabic);
  }, [prefs.isArabic, setLanguage]);

  const setArabicNumeralStyle = useCallback(
    (style: ArabicNumeralStyle) => {
      updatePreferences({ arabicNumeralStyle: style });
    },
    [updatePreferences]
  );

  const setThemeMode = useCallback(
    (mode: AppThemeMode) => {
      updatePreferences({ themeMode: mode });
    },
    [updatePreferences]
  );

  const cycleThemeMode = useCallback(() => {
    const next = isDark ? AppThemeMode.LIGHT : AppThemeMode.DARK;
    updatePreferences({ themeMode: next });
  }, [isDark, updatePreferences]);

  const selectQuiz = useCallback(
    (quizId: string | null) => {
      updatePreferences({ selectedQuizId: quizId });
    },
    [updatePreferences]
  );

  const selectClass = useCallback(
    (classId: string | null) => {
      updatePreferences({ selectedClassId: classId });
      setSelectedRosterStudentId(null);
    },
    [updatePreferences]
  );

  const selectRosterStudent = useCallback((studentId: string | null) => {
    setSelectedRosterStudentId(studentId);
  }, []);

  const recordHistory = useCallback(
    async (entry: Omit<ExamHistoryEntry, 'id' | 'createdAtMillis'>) => {
      const full: ExamHistoryEntry = {
        ...entry,
        id: newId(),
        createdAtMillis: Date.now(),
      };
      await dbRepo.recordHistory(full);
      await refreshFromStorage();
      broadcastSync('history_update');
    },
    [broadcastSync, refreshFromStorage]
  );

  const clearHistory = useCallback(async () => {
    await dbRepo.clearHistory();
    await refreshFromStorage();
    broadcastSync('history_update');
  }, [broadcastSync, refreshFromStorage]);

  const saveQuiz = useCallback(
    async (quiz: QuizTemplate, isNew: boolean): Promise<QuizTemplate> => {
      const saved = await dbRepo.saveQuiz(quiz);
      await dbRepo.refreshQuizStudentCount(saved.id);
      await dbRepo.recordHistory({
        id: newId(),
        quizId: saved.id,
        quizTitle: saved.title,
        templateCode: saved.templateCode,
        schoolName: saved.schoolName || prefs.defaultSchoolName,
        subject: saved.subject || prefs.defaultSubject,
        className: '',
        eventType: isNew ? ExamHistoryEventType.CREATED : ExamHistoryEventType.UPDATED,
        sheetsProcessed: 0,
        meanPercentage: null,
        passRate: null,
        details: `${saved.questionCount} Qs • ${saved.examColumnCount} col`,
        createdAtMillis: Date.now(),
      });
      await refreshFromStorage();
      updatePreferences({ selectedQuizId: saved.id });
      broadcastSync('quiz_saved');
      return saved;
    },
    [broadcastSync, prefs.defaultSchoolName, prefs.defaultSubject, refreshFromStorage, updatePreferences]
  );

  const saveManyQuizzes = useCallback(
    async (items: QuizTemplate[], sourceQuiz: QuizTemplate) => {
      let lastId = sourceQuiz.id;
      for (const item of items) {
        const saved = await dbRepo.saveQuiz(item);
        await dbRepo.refreshQuizStudentCount(saved.id);
        lastId = saved.id;
      }
      await dbRepo.recordHistory({
        id: newId(),
        quizId: lastId,
        quizTitle: sourceQuiz.title,
        templateCode: sourceQuiz.templateCode,
        schoolName: sourceQuiz.schoolName || prefs.defaultSchoolName,
        subject: sourceQuiz.subject || prefs.defaultSubject,
        className: '',
        eventType: ExamHistoryEventType.VERSIONS_GENERATED,
        sheetsProcessed: items.length,
        meanPercentage: null,
        passRate: null,
        details: `${items.length} versions`,
        createdAtMillis: Date.now(),
      });
      await refreshFromStorage();
      broadcastSync('versions_saved');
    },
    [broadcastSync, prefs.defaultSchoolName, prefs.defaultSubject, refreshFromStorage]
  );

  const deleteQuiz = useCallback(
    async (quizId: string) => {
      await dbRepo.deleteQuiz(quizId);
      await refreshFromStorage();
      broadcastSync('quiz_deleted');
      setStatusMessage(prefs.isArabic ? 'تم حذف الاختبار' : 'Quiz deleted');
    },
    [broadcastSync, prefs.isArabic, refreshFromStorage, setStatusMessage]
  );

  const saveExamLayout = useCallback(
    async (quizId: string, layout: Partial<QuizTemplate>) => {
      const existing = db.quizzes.find((q) => q.id === quizId);
      if (!existing) return;
      const merged: QuizTemplate = {
        ...existing,
        ...layout,
        updatedAtMillis: Date.now(),
      };
      await dbRepo.saveQuiz(merged);
      await refreshFromStorage();
      broadcastSync('layout_saved');
    },
    [broadcastSync, db.quizzes, refreshFromStorage]
  );

  const applyLayoutToAllExams = useCallback(
    async (source: QuizTemplate) => {
      for (const q of db.quizzes) {
        await dbRepo.saveQuiz({
          ...q,
          examPageCount: source.examPageCount,
          examColumnCount: source.examColumnCount,
          omrWidthCm: source.omrWidthCm,
          omrPlacement: source.omrPlacement,
          labelPlacements: { ...source.labelPlacements },
          omrFieldConfig: { ...source.omrFieldConfig },
          updatedAtMillis: Date.now(),
        });
      }
      await refreshFromStorage();
      broadcastSync('layout_applied_all');
      setStatusMessage(
        prefs.isArabic
          ? 'تم تطبيق التخطيط على جميع الاختبارات'
          : 'Layout applied to all existing exams'
      );
    },
    [broadcastSync, db.quizzes, prefs.isArabic, refreshFromStorage, setStatusMessage]
  );

  const saveReusableLayoutTemplate = useCallback(
    (tpl: ExamLayoutTemplate, alsoSetDefault: boolean) => {
      const nextList = [
        tpl,
        ...prefs.savedLayoutTemplates.filter((item) => item.id !== tpl.id),
      ];
      updatePreferences({
        savedLayoutTemplates: nextList,
        ...(alsoSetDefault ? { defaultExamLayout: tpl } : {}),
      });
    },
    [prefs.savedLayoutTemplates, updatePreferences]
  );

  const deleteReusableLayoutTemplate = useCallback(
    (templateId: string) => {
      const nextList = prefs.savedLayoutTemplates.filter((item) => item.id !== templateId);
      const nextDefault =
        prefs.defaultExamLayout?.id === templateId ? null : prefs.defaultExamLayout;
      updatePreferences({
        savedLayoutTemplates: nextList,
        defaultExamLayout: nextDefault,
      });
    },
    [prefs.defaultExamLayout, prefs.savedLayoutTemplates, updatePreferences]
  );

  const setDefaultExamLayout = useCallback(
    (tpl: ExamLayoutTemplate | null) => {
      updatePreferences({ defaultExamLayout: tpl });
    },
    [updatePreferences]
  );

  const startCreateQuiz = useCallback(() => {
    setIsCreatingNewQuiz(true);
    setEditingQuiz(null);
  }, []);

  const startEditQuiz = useCallback((quiz: QuizTemplate) => {
    setIsCreatingNewQuiz(false);
    setEditingQuiz(quiz);
  }, []);

  const closeQuizEditor = useCallback(() => {
    setIsCreatingNewQuiz(false);
    setEditingQuiz(null);
  }, []);

  const startEditLayout = useCallback((quizId: string) => {
    setEditingLayoutQuizId(quizId);
  }, []);

  const closeLayoutEditor = useCallback(() => {
    setEditingLayoutQuizId(null);
  }, []);

  const saveClass = useCallback(
    async (cls: SchoolClass) => {
      const saved = await dbRepo.saveClass(cls);
      await refreshFromStorage();
      broadcastSync('class_saved');
      return saved;
    },
    [broadcastSync, refreshFromStorage]
  );

  const deleteClass = useCallback(
    async (classId: string) => {
      await dbRepo.deleteClass(classId);
      if (prefs.selectedClassId === classId) {
        updatePreferences({ selectedClassId: null });
      }
      await refreshFromStorage();
      broadcastSync('class_deleted');
    },
    [broadcastSync, prefs.selectedClassId, refreshFromStorage, updatePreferences]
  );

  const saveStudent = useCallback(
    async (student: RosterStudent) => {
      const saved = await dbRepo.saveStudent(student);
      await refreshFromStorage();
      broadcastSync('student_saved');
      return saved;
    },
    [broadcastSync, refreshFromStorage]
  );

  const deleteStudent = useCallback(
    async (studentId: string, classId: string) => {
      await dbRepo.deleteStudent(studentId, classId);
      await refreshFromStorage();
      broadcastSync('student_deleted');
    },
    [broadcastSync, refreshFromStorage]
  );

  const importRosterEntries = useCallback(
    async (entries: RosterStudent[], fallbackClassName: string) => {
      const summary = await dbRepo.importRosterEntries(entries, fallbackClassName);
      await refreshFromStorage();
      broadcastSync('roster_imported');
      setStatusMessage(
        prefs.isArabic
          ? `تم استيراد ${summary.studentsImported} طالب في ${summary.classesCreated + summary.classesMatched} قسم`
          : `Imported ${summary.studentsImported} student(s) across ${summary.classesCreated + summary.classesMatched} class(es)`
      );
    },
    [broadcastSync, prefs.isArabic, refreshFromStorage, setStatusMessage]
  );

  const updateResult = useCallback(
    async (result: ScanResult) => {
      await dbRepo.saveResult(result, true);
      await refreshFromStorage();
      broadcastSync('result_updated');
    },
    [broadcastSync, refreshFromStorage]
  );

  const deleteResult = useCallback(
    async (resultId: string, quizId: string) => {
      await dbRepo.deleteResult(resultId, quizId);
      await refreshFromStorage();
      broadcastSync('result_deleted');
    },
    [broadcastSync, refreshFromStorage]
  );

  const saveCustomType = useCallback(
    async (ct: CustomQuestionType) => {
      const saved = await dbRepo.saveCustomType(ct);
      await refreshFromStorage();
      broadcastSync('custom_type_saved');
      return saved;
    },
    [broadcastSync, refreshFromStorage]
  );

  const deleteCustomType = useCallback(
    async (typeId: string) => {
      await dbRepo.deleteCustomType(typeId);
      await refreshFromStorage();
      broadcastSync('custom_type_deleted');
    },
    [broadcastSync, refreshFromStorage]
  );

  const exportBackupJson = useCallback(() => {
    return encodeBackupSnapshotJson({
      customTypes: db.customTypes,
      quizzes: db.quizzes,
      schoolClasses: db.classes,
      rosterStudents: db.students,
      scanResults: db.results,
      examHistory: db.history,
      preferences: prefs,
    });
  }, [db, prefs]);

  const importBackupJson = useCallback(
    async (rawJson: string) => {
      const snap = decodeBackupSnapshotJson(rawJson);
      await dbRepo.restoreBundle({
        quizzes: snap.quizzes,
        classes: snap.schoolClasses,
        students: snap.rosterStudents,
        results: snap.scanResults,
        customTypes: snap.customTypes,
        history: snap.examHistory,
      });
      const sp = snap.preferences;
      if (sp) {
        const patch: Partial<StoredPreferences> = {};
        if (sp.defaultExamLayout) patch.defaultExamLayout = sp.defaultExamLayout;
        if (sp.savedLayoutTemplates && sp.savedLayoutTemplates.length > 0) {
          const merged = [...sp.savedLayoutTemplates];
          for (const old of prefs.savedLayoutTemplates) {
            if (!merged.some((x) => x.id === old.id)) merged.push(old);
          }
          patch.savedLayoutTemplates = merged;
        }
        if (sp.defaultSchoolName) patch.defaultSchoolName = sp.defaultSchoolName;
        if (sp.defaultSubject) patch.defaultSubject = sp.defaultSubject;
        if (sp.defaultCurriculum) patch.defaultCurriculum = sp.defaultCurriculum;
        if (sp.defaultExamTime) patch.defaultExamTime = sp.defaultExamTime;
        if (Object.keys(patch).length > 0) updatePreferences(patch);
      }
      await refreshFromStorage();
      broadcastSync('backup_restored');
      setStatusMessage(
        prefs.isArabic
          ? `تمت استعادة ${snap.quizzes.length} اختبار و${snap.scanResults.length} نتيجة`
          : `Restored ${snap.quizzes.length} exam(s) and ${snap.scanResults.length} result(s)`
      );
    },
    [broadcastSync, prefs.isArabic, prefs.savedLayoutTemplates, refreshFromStorage, setStatusMessage, updatePreferences]
  );

  const buildSheetSpecOpts = useCallback(
    () => ({
      fallbackSchoolName: prefs.defaultSchoolName,
      fallbackSubject: prefs.defaultSubject,
      fallbackExamTime: prefs.defaultExamTime,
      arabicNumeralStyle: prefs.arabicNumeralStyle,
    }),
    [prefs.arabicNumeralStyle, prefs.defaultExamTime, prefs.defaultSchoolName, prefs.defaultSubject]
  );

  const gradeCanvasCapture = useCallback(
    (sourceCanvas: HTMLCanvasElement, scanOutput: OmrScanOutput, quiz: QuizTemplate) => {
      const spec = buildSheetSpecFromQuiz(quiz, buildSheetSpecOpts());
      const crops = cropTextBoxSnapshots(sourceCanvas, scanOutput, spec);
      const editableAnswers: Record<number, string[]> = {};
      for (let q = 1; q <= quiz.questionCount; q++) {
        editableAnswers[q] = [...(scanOutput.detectedAnswers[q] ?? [])];
      }
      const annotated = renderAnnotatedSheetDataUrl(sourceCanvas, scanOutput, quiz, editableAnswers);
      const rawUrl = makeSheetSnapshotDataUrl(sourceCanvas);

      const student = selectedRosterStudent;
      const cls = selectedClass;
      setPendingReview({
        quiz,
        scanOutput,
        editableAnswers,
        editableTextAnswers: {},
        croppedTextBoxes: crops,
        classId: cls?.id ?? '',
        className: cls?.name ?? '',
        studentRosterId: student?.id ?? '',
        studentName: student?.fullName ?? '',
        studentCode: student?.studentCode ?? '',
        previewImageDataUrl: rawUrl,
        annotatedImageDataUrl: annotated,
        batchItemId: null,
      });
    },
    [buildSheetSpecOpts, selectedClass, selectedRosterStudent]
  );

  const gradeImageFile = useCallback(
    async (file: File, quiz: QuizTemplate) => {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const img = await loadImageElement(dataUrl);
        const spec = buildSheetSpecFromQuiz(quiz, buildSheetSpecOpts());
        const { output, sourceCanvas } = scanCanvas(img, spec, 1280);
        if (output.status !== ScanStatus.LOCKED_AND_GRADED) {
          setStatusMessage(
            prefs.isArabic
              ? 'تعذّر اكتشاف علامات الزوايا الأربع في الصورة'
              : 'Could not lock onto all 4 corner fiducial markers in image'
          );
          return;
        }
        gradeCanvasCapture(sourceCanvas, output, quiz);
      } catch {
        setStatusMessage(prefs.isArabic ? 'فشل تحليل الصورة' : 'Failed to process image file');
      }
    },
    [buildSheetSpecOpts, gradeCanvasCapture, prefs.isArabic, setStatusMessage]
  );

  const runSampleScan = useCallback(
    (quiz: QuizTemplate) => {
      const simAnswers: Record<number, string[]> = {};
      const simText: Record<number, string> = {};
      for (let q = 1; q <= quiz.questionCount; q++) {
        const k = String(q);
        const rawType = quiz.questionTypes[k] ?? QuestionType.SINGLE_CHOICE;
        if (rawType === QuestionType.TEXT_ANSWER) {
          simText[q] = (quiz.textAnswerKeys[k] ?? 'Sample').split('|')[0]?.trim() || 'Answer';
          simAnswers[q] = [];
        } else {
          const validOpts = getQuizValidOptionsFor(quiz, q);
          const key = quiz.answerKey[k] ?? [];
          if (q % 5 === 0 && validOpts.length >= 2) {
            const wrong = validOpts.find((o) => !key.includes(o)) ?? validOpts[0];
            simAnswers[q] = [wrong];
          } else {
            simAnswers[q] = key.length > 0 ? [...key] : [validOpts[0] ?? 'A'];
          }
        }
      }
      const deskCanvas = renderSimulatedFilledSheetCanvas(quiz, simAnswers, simText, 2.8, true);
      const spec = buildSheetSpecFromQuiz(quiz, buildSheetSpecOpts());
      const { output, sourceCanvas } = scanCanvas(deskCanvas, spec, 1250);
      gradeCanvasCapture(sourceCanvas, output, quiz);
    },
    [buildSheetSpecOpts, gradeCanvasCapture]
  );

  const togglePendingAnswer = useCallback((qNum: number, letter: string) => {
    setPendingReview((prev) => {
      if (!prev) return prev;
      const allowMulti = getQuizAllowMultipleFor(prev.quiz, qNum);
      const cur = prev.editableAnswers[qNum] ?? [];
      const nextList = allowMulti
        ? cur.includes(letter)
          ? cur.filter((x) => x !== letter)
          : [...cur, letter].sort()
        : cur.includes(letter) && cur.length === 1
        ? []
        : [letter];
      const nextAnswers = { ...prev.editableAnswers, [qNum]: nextList };
      return {
        ...prev,
        editableAnswers: nextAnswers,
      };
    });
  }, []);

  const updatePendingTextAnswer = useCallback((qNum: number, val: string) => {
    setPendingReview((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        editableTextAnswers: { ...prev.editableTextAnswers, [qNum]: val },
      };
    });
  }, []);

  const updatePendingStudentInfo = useCallback((name: string, code: string) => {
    setPendingReview((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        studentName: name,
        studentCode: code,
        studentRosterId: prev.studentRosterId,
      };
    });
  }, []);

  const selectPendingRosterStudent = useCallback((student: RosterStudent | null) => {
    setPendingReview((prev) => {
      if (!prev) return prev;
      if (!student) {
        return { ...prev, studentRosterId: '' };
      }
      return {
        ...prev,
        classId: student.classId,
        className: student.className,
        studentRosterId: student.id,
        studentName: student.fullName,
        studentCode: student.studentCode,
      };
    });
  }, []);

  const selectPendingClass = useCallback(
    (classId: string | null) => {
      const cls = classId ? db.classes.find((c) => c.id === classId) : null;
      setPendingReview((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          classId: cls?.id ?? '',
          className: cls?.name ?? '',
          studentRosterId: cls && prev.classId === cls.id ? prev.studentRosterId : '',
        };
      });
    },
    [db.classes]
  );

  const commitPendingReview = useCallback(async () => {
    if (!pendingReview) return;
    if (pendingReview.batchItemId) {
      const evalRes = gradeQuiz(
        pendingReview.quiz,
        pendingReview.editableAnswers,
        pendingReview.editableTextAnswers
      );
      const dup = findDuplicateResult(
        pendingReview.quiz.id,
        pendingReview.studentRosterId,
        pendingReview.studentName,
        db.results
      );
      setBatchQueue((prev) =>
        prev.map((item) =>
          item.id === pendingReview.batchItemId
            ? {
                ...item,
                classId: pendingReview.classId,
                className: pendingReview.className,
                studentRosterId: pendingReview.studentRosterId,
                studentName: pendingReview.studentName.trim() || `Student #${item.sequenceNumber}`,
                studentCode: pendingReview.studentCode.trim(),
                duplicateStudent: Boolean(dup),
                assignedByScanOrder: false,
                editableAnswers: { ...pendingReview.editableAnswers },
                editableTextAnswers: { ...pendingReview.editableTextAnswers },
                score: evalRes.score,
                maxScore: evalRes.maxScore,
                percentage: evalRes.percentage,
                status: dup
                  ? BatchItemStatus.NEEDS_CHECK
                  : item.scanOutput && item.scanOutput.ambiguousQuestions.length > 0
                  ? BatchItemStatus.NEEDS_CHECK
                  : BatchItemStatus.READY,
              }
            : item
        )
      );
      setPendingReview(null);
      setStatusMessage(prefs.isArabic ? 'تم تحديث الورقة في الدفعة' : 'Queued sheet updated');
      return;
    }

    const fallbackSeq = db.results.filter((r) => r.quizId === pendingReview.quiz.id).length + 1;
    const finalName =
      pendingReview.studentName.trim() ||
      (prefs.isArabic ? `طالب #${fallbackSeq}` : `Student #${fallbackSeq}`);

    const savedResult = buildScanResultFromAnswers({
      quiz: pendingReview.quiz,
      studentName: finalName,
      studentCode: pendingReview.studentCode,
      answers: pendingReview.editableAnswers,
      confidence: pendingReview.scanOutput.confidence,
      textAnswers: pendingReview.editableTextAnswers,
      sheetImageDataUrl:
        pendingReview.annotatedImageDataUrl || pendingReview.previewImageDataUrl || '',
      classId: pendingReview.classId,
      className: pendingReview.className,
      studentRosterId: pendingReview.studentRosterId,
    });

    await dbRepo.saveResult(savedResult, true);
    await dbRepo.recordHistory({
      id: newId(),
      quizId: pendingReview.quiz.id,
      quizTitle: pendingReview.quiz.title,
      templateCode: pendingReview.quiz.templateCode,
      schoolName: pendingReview.quiz.schoolName || prefs.defaultSchoolName,
      subject: pendingReview.quiz.subject || prefs.defaultSubject,
      className: pendingReview.className,
      eventType: ExamHistoryEventType.SINGLE_SCAN,
      sheetsProcessed: 1,
      meanPercentage: savedResult.percentage,
      passRate: savedResult.percentage >= 60 ? 100 : 0,
      details: `${savedResult.studentName}: ${savedResult.score}/${savedResult.maxScore}`,
      createdAtMillis: Date.now(),
    });
    setPendingReview(null);
    await refreshFromStorage();
    broadcastSync('result_saved');
    setStatusMessage(
      prefs.isArabic
        ? `تم حفظ درجة ${savedResult.studentName} (${savedResult.percentage}%)`
        : `Saved ${savedResult.studentName} (${savedResult.percentage}%)`
    );
  }, [
    broadcastSync,
    db.results,
    pendingReview,
    prefs.defaultSchoolName,
    prefs.defaultSubject,
    prefs.isArabic,
    refreshFromStorage,
    setStatusMessage,
  ]);

  const dismissPendingReview = useCallback(() => {
    setPendingReview(null);
  }, []);

  // --- Batch Queue ---
  const pickNextAutoRosterStudent = useCallback(
    (quizId: string, existingQueue: BatchScanQueueItem[]): RosterStudent | null => {
      if (!batchAutoAssignRoster || !selectedClassId) return null;
      const classStudents = db.students.filter((s) => s.classId === selectedClassId);
      if (classStudents.length === 0) return null;
      const quizResults = db.results.filter((r) => r.quizId === quizId);
      return (
        classStudents.find((st) => {
          const inResults = quizResults.some((r) =>
            isSameStudent(st.id, st.fullName, r.studentRosterId, r.studentName)
          );
          const inQueue = existingQueue.some((q) =>
            isSameStudent(st.id, st.fullName, q.studentRosterId, q.studentName)
          );
          return !inResults && !inQueue;
        }) ?? null
      );
    },
    [batchAutoAssignRoster, db.results, db.students, selectedClassId]
  );

  const makeBatchItemFromCapture = useCallback(
    (
      sourceCanvas: HTMLCanvasElement,
      scanOutput: OmrScanOutput,
      quiz: QuizTemplate,
      currentQueue: BatchScanQueueItem[]
    ): BatchScanQueueItem => {
      batchSeqRef.current += 1;
      const seq = batchSeqRef.current;
      const spec = buildSheetSpecFromQuiz(quiz, buildSheetSpecOpts());
      const crops = cropTextBoxSnapshots(sourceCanvas, scanOutput, spec);
      const editableAnswers: Record<number, string[]> = {};
      for (let q = 1; q <= quiz.questionCount; q++) {
        editableAnswers[q] = [...(scanOutput.detectedAnswers[q] ?? [])];
      }
      const annotated = renderAnnotatedSheetDataUrl(sourceCanvas, scanOutput, quiz, editableAnswers);
      const rawUrl = makeSheetSnapshotDataUrl(sourceCanvas);
      const thumbUrl = makeThumbnailDataUrl(sourceCanvas);

      const autoStudent = pickNextAutoRosterStudent(quiz.id, currentQueue);
      const assignedByOrder = Boolean(autoStudent);
      const studentName = autoStudent?.fullName || (prefs.isArabic ? `طالب #${seq}` : `Student #${seq}`);
      const studentCode = autoStudent?.studentCode || '';
      const studentRosterId = autoStudent?.id || '';
      const classId = autoStudent?.classId || selectedClass?.id || '';
      const className = autoStudent?.className || selectedClass?.name || '';

      const dupInDb = findDuplicateResult(quiz.id, studentRosterId, studentName, db.results);
      const dupInQueue = currentQueue.some(
        (item) =>
          item.quizId === quiz.id &&
          !isPlaceholderStudentName(studentName) &&
          isSameStudent(studentRosterId, studentName, item.studentRosterId, item.studentName)
      );
      const isDuplicate = Boolean(dupInDb || dupInQueue);
      const evalRes = gradeQuiz(quiz, editableAnswers, {});

      const needsCheck =
        isDuplicate ||
        assignedByOrder ||
        scanOutput.ambiguousQuestions.length > 0 ||
        Object.keys(crops).length > 0;

      return {
        id: newId(),
        quizId: quiz.id,
        sequenceNumber: seq,
        classId,
        className,
        studentRosterId,
        studentName,
        studentCode,
        duplicateStudent: isDuplicate,
        assignedByScanOrder: assignedByOrder,
        status: needsCheck ? BatchItemStatus.NEEDS_CHECK : BatchItemStatus.READY,
        score: evalRes.score,
        maxScore: evalRes.maxScore,
        percentage: evalRes.percentage,
        confidence: scanOutput.confidence,
        editableAnswers,
        editableTextAnswers: {},
        scanOutput,
        rawImageDataUrl: rawUrl,
        annotatedImageDataUrl: annotated,
        thumbnailDataUrl: thumbUrl,
        croppedTextBoxes: crops,
        errorMessage: null,
        capturedAtMillis: Date.now(),
      };
    },
    [
      buildSheetSpecOpts,
      db.results,
      pickNextAutoRosterStudent,
      prefs.isArabic,
      selectedClass,
    ]
  );

  const enqueueLiveCaptureInBatch = useCallback(
    (sourceCanvas: HTMLCanvasElement, scanOutput: OmrScanOutput, quiz: QuizTemplate) => {
      setBatchQueue((prev) => {
        const item = makeBatchItemFromCapture(sourceCanvas, scanOutput, quiz, prev);
        setLastBatchCapturedSeq(item.sequenceNumber);
        return [...prev, item];
      });
    },
    [makeBatchItemFromCapture]
  );

  const enqueuePhotoFilesInBatch = useCallback(
    async (files: File[], quiz: QuizTemplate) => {
      const spec = buildSheetSpecFromQuiz(quiz, buildSheetSpecOpts());
      for (const file of files) {
        try {
          const dataUrl = await readFileAsDataUrl(file);
          const img = await loadImageElement(dataUrl);
          const { output, sourceCanvas } = scanCanvas(img, spec, 1250);
          if (output.status === ScanStatus.LOCKED_AND_GRADED) {
            setBatchQueue((prev) => {
              const item = makeBatchItemFromCapture(sourceCanvas, output, quiz, prev);
              setLastBatchCapturedSeq(item.sequenceNumber);
              return [...prev, item];
            });
          } else {
            batchSeqRef.current += 1;
            const seq = batchSeqRef.current;
            const rawUrl = makeSheetSnapshotDataUrl(sourceCanvas);
            const thumbUrl = makeThumbnailDataUrl(sourceCanvas);
            const failedItem: BatchScanQueueItem = {
              id: newId(),
              quizId: quiz.id,
              sequenceNumber: seq,
              classId: selectedClass?.id ?? '',
              className: selectedClass?.name ?? '',
              studentRosterId: '',
              studentName: file.name.replace(/\.[^.]+$/, '') || `#${seq}`,
              studentCode: '',
              duplicateStudent: false,
              assignedByScanOrder: false,
              status: BatchItemStatus.FAILED,
              score: 0,
              maxScore: 0,
              percentage: 0,
              confidence: output.confidence,
              editableAnswers: {},
              editableTextAnswers: {},
              scanOutput: output,
              rawImageDataUrl: rawUrl,
              annotatedImageDataUrl: '',
              thumbnailDataUrl: thumbUrl,
              croppedTextBoxes: {},
              errorMessage: prefs.isArabic
                ? 'تعذّر قفل الزوايا الأربع'
                : 'Failed to lock 4 corner fiducials',
              capturedAtMillis: Date.now(),
            };
            setBatchQueue((prev) => [...prev, failedItem]);
          }
        } catch {
          // ignore unreadable file
        }
      }
    },
    [buildSheetSpecOpts, makeBatchItemFromCapture, prefs.isArabic, selectedClass]
  );

  const inspectBatchItem = useCallback(
    (itemId: string) => {
      const item = batchQueue.find((x) => x.id === itemId);
      if (!item) return;
      const quiz = db.quizzes.find((q) => q.id === item.quizId) ?? selectedQuiz;
      if (!quiz || !item.scanOutput) return;
      setPendingReview({
        quiz,
        scanOutput: item.scanOutput,
        editableAnswers: { ...item.editableAnswers },
        editableTextAnswers: { ...item.editableTextAnswers },
        croppedTextBoxes: { ...item.croppedTextBoxes },
        classId: item.classId,
        className: item.className,
        studentRosterId: item.studentRosterId,
        studentName: item.studentName,
        studentCode: item.studentCode,
        previewImageDataUrl: item.rawImageDataUrl,
        annotatedImageDataUrl: item.annotatedImageDataUrl || item.rawImageDataUrl,
        batchItemId: item.id,
      });
    },
    [batchQueue, db.quizzes, selectedQuiz]
  );

  const retryBatchItem = useCallback(
    async (itemId: string) => {
      const item = batchQueue.find((x) => x.id === itemId);
      if (!item || !item.rawImageDataUrl) return;
      const quiz = db.quizzes.find((q) => q.id === item.quizId) ?? selectedQuiz;
      if (!quiz) return;
      try {
        const img = await loadImageElement(item.rawImageDataUrl);
        const spec = buildSheetSpecFromQuiz(quiz, buildSheetSpecOpts());
        const { output, sourceCanvas } = scanCanvas(img, spec, 1250);
        if (output.status !== ScanStatus.LOCKED_AND_GRADED) {
          setStatusMessage(
            prefs.isArabic ? 'ما زال يتعذّر قفل الزوايا' : 'Still unable to detect 4 corner markers'
          );
          return;
        }
        const rebuilt = makeBatchItemFromCapture(
          sourceCanvas,
          output,
          quiz,
          batchQueue.filter((x) => x.id !== itemId)
        );
        setBatchQueue((prev) =>
          prev.map((x) =>
            x.id === itemId
              ? {
                  ...rebuilt,
                  id: itemId,
                  sequenceNumber: item.sequenceNumber,
                  studentName: item.studentName,
                  studentCode: item.studentCode,
                  studentRosterId: item.studentRosterId,
                }
              : x
          )
        );
      } catch {
        // ignore
      }
    },
    [batchQueue, buildSheetSpecOpts, db.quizzes, makeBatchItemFromCapture, prefs.isArabic, selectedQuiz, setStatusMessage]
  );

  const removeBatchItem = useCallback((itemId: string) => {
    setBatchQueue((prev) => prev.filter((x) => x.id !== itemId));
  }, []);

  const clearFailedBatchItems = useCallback(() => {
    setBatchQueue((prev) => prev.filter((x) => x.status !== BatchItemStatus.FAILED));
  }, []);

  const clearBatchQueue = useCallback(() => {
    setBatchQueue([]);
    setLastBatchCapturedSeq(null);
  }, []);

  const syncBatchToAnalytics = useCallback(
    async (quiz: QuizTemplate): Promise<number> => {
      const readyItems = batchQueue.filter(
        (item) =>
          item.quizId === quiz.id &&
          (item.status === BatchItemStatus.READY || item.status === BatchItemStatus.NEEDS_CHECK)
      );
      if (readyItems.length === 0) return 0;

      const savedResults: ScanResult[] = [];
      for (const item of readyItems) {
        const res = buildScanResultFromAnswers({
          quiz,
          studentName: item.studentName,
          studentCode: item.studentCode,
          answers: item.editableAnswers,
          confidence: item.confidence,
          textAnswers: item.editableTextAnswers,
          sheetImageDataUrl: item.annotatedImageDataUrl || item.rawImageDataUrl || '',
          classId: item.classId,
          className: item.className,
          studentRosterId: item.studentRosterId,
        });
        await dbRepo.saveResult(res, false);
        savedResults.push(res);
      }
      await dbRepo.refreshQuizStudentCount(quiz.id);

      const analytics = computeQuizAnalytics(quiz, [...db.results, ...savedResults]);
      await dbRepo.recordHistory({
        id: newId(),
        quizId: quiz.id,
        quizTitle: quiz.title,
        templateCode: quiz.templateCode,
        schoolName: quiz.schoolName || prefs.defaultSchoolName,
        subject: quiz.subject || prefs.defaultSubject,
        className: readyItems[0]?.className || '',
        eventType: ExamHistoryEventType.BATCH_SCAN,
        sheetsProcessed: savedResults.length,
        meanPercentage: analytics.meanPercentage,
        passRate: analytics.passRate,
        details: `${savedResults.length} sheets synced`,
        createdAtMillis: Date.now(),
      });

      const syncedIds = new Set(readyItems.map((x) => x.id));
      setBatchQueue((prev) => prev.filter((x) => !syncedIds.has(x.id)));
      await refreshFromStorage();
      broadcastSync('batch_synced');
      setStatusMessage(
        prefs.isArabic
          ? `تمت مزامنة ${savedResults.length} ورقة مع النتائج والتحليلات`
          : `Synced ${savedResults.length} sheet(s) to Analytics`
      );
      return savedResults.length;
    },
    [
      batchQueue,
      broadcastSync,
      db.results,
      prefs.defaultSchoolName,
      prefs.defaultSubject,
      prefs.isArabic,
      refreshFromStorage,
      setStatusMessage,
    ]
  );

  const readyBatchCount = useMemo(
    () =>
      batchQueue.filter(
        (x) => x.status === BatchItemStatus.READY || x.status === BatchItemStatus.NEEDS_CHECK
      ).length,
    [batchQueue]
  );

  // --- Exam Sharing / Import ---
  const commitImportedExamsList = useCallback(
    async (examsToSave: QuizTemplate[]) => {
      let lastId = selectedQuizIdForSave(db.quizzes, prefs.selectedQuizId);
      for (const q of examsToSave) {
        const saved = await dbRepo.saveQuiz(q);
        await dbRepo.refreshQuizStudentCount(saved.id);
        lastId = saved.id;
      }
      await dbRepo.recordHistory({
        id: newId(),
        quizId: lastId || examsToSave[0]?.id || '',
        quizTitle: examsToSave[0]?.title || 'Imported Exam',
        templateCode: examsToSave[0]?.templateCode || '',
        schoolName: examsToSave[0]?.schoolName || prefs.defaultSchoolName,
        subject: examsToSave[0]?.subject || prefs.defaultSubject,
        className: '',
        eventType: ExamHistoryEventType.CREATED,
        sheetsProcessed: examsToSave.length,
        meanPercentage: null,
        passRate: null,
        details: `Imported ${examsToSave.length} exam(s)`,
        createdAtMillis: Date.now(),
      });
      await refreshFromStorage();
      if (lastId) updatePreferences({ selectedQuizId: lastId });
      broadcastSync('exams_imported');
      setStatusMessage(
        prefs.isArabic
          ? `تم استيراد ${examsToSave.length} اختبار بنجاح`
          : `Imported ${examsToSave.length} exam(s)`
      );
    },
    [broadcastSync, db.quizzes, prefs.defaultSchoolName, prefs.defaultSubject, prefs.isArabic, prefs.selectedQuizId, refreshFromStorage, setStatusMessage, updatePreferences]
  );

  const importOptigradeFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const decoded = decodeSharedExamFile(text);
        if (!decoded.ok) {
          setStatusMessage(
            decoded.error === SharedExamError.NOT_AN_EXAM
              ? strings.notAnExamCodeMessage
              : prefs.isArabic
              ? 'ملف الاختبار غير صالح أو تالف'
              : 'Invalid or corrupted .optigrade file'
          );
          return;
        }
        const already = findAlreadyHereExams(decoded.exams, db.quizzes);
        if (already.length > 0) {
          setPendingExamImport({
            exams: decoded.exams,
            alreadyHere: already,
            fromCode: false,
          });
        } else {
          const existingIds = new Set(db.quizzes.map((q) => q.id));
          const resolved = resolveImportedExams(
            decoded.exams,
            existingIds,
            ExamImportChoice.KEEP_BOTH
          );
          await commitImportedExamsList(resolved);
        }
      } catch {
        setStatusMessage(prefs.isArabic ? 'تعذّر قراءة ملف الاختبار' : 'Failed to read exam file');
      }
    },
    [commitImportedExamsList, db.quizzes, prefs.isArabic, setStatusMessage, strings.notAnExamCodeMessage]
  );

  const importExamQrText = useCallback(
    (rawText: string): { ok: boolean; error?: string } => {
      if (!isExamQrCode(rawText)) {
        return { ok: false, error: strings.notAnExamCodeMessage };
      }
      const decoded = decodeExamQrPayload(rawText);
      if (!decoded.ok) {
        return { ok: false, error: strings.notAnExamCodeMessage };
      }
      const already = findAlreadyHereExams(decoded.exams, db.quizzes);
      setPendingExamImport({
        exams: decoded.exams,
        alreadyHere: already,
        fromCode: true,
      });
      return { ok: true };
    },
    [db.quizzes, strings.notAnExamCodeMessage]
  );

  const resolvePendingExamImport = useCallback(
    async (choice: ExamImportChoice | 'CANCEL') => {
      if (!pendingExamImport) return;
      if (choice === 'CANCEL') {
        setPendingExamImport(null);
        return;
      }
      const existingIds = new Set(db.quizzes.map((q) => q.id));
      const adjusted =
        pendingExamImport.fromCode && choice === ExamImportChoice.REPLACE
          ? pendingExamImport.exams.map((inc) => {
              const old = db.quizzes.find((q) => q.id === inc.id);
              return old ? keepExistingPaperLayout(inc, old) : inc;
            })
          : pendingExamImport.exams;
      const resolved = resolveImportedExams(adjusted, existingIds, choice);
      setPendingExamImport(null);
      await commitImportedExamsList(resolved);
    },
    [commitImportedExamsList, db.quizzes, pendingExamImport]
  );

  // --- Host State ---
  const setHostRunning = useCallback(
    (running: boolean) => {
      updatePreferences({ hostIsRunning: running });
    },
    [updatePreferences]
  );

  const setHostPinConfig = useCallback(
    (enabled: boolean, pin: string) => {
      const cleanPin = pin.replace(/\D/g, '').slice(0, 8);
      if (/^\d{4,8}$/.test(cleanPin)) {
        updatePreferences({ hostPinEnabled: enabled, hostPinCode: cleanPin });
      } else {
        updatePreferences({ hostPinEnabled: enabled });
      }
    },
    [updatePreferences]
  );

  const appendHostLog = useCallback(
    (method: string, path: string, statusCode: number, client = 'Browser Studio') => {
      setHostActivity((prev) => {
        const entry: HostLogEntry = {
          id: newId(),
          method,
          path,
          client,
          statusCode,
          timestampMillis: Date.now(),
        };
        const nextCount = prev.requestsServed + 1;
        const nextLogs = [entry, ...prev.recentLogs].slice(0, 60);
        localStorage.setItem(HOST_REQS_STORAGE_KEY, String(nextCount));
        localStorage.setItem(HOST_LOGS_STORAGE_KEY, JSON.stringify(nextLogs));
        broadcastSync('host_log');
        return { requestsServed: nextCount, recentLogs: nextLogs };
      });
    },
    [broadcastSync]
  );

  const hostState: HostState = useMemo(
    () => ({
      isRunning: prefs.hostIsRunning,
      pinEnabled: prefs.hostPinEnabled,
      pinCode: prefs.hostPinCode,
      requestsServed: hostActivity.requestsServed,
      recentLogs: hostActivity.recentLogs,
    }),
    [prefs.hostIsRunning, prefs.hostPinEnabled, prefs.hostPinCode, hostActivity]
  );

  const value: OptiGradeContextValue = {
    ready,
    prefs,
    strings,
    isDark,

    quizzes: db.quizzes,
    classes: db.classes,
    students: db.students,
    results: db.results,
    customTypes: db.customTypes,
    history: db.history,

    selectedQuizId: effectiveSelectedQuizId,
    selectedQuiz,
    selectedClassId,
    selectedClass,
    selectedRosterStudentId,
    selectedRosterStudent,

    activeTab,
    editingQuiz,
    isCreatingNewQuiz,
    editingLayoutQuizId,

    pendingReview,
    isBatchMode,
    isBatchPaused,
    batchAutoAssignRoster,
    batchQueue,
    readyBatchCount,
    lastBatchCapturedSeq,
    pendingExamImport,
    hostState,
    statusMessage,

    setActiveTab,
    setStatusMessage,
    selectQuiz,
    selectClass,
    selectRosterStudent,

    startCreateQuiz,
    startEditQuiz,
    closeQuizEditor,
    startEditLayout,
    closeLayoutEditor,

    toggleLanguage,
    setLanguage,
    setArabicNumeralStyle,
    setThemeMode,
    cycleThemeMode,
    updatePreferences,

    saveQuiz,
    saveManyQuizzes,
    deleteQuiz,
    saveExamLayout,
    applyLayoutToAllExams,
    saveReusableLayoutTemplate,
    deleteReusableLayoutTemplate,
    setDefaultExamLayout,

    saveClass,
    deleteClass,
    saveStudent,
    deleteStudent,
    importRosterEntries,

    updateResult,
    deleteResult,

    saveCustomType,
    deleteCustomType,

    recordHistory,
    clearHistory,

    exportBackupJson,
    importBackupJson,

    gradeImageFile,
    gradeCanvasCapture,
    runSampleScan,
    togglePendingAnswer,
    updatePendingTextAnswer,
    updatePendingStudentInfo,
    selectPendingRosterStudent,
    selectPendingClass,
    commitPendingReview,
    dismissPendingReview,

    setBatchMode: setIsBatchMode,
    toggleBatchPaused: () => setIsBatchPaused((p) => !p),
    setBatchAutoAssignRoster,
    enqueueLiveCaptureInBatch,
    enqueuePhotoFilesInBatch,
    inspectBatchItem,
    retryBatchItem,
    removeBatchItem,
    clearFailedBatchItems,
    clearBatchQueue,
    syncBatchToAnalytics,

    importOptigradeFile,
    importExamQrText,
    resolvePendingExamImport,

    setHostRunning,
    setHostPinConfig,
    appendHostLog,
    refreshFromStorage,
  };

  return <OptiGradeContext.Provider value={value}>{children}</OptiGradeContext.Provider>;
};

function selectedQuizIdForSave(quizzes: QuizTemplate[], current: string | null): string | null {
  return current && quizzes.some((q) => q.id === current) ? current : quizzes[0]?.id ?? null;
}

export function useOptiGrade(): OptiGradeContextValue {
  const ctx = useContext(OptiGradeContext);
  if (!ctx) throw new Error('useOptiGrade must be used within OptiGradeProvider');
  return ctx;
}
