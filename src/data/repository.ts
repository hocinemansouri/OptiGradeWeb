import {
  AppThemeMode,
  ArabicNumeralStyle,
  CustomQuestionType,
  ExamHistoryEntry,
  ExamLayoutTemplate,
  QuizTemplate,
  RosterStudent,
  ScanResult,
  SchoolClass,
  ScoringMode,
  newId,
} from '../types/models';

const DB_NAME = 'optigrade_db';
const DB_VERSION = 1;

export type StoreName =
  | 'quizzes'
  | 'classes'
  | 'students'
  | 'results'
  | 'customTypes'
  | 'history';

const ALL_STORES: StoreName[] = [
  'quizzes',
  'classes',
  'students',
  'results',
  'customTypes',
  'history',
];

const PREF_KEYS = {
  isArabic: 'og_is_arabic',
  numeralStyle: 'og_numeral_style',
  themeMode: 'og_theme_mode',
  scoringMode: 'og_default_scoring',
  pointsPerQ: 'og_default_points',
  schoolName: 'og_school_name',
  subject: 'og_default_subject',
  curriculum: 'og_default_curriculum',
  examTime: 'og_exam_time',
  examTimePresets: 'og_exam_time_presets',
  defaultLayout: 'og_default_exam_layout',
  savedLayouts: 'og_saved_layout_templates',
  selectedQuizId: 'og_selected_quiz_id',
  selectedClassId: 'og_selected_class_id',
  hostPinEnabled: 'og_host_pin_enabled',
  hostPinCode: 'og_host_pin_code',
  hostIsRunning: 'og_host_is_running',
  hostLogs: 'og_host_logs',
  hostRequestsServed: 'og_host_requests_served',
} as const;

export interface StoredPreferences {
  isArabic: boolean;
  arabicNumeralStyle: ArabicNumeralStyle;
  themeMode: AppThemeMode;
  defaultScoringMode: ScoringMode;
  defaultPointsPerQuestion: number;
  defaultSchoolName: string;
  defaultSubject: string;
  defaultCurriculum: string;
  defaultExamTime: string;
  examTimePresets: string[];
  defaultExamLayout: ExamLayoutTemplate | null;
  savedLayoutTemplates: ExamLayoutTemplate[];
  selectedQuizId: string | null;
  selectedClassId: string | null;
  hostPinEnabled: boolean;
  hostPinCode: string;
  hostIsRunning: boolean;
}

export function defaultExamTimePresetsFor(isArabic: boolean): string[] {
  return isArabic
    ? ['45 دقيقة', 'ساعة واحدة', 'ساعة ونصف', 'ساعتين', '3 ساعات']
    : ['45 min', '1 hour', '1.5 hours', '2 hours', '3 hours'];
}

export function defaultExamTimeFor(isArabic: boolean): string {
  return isArabic ? 'ساعة واحدة' : '1 hour';
}

export function mapStandardExamTime(current: string, targetArabic: boolean): string | null {
  const norm = current.trim().toLowerCase();
  if (targetArabic) {
    if (['60 min', '1 hour', '1 hr'].includes(norm)) return 'ساعة واحدة';
    if (['90 min', '1.5 hours', '1.5 hrs'].includes(norm)) return 'ساعة ونصف';
    if (['120 min', '2 hours', '2 hrs'].includes(norm)) return 'ساعتين';
    if (['180 min', '3 hours', '3 hrs'].includes(norm)) return '3 ساعات';
    if (['45 min', '45 mins'].includes(norm)) return '45 دقيقة';
  } else {
    if (norm === 'ساعة واحدة' || norm === '60 دقيقة') return '1 hour';
    if (norm === 'ساعة ونصف' || norm === '90 دقيقة') return '1.5 hours';
    if (norm === 'ساعتين' || norm === '120 دقيقة') return '2 hours';
    if (norm === '3 ساعات' || norm === '180 دقيقة') return '3 hours';
    if (norm === '45 دقيقة') return '45 min';
  }
  return null;
}

