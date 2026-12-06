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
} from '../types/models';
import { StoredPreferences } from '../data/repository';
import { sanitizeIncomingQuiz } from './examShareCodec';

export interface OptiGradeBackupSnapshot {
  app: 'OptiGrade';
  schemaVersion: number;
  exportedAtMillis: number;
  appVersion: string;
  customTypes: CustomQuestionType[];
  quizzes: QuizTemplate[];
  schoolClasses: SchoolClass[];
  rosterStudents: RosterStudent[];
  scanResults: ScanResult[];
  examHistory: ExamHistoryEntry[];
  preferences?: Partial<StoredPreferences>;
}

export function encodeBackupSnapshotJson(params: {
  customTypes: CustomQuestionType[];
  quizzes: QuizTemplate[];
  schoolClasses: SchoolClass[];
  rosterStudents: RosterStudent[];
  scanResults: ScanResult[];
  examHistory: ExamHistoryEntry[];
  preferences: StoredPreferences;
}): string {
  const snapshot: OptiGradeBackupSnapshot = {
    app: 'OptiGrade',
    schemaVersion: 1,
    exportedAtMillis: Date.now(),
    appVersion: '1.0',
    customTypes: params.customTypes,
    quizzes: params.quizzes,
    schoolClasses: params.schoolClasses,
    rosterStudents: params.rosterStudents,
    // Omit oversized raw data URLs only if needed, or preserve cleanly in web JSON backup
    scanResults: params.scanResults,
    examHistory: params.examHistory,
    preferences: {
      isArabic: params.preferences.isArabic,
      arabicNumeralStyle: params.preferences.arabicNumeralStyle,
      themeMode: params.preferences.themeMode,
      defaultScoringMode: params.preferences.defaultScoringMode,
      defaultPointsPerQuestion: params.preferences.defaultPointsPerQuestion,
      defaultSchoolName: params.preferences.defaultSchoolName,
      defaultSubject: params.preferences.defaultSubject,
      defaultCurriculum: params.preferences.defaultCurriculum,
      defaultExamTime: params.preferences.defaultExamTime,
      examTimePresets: params.preferences.examTimePresets,
      defaultExamLayout: params.preferences.defaultExamLayout,
      savedLayoutTemplates: params.preferences.savedLayoutTemplates,
    },
  };
  return JSON.stringify(snapshot, null, 2);
}

export function decodeBackupSnapshotJson(rawJson: string): OptiGradeBackupSnapshot {
  if (!rawJson.trim()) throw new Error('Backup file is empty.');
  if (new TextEncoder().encode(rawJson).length > 25 * 1024 * 1024) {
    throw new Error('Backup file exceeds maximum supported size.');
  }
  const root = JSON.parse(rawJson) as Record<string, unknown>;
  if (root.app && root.app !== 'OptiGrade') {
    throw new Error('Unsupported backup file format.');
  }
  const v = Number(root.schemaVersion ?? 0);
  if (v < 1 || v > 1) {
    throw new Error('Unsupported or unrecognized OptiGrade backup version.');
  }

  const now = Date.now();
  const customTypes: CustomQuestionType[] = Array.isArray(root.customTypes)
    ? root.customTypes
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object' && (x as Record<string, unknown>).id))
        .map((x) => {
          let labels: string[] = [];
          if (Array.isArray(x.optionLabels)) {
            labels = x.optionLabels.map((l) => String(l ?? '').trim()).filter(Boolean);
          } else if (typeof x.optionLabelsJson === 'string') {
            try {
              const parsed = JSON.parse(x.optionLabelsJson);
              if (Array.isArray(parsed)) {
                labels = parsed.map((l) => String(l ?? '').trim()).filter(Boolean);
              }
            } catch {
              labels = [];
            }
          }
          return {
            id: String(x.id),
            name: String(x.name ?? 'Custom'),
            optionLabels: labels.length >= 2 ? labels : ['A', 'B', 'C', 'D'],
            allowMultiple: typeof x.allowMultiple === 'boolean' ? x.allowMultiple : true,
            createdAtMillis: Number(x.createdAtMillis ?? now),
          };
        })
    : [];

  const schoolClasses: SchoolClass[] = Array.isArray(root.schoolClasses)
    ? root.schoolClasses.filter((x): x is SchoolClass => Boolean(x && x.id && x.name))
    : [];
  const classIds = new Set(schoolClasses.map((c) => c.id));

  const rosterStudents: RosterStudent[] = Array.isArray(root.rosterStudents)
    ? root.rosterStudents.filter(
        (x): x is RosterStudent => Boolean(x && x.id && classIds.has(x.classId) && x.fullName)
      )
    : [];

  const quizzes: QuizTemplate[] = Array.isArray(root.quizzes)
    ? root.quizzes
        .map((q) => sanitizeIncomingQuiz(q as Partial<QuizTemplate>))
        .filter((x): x is QuizTemplate => x !== null)
    : [];
  const quizIds = new Set(quizzes.map((q) => q.id));

  const scanResults: ScanResult[] = Array.isArray(root.scanResults)
    ? root.scanResults
        .filter((r) => Boolean(r && r.id && quizIds.has(r.quizId)))
        .map((r: Record<string, unknown>) => ({
          id: String(r.id),
          quizId: String(r.quizId),
          quizTitle: String(r.quizTitle ?? ''),
          classId: String(r.classId ?? ''),
          className: String(r.className ?? ''),
          studentRosterId: String(r.studentRosterId ?? r.studentId ?? ''),
          studentName: String(r.studentName ?? 'Student'),
          studentCode: String(r.studentCode ?? ''),
          score: Number(r.score ?? 0),
          maxScore: Number(r.maxScore ?? 1),
          percentage: Number(r.percentage ?? 0),
          correctCount: Number(r.correctCount ?? 0),
          partialCount: Number(r.partialCount ?? 0),
          wrongCount: Number(r.wrongCount ?? 0),
          blankCount: Number(r.blankCount ?? 0),
          confidence: Number(r.confidence ?? 0.9),
          answers:
            typeof r.answers === 'object' && r.answers
              ? (r.answers as Record<string, string[]>)
              : typeof r.answersJson === 'string'
              ? JSON.parse(r.answersJson)
              : {},
          textAnswers:
            typeof r.textAnswers === 'object' && r.textAnswers
              ? (r.textAnswers as Record<string, string>)
              : typeof r.textAnswersJson === 'string'
              ? JSON.parse(r.textAnswersJson)
              : {},
          questionScores:
            typeof r.questionScores === 'object' && r.questionScores
              ? (r.questionScores as Record<string, number>)
              : typeof r.questionScoresJson === 'string'
              ? JSON.parse(r.questionScoresJson)
              : undefined,
          sheetImageDataUrl: String(r.sheetImageDataUrl ?? ''),
          scannedAtMillis: Number(r.scannedAtMillis ?? now),
          createdAtMillis: Number(r.createdAtMillis ?? now),
        }))
    : [];

  const examHistory: ExamHistoryEntry[] = Array.isArray(root.examHistory)
    ? root.examHistory.filter((x): x is ExamHistoryEntry => Boolean(x && x.id))
    : [];

  const prefsRaw = root.preferences as Record<string, unknown> | undefined;
  const preferences: Partial<StoredPreferences> | undefined = prefsRaw
    ? {
        isArabic: Boolean(prefsRaw.isArabic),
        arabicNumeralStyle:
          prefsRaw.arabicNumeralStyle === ArabicNumeralStyle.EASTERN
            ? ArabicNumeralStyle.EASTERN
            : ArabicNumeralStyle.WESTERN,
        themeMode: Object.values(AppThemeMode).includes(prefsRaw.themeMode as AppThemeMode)
          ? (prefsRaw.themeMode as AppThemeMode)
          : AppThemeMode.LIGHT,
        defaultScoringMode: Object.values(ScoringMode).includes(
          prefsRaw.defaultScoringMode as ScoringMode
        )
          ? (prefsRaw.defaultScoringMode as ScoringMode)
          : ScoringMode.PARTIAL_CREDIT,
        defaultPointsPerQuestion: Number(prefsRaw.defaultPointsPerQuestion ?? 1),
        defaultSchoolName: String(prefsRaw.defaultSchoolName ?? ''),
        defaultSubject: String(prefsRaw.defaultSubject ?? ''),
        defaultCurriculum: String(prefsRaw.defaultCurriculum ?? ''),
        defaultExamTime: String(prefsRaw.defaultExamTime ?? ''),
        examTimePresets: Array.isArray(prefsRaw.examTimePresets)
          ? prefsRaw.examTimePresets.filter((x): x is string => typeof x === 'string')
          : [],
        defaultExamLayout: (prefsRaw.defaultExamLayout as ExamLayoutTemplate | null) ?? null,
        savedLayoutTemplates: Array.isArray(prefsRaw.savedLayoutTemplates)
          ? (prefsRaw.savedLayoutTemplates as ExamLayoutTemplate[])
          : [],
      }
    : undefined;

  return {
    app: 'OptiGrade',
    schemaVersion: 1,
    exportedAtMillis: Number(root.exportedAtMillis ?? now),
    appVersion: String(root.appVersion ?? '1.0'),
    customTypes,
    quizzes,
    schoolClasses,
    rosterStudents,
    scanResults,
    examHistory,
    preferences,
  };
}