function generateDefaultPin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function loadPreferences(): StoredPreferences {
  const isArStored = localStorage.getItem(PREF_KEYS.isArabic);
  const isArabic =
    isArStored !== null
      ? isArStored === 'true'
      : typeof navigator !== 'undefined' && navigator.language.startsWith('ar');

  const rawNum = localStorage.getItem(PREF_KEYS.numeralStyle);
  const arabicNumeralStyle =
    rawNum === ArabicNumeralStyle.EASTERN
      ? ArabicNumeralStyle.EASTERN
      : ArabicNumeralStyle.WESTERN;

  const rawTheme = localStorage.getItem(PREF_KEYS.themeMode);
  const themeMode =
    rawTheme === AppThemeMode.DARK
      ? AppThemeMode.DARK
      : rawTheme === AppThemeMode.SYSTEM
      ? AppThemeMode.SYSTEM
      : AppThemeMode.LIGHT;

  const rawScoring = localStorage.getItem(PREF_KEYS.scoringMode);
  const defaultScoringMode =
    rawScoring === ScoringMode.ALL_OR_NOTHING
      ? ScoringMode.ALL_OR_NOTHING
      : rawScoring === ScoringMode.PENALTY_WRONG
      ? ScoringMode.PENALTY_WRONG
      : ScoringMode.PARTIAL_CREDIT;

  const ptsParsed = parseFloat(localStorage.getItem(PREF_KEYS.pointsPerQ) ?? '1');
  const defaultPointsPerQuestion = Number.isFinite(ptsParsed)
    ? Math.min(100, Math.max(0.25, ptsParsed))
    : 1.0;

  let examTimePresets = defaultExamTimePresetsFor(isArabic);
  const presetsJson = localStorage.getItem(PREF_KEYS.examTimePresets);
  if (presetsJson) {
    try {
      const parsed = JSON.parse(presetsJson);
      if (Array.isArray(parsed) && parsed.every((x) => typeof x === 'string')) {
        examTimePresets = parsed;
      }
    } catch {
      // keep default
    }
  }

  let defaultExamLayout: ExamLayoutTemplate | null = null;
  const defLayJson = localStorage.getItem(PREF_KEYS.defaultLayout);
  if (defLayJson) {
    try {
      defaultExamLayout = JSON.parse(defLayJson) as ExamLayoutTemplate;
    } catch {
      defaultExamLayout = null;
    }
  }

  let savedLayoutTemplates: ExamLayoutTemplate[] = [];
  const savedLayJson = localStorage.getItem(PREF_KEYS.savedLayouts);
  if (savedLayJson) {
    try {
      const arr = JSON.parse(savedLayJson);
      if (Array.isArray(arr)) savedLayoutTemplates = arr;
    } catch {
      savedLayoutTemplates = [];
    }
  }

  let hostPinCode = localStorage.getItem(PREF_KEYS.hostPinCode) ?? '';
  if (!/^\d{4,8}$/.test(hostPinCode)) {
    hostPinCode = generateDefaultPin();
    localStorage.setItem(PREF_KEYS.hostPinCode, hostPinCode);
  }

  const hostPinEnabledStored = localStorage.getItem(PREF_KEYS.hostPinEnabled);
  const hostPinEnabled = hostPinEnabledStored !== null ? hostPinEnabledStored === 'true' : true;

  const hostRunningStored = localStorage.getItem(PREF_KEYS.hostIsRunning);
  const hostIsRunning = hostRunningStored !== null ? hostRunningStored === 'true' : true;

  return {
    isArabic,
    arabicNumeralStyle,
    themeMode,
    defaultScoringMode,
    defaultPointsPerQuestion,
    defaultSchoolName: localStorage.getItem(PREF_KEYS.schoolName) ?? '',
    defaultSubject: localStorage.getItem(PREF_KEYS.subject) ?? '',
    defaultCurriculum: localStorage.getItem(PREF_KEYS.curriculum) ?? '',
    defaultExamTime: localStorage.getItem(PREF_KEYS.examTime) ?? defaultExamTimeFor(isArabic),
    examTimePresets,
    defaultExamLayout,
    savedLayoutTemplates,
    selectedQuizId: localStorage.getItem(PREF_KEYS.selectedQuizId),
    selectedClassId: localStorage.getItem(PREF_KEYS.selectedClassId),
    hostPinEnabled,
    hostPinCode,
    hostIsRunning,
  };
}

export function savePreferencePatch(patch: Partial<StoredPreferences>): void {
  if (patch.isArabic !== undefined) {
    localStorage.setItem(PREF_KEYS.isArabic, String(patch.isArabic));
  }
  if (patch.arabicNumeralStyle !== undefined) {
    localStorage.setItem(PREF_KEYS.numeralStyle, patch.arabicNumeralStyle);
  }
  if (patch.themeMode !== undefined) {
    localStorage.setItem(PREF_KEYS.themeMode, patch.themeMode);
  }
  if (patch.defaultScoringMode !== undefined) {
    localStorage.setItem(PREF_KEYS.scoringMode, patch.defaultScoringMode);
  }
  if (patch.defaultPointsPerQuestion !== undefined) {
    localStorage.setItem(PREF_KEYS.pointsPerQ, String(patch.defaultPointsPerQuestion));
  }
  if (patch.defaultSchoolName !== undefined) {
    localStorage.setItem(PREF_KEYS.schoolName, patch.defaultSchoolName);
  }
  if (patch.defaultSubject !== undefined) {
    localStorage.setItem(PREF_KEYS.subject, patch.defaultSubject);
  }
  if (patch.defaultCurriculum !== undefined) {
    localStorage.setItem(PREF_KEYS.curriculum, patch.defaultCurriculum);
  }
  if (patch.defaultExamTime !== undefined) {
    localStorage.setItem(PREF_KEYS.examTime, patch.defaultExamTime);
  }
  if (patch.examTimePresets !== undefined) {
    localStorage.setItem(PREF_KEYS.examTimePresets, JSON.stringify(patch.examTimePresets));
  }
  if (patch.defaultExamLayout !== undefined) {
    if (patch.defaultExamLayout === null) {
      localStorage.removeItem(PREF_KEYS.defaultLayout);
    } else {
      localStorage.setItem(PREF_KEYS.defaultLayout, JSON.stringify(patch.defaultExamLayout));
    }
  }
  if (patch.savedLayoutTemplates !== undefined) {
    localStorage.setItem(PREF_KEYS.savedLayouts, JSON.stringify(patch.savedLayoutTemplates));
  }
  if (patch.selectedQuizId !== undefined) {
    if (patch.selectedQuizId === null) {
      localStorage.removeItem(PREF_KEYS.selectedQuizId);
    } else {
      localStorage.setItem(PREF_KEYS.selectedQuizId, patch.selectedQuizId);
    }
  }
  if (patch.selectedClassId !== undefined) {
    if (patch.selectedClassId === null) {
      localStorage.removeItem(PREF_KEYS.selectedClassId);
    } else {
      localStorage.setItem(PREF_KEYS.selectedClassId, patch.selectedClassId);
    }
  }
  if (patch.hostPinEnabled !== undefined) {
    localStorage.setItem(PREF_KEYS.hostPinEnabled, String(patch.hostPinEnabled));
  }
  if (patch.hostPinCode !== undefined) {
    localStorage.setItem(PREF_KEYS.hostPinCode, patch.hostPinCode);
  }
  if (patch.hostIsRunning !== undefined) {
    localStorage.setItem(PREF_KEYS.hostIsRunning, String(patch.hostIsRunning));
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of ALL_STORES) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function putItem<T extends { id: string }>(storeName: StoreName, item: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function putMany<T extends { id: string }>(storeName: StoreName, items: T[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteItem(storeName: StoreName, id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function clearStore(storeName: StoreName): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface AllDatabaseData {
  quizzes: QuizTemplate[];
  classes: SchoolClass[];
  students: RosterStudent[];
  results: ScanResult[];
  customTypes: CustomQuestionType[];
  history: ExamHistoryEntry[];
}

export async function loadAllDatabaseData(): Promise<AllDatabaseData> {
  const [quizzes, classes, students, results, customTypes, history] = await Promise.all([
    getAllFromStore<QuizTemplate>('quizzes'),
    getAllFromStore<SchoolClass>('classes'),
    getAllFromStore<RosterStudent>('students'),
    getAllFromStore<ScanResult>('results'),
    getAllFromStore<CustomQuestionType>('customTypes'),
    getAllFromStore<ExamHistoryEntry>('history'),
  ]);

  quizzes.sort((a, b) => b.updatedAtMillis - a.updatedAtMillis);
  classes.sort((a, b) => a.name.localeCompare(b.name));
  students.sort((a, b) => a.fullName.localeCompare(b.fullName));
  results.sort((a, b) => b.scannedAtMillis - a.scannedAtMillis);
  customTypes.sort((a, b) => a.createdAtMillis - b.createdAtMillis);
  history.sort((a, b) => b.createdAtMillis - a.createdAtMillis);

  return { quizzes, classes, students, results, customTypes, history };
}

export const dbRepo = {
  async saveQuiz(quiz: QuizTemplate): Promise<QuizTemplate> {
    const now = Date.now();
    const id = quiz.id || newId();
    const record: QuizTemplate = {
      ...quiz,
      id,
      createdAtMillis: quiz.createdAtMillis || now,
      updatedAtMillis: now,
    };
    await putItem('quizzes', record);
    return record;
  },

  async deleteQuiz(quizId: string): Promise<void> {
    await deleteItem('quizzes', quizId);
    const results = await getAllFromStore<ScanResult>('results');
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('results', 'readwrite');
      const store = tx.objectStore('results');
      for (const r of results) {
        if (r.quizId === quizId) store.delete(r.id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async saveClass(cls: SchoolClass): Promise<SchoolClass> {
    const now = Date.now();
    const id = cls.id || newId();
    const record: SchoolClass = {
      ...cls,
      id,
      name: cls.name.trim().slice(0, 80),
      createdAtMillis: cls.createdAtMillis || now,
      updatedAtMillis: now,
    };
    await putItem('classes', record);

    const students = await getAllFromStore<RosterStudent>('students');
    const affected = students
      .filter((s) => s.classId === id && s.className !== record.name)
      .map((s) => ({ ...s, className: record.name, updatedAtMillis: now }));
    if (affected.length > 0) {
      await putMany('students', affected);
    }
    return record;
  },

  async deleteClass(classId: string): Promise<void> {
    await deleteItem('classes', classId);
    const students = await getAllFromStore<RosterStudent>('students');
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('students', 'readwrite');
      const store = tx.objectStore('students');
      for (const s of students) {
        if (s.classId === classId) store.delete(s.id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async refreshClassStudentCount(classId: string): Promise<void> {
    if (!classId) return;
    const [classes, students] = await Promise.all([
      getAllFromStore<SchoolClass>('classes'),
      getAllFromStore<RosterStudent>('students'),
    ]);
    const cls = classes.find((c) => c.id === classId);
    if (!cls) return;
    const count = students.filter((s) => s.classId === classId).length;
    await putItem('classes', { ...cls, studentCount: count, updatedAtMillis: Date.now() });
  },

  async refreshQuizStudentCount(quizId: string): Promise<void> {
    if (!quizId) return;
    const [quizzes, results] = await Promise.all([
      getAllFromStore<QuizTemplate>('quizzes'),
      getAllFromStore<ScanResult>('results'),
    ]);
    const quiz = quizzes.find((q) => q.id === quizId);
    if (!quiz) return;
    const count = results.filter((r) => r.quizId === quizId).length;
    await putItem('quizzes', { ...quiz, studentCount: count, updatedAtMillis: Date.now() });
  },

  async saveStudent(student: RosterStudent): Promise<RosterStudent> {
    const now = Date.now();
    const id = student.id || newId();
    const record: RosterStudent = {
      ...student,
      id,
      fullName: student.fullName.trim().slice(0, 80),
      createdAtMillis: student.createdAtMillis || now,
      updatedAtMillis: now,
    };
    await putItem('students', record);
    await dbRepo.refreshClassStudentCount(record.classId);
    return record;
  },

  async deleteStudent(studentId: string, classId: string): Promise<void> {
    await deleteItem('students', studentId);
    await dbRepo.refreshClassStudentCount(classId);
  },

  async importRosterEntries(
    entries: RosterStudent[],
    fallbackClassName: string = 'Class A'
  ): Promise<{ classesCreated: number; classesMatched: number; studentsImported: number }> {
    const now = Date.now();
    const existingClasses = await getAllFromStore<SchoolClass>('classes');
    const existingStudents = await getAllFromStore<RosterStudent>('students');

    const classByKey = new Map<string, SchoolClass>();
    for (const c of existingClasses) {
      classByKey.set(c.name.trim().toLowerCase(), c);
    }

    const studentsByCode = new Map<string, RosterStudent>();
    const studentsByName = new Map<string, RosterStudent>();
    for (const s of existingStudents) {
      const nc = s.studentCode.trim().toLowerCase();
      if (nc) studentsByCode.set(`${s.classId}::${nc}`, s);
      studentsByName.set(`${s.classId}::${s.fullName.trim().toLowerCase()}`, s);
    }

    const classesToPut = new Map<string, SchoolClass>();
    const studentsToPut = new Map<string, RosterStudent>();
    let classesCreated = 0;
    const matchedIds = new Set<string>();

    for (const raw of entries) {
      const cleanName = raw.fullName.trim().slice(0, 80);
      if (!cleanName) continue;
      const clsName = (
        raw.className.trim() ||
        fallbackClassName.trim() ||
        'Class A'
      ).slice(0, 80);
      const clsKey = clsName.toLowerCase();
      let cls = classByKey.get(clsKey);
      if (!cls) {
        cls = {
          id: newId(),
          name: clsName,
          subject: '',
          academicYear: '',
          studentCount: 0,
          createdAtMillis: now,
          updatedAtMillis: now,
        };
        classByKey.set(clsKey, cls);
        classesToPut.set(cls.id, cls);
        classesCreated++;
      } else if (!classesToPut.has(cls.id)) {
        matchedIds.add(cls.id);
      }

      const cleanCode = raw.studentCode.trim().slice(0, 24);
      const existing =
        (cleanCode ? studentsByCode.get(`${cls.id}::${cleanCode.toLowerCase()}`) : undefined) ??
        studentsByName.get(`${cls.id}::${cleanName.toLowerCase()}`);

      const st: RosterStudent = {
        id: existing?.id ?? newId(),
        classId: cls.id,
        className: cls.name,
        fullName: cleanName,
        studentCode: cleanCode || existing?.studentCode || '',
        notes: raw.notes.trim().slice(0, 120) || existing?.notes || '',
        createdAtMillis: existing?.createdAtMillis ?? now,
        updatedAtMillis: now,
      };
      studentsToPut.set(st.id, st);
      if (st.studentCode) {
        studentsByCode.set(`${cls.id}::${st.studentCode.toLowerCase()}`, st);
      }
      studentsByName.set(`${cls.id}::${st.fullName.toLowerCase()}`, st);
    }

    if (classesToPut.size > 0) {
      await putMany('classes', Array.from(classesToPut.values()));
    }
    if (studentsToPut.size > 0) {
      await putMany('students', Array.from(studentsToPut.values()));
    }

    const touchedClassIds = new Set<string>();
    for (const s of studentsToPut.values()) touchedClassIds.add(s.classId);
    for (const cid of touchedClassIds) {
      await dbRepo.refreshClassStudentCount(cid);
    }

    return {
      classesCreated,
      classesMatched: matchedIds.size,
      studentsImported: studentsToPut.size,
    };
  },

  async saveResult(result: ScanResult, updateCount = true): Promise<ScanResult> {
    const now = Date.now();
    const record: ScanResult = {
      ...result,
      id: result.id || newId(),
      scannedAtMillis: result.scannedAtMillis || now,
      createdAtMillis: result.createdAtMillis || now,
    };
    await putItem('results', record);
    if (updateCount) {
      await dbRepo.refreshQuizStudentCount(record.quizId);
    }
    return record;
  },

  async deleteResult(resultId: string, quizId: string): Promise<void> {
    await deleteItem('results', resultId);
    await dbRepo.refreshQuizStudentCount(quizId);
  },

  async saveCustomType(ct: CustomQuestionType): Promise<CustomQuestionType> {
    const record: CustomQuestionType = {
      ...ct,
      id: ct.id || newId(),
      createdAtMillis: ct.createdAtMillis || Date.now(),
    };
    await putItem('customTypes', record);
    return record;
  },

  async deleteCustomType(typeId: string): Promise<void> {
    await deleteItem('customTypes', typeId);
  },

  async recordHistory(entry: ExamHistoryEntry): Promise<ExamHistoryEntry> {
    const record: ExamHistoryEntry = {
      ...entry,
      id: entry.id || newId(),
      createdAtMillis: entry.createdAtMillis || Date.now(),
    };
    await putItem('history', record);
    return record;
  },

  async deleteHistory(entryId: string): Promise<void> {
    await deleteItem('history', entryId);
  },

  async clearHistory(): Promise<void> {
    await clearStore('history');
  },

  async restoreBundle(data: AllDatabaseData): Promise<void> {
    await Promise.all([
      putMany('customTypes', data.customTypes),
      putMany('classes', data.classes),
      putMany('students', data.students),
      putMany('quizzes', data.quizzes),
      putMany('results', data.results),
      putMany('history', data.history),
    ]);
    for (const q of data.quizzes) {
      await dbRepo.refreshQuizStudentCount(q.id);
    }
    for (const c of data.classes) {
      await dbRepo.refreshClassStudentCount(c.id);
    }
  },
};
