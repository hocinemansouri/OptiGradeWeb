export const CUSTOM_QUESTION_TYPE_PREFIX = 'CUSTOM:';

export enum QuestionType {
  SINGLE_CHOICE = 'SINGLE_CHOICE',
  MULTI_CHOICE_3 = 'MULTI_CHOICE_3',
  MULTI_CHOICE = 'MULTI_CHOICE',
  YES_NO = 'YES_NO',
  TEXT_ANSWER = 'TEXT_ANSWER',
}

export enum ScoringMode {
  ALL_OR_NOTHING = 'ALL_OR_NOTHING',
  PARTIAL_CREDIT = 'PARTIAL_CREDIT',
  PENALTY_WRONG = 'PENALTY_WRONG',
}

export enum ArabicNumeralStyle {
  WESTERN = 'WESTERN',
  EASTERN = 'EASTERN',
}

export enum AppThemeMode {
  LIGHT = 'LIGHT',
  DARK = 'DARK',
  SYSTEM = 'SYSTEM',
}

export enum OmrBoxPlacement {
  TOP_RIGHT = 'TOP_RIGHT',
  TOP_LEFT = 'TOP_LEFT',
  BOTTOM_RIGHT = 'BOTTOM_RIGHT',
  BOTTOM_LEFT = 'BOTTOM_LEFT',
  OFF = 'OFF',
}

export enum ExamLabelZone {
  HEADER_TOP_LEFT = 'HEADER_TOP_LEFT',
  HEADER_TOP_CENTER = 'HEADER_TOP_CENTER',
  HEADER_TOP_RIGHT = 'HEADER_TOP_RIGHT',
  HEADER_MID_LEFT = 'HEADER_MID_LEFT',
  HEADER_MID_CENTER = 'HEADER_MID_CENTER',
  HEADER_MID_RIGHT = 'HEADER_MID_RIGHT',
  HEADER_BOT_LEFT = 'HEADER_BOT_LEFT',
  HEADER_BOT_CENTER = 'HEADER_BOT_CENTER',
  HEADER_BOT_RIGHT = 'HEADER_BOT_RIGHT',
  FOOTER_LEFT = 'FOOTER_LEFT',
  FOOTER_CENTER = 'FOOTER_CENTER',
  FOOTER_RIGHT = 'FOOTER_RIGHT',
  HIDDEN = 'HIDDEN',
}

export enum ExamLabelId {
  SCHOOL_NAME = 'SCHOOL_NAME',
  EXAM_TITLE = 'EXAM_TITLE',
  SUBJECT = 'SUBJECT',
  EXAM_TIME = 'EXAM_TIME',
  TEMPLATE_CODE = 'TEMPLATE_CODE',
  STUDENT_NAME = 'STUDENT_NAME',
  STUDENT_ID = 'STUDENT_ID',
  SCORE_BOX = 'SCORE_BOX',
  PAGE_NUMBER = 'PAGE_NUMBER',
}

export const HEADER_ZONES: ExamLabelZone[] = [
  ExamLabelZone.HEADER_TOP_LEFT,
  ExamLabelZone.HEADER_TOP_CENTER,
  ExamLabelZone.HEADER_TOP_RIGHT,
  ExamLabelZone.HEADER_MID_LEFT,
  ExamLabelZone.HEADER_MID_CENTER,
  ExamLabelZone.HEADER_MID_RIGHT,
  ExamLabelZone.HEADER_BOT_LEFT,
  ExamLabelZone.HEADER_BOT_CENTER,
  ExamLabelZone.HEADER_BOT_RIGHT,
];

export const FOOTER_ZONES: ExamLabelZone[] = [
  ExamLabelZone.FOOTER_LEFT,
  ExamLabelZone.FOOTER_CENTER,
  ExamLabelZone.FOOTER_RIGHT,
];

export interface OmrFieldConfig {
  showSchoolName: boolean;
  showTitle: boolean;
  showCode: boolean;
  showSubject: boolean;
  showCurriculum: boolean;
  showExamTime: boolean;
  showQuestionSummary: boolean;
  showStudentName: boolean;
  showStudentId: boolean;
  showScoreBox: boolean;
  showColumnHeaders: boolean;
  showQuestionNumbers: boolean;
  showBubbleLetters: boolean;
  customTitleLabel: string;
  customNameLabel: string;
  customIdLabel: string;
  customScoreLabel: string;
}

export function defaultOmrFieldConfig(): OmrFieldConfig {
  return {
    showSchoolName: true,
    showTitle: true,
    showCode: true,
    showSubject: true,
    showCurriculum: true,
    showExamTime: true,
    showQuestionSummary: true,
    showStudentName: true,
    showStudentId: true,
    showScoreBox: true,
    showColumnHeaders: true,
    showQuestionNumbers: true,
    showBubbleLetters: true,
    customTitleLabel: '',
    customNameLabel: '',
    customIdLabel: '',
    customScoreLabel: '',
  };
}

export function minimalOmrFieldConfig(existing?: Partial<OmrFieldConfig>): OmrFieldConfig {
  return {
    showSchoolName: false,
    showTitle: false,
    showCode: false,
    showSubject: false,
    showCurriculum: false,
    showExamTime: false,
    showQuestionSummary: false,
    showStudentName: false,
    showStudentId: false,
    showScoreBox: false,
    showColumnHeaders: false,
    showQuestionNumbers: false,
    showBubbleLetters: false,
    customTitleLabel: existing?.customTitleLabel ?? '',
    customNameLabel: existing?.customNameLabel ?? '',
    customIdLabel: existing?.customIdLabel ?? '',
    customScoreLabel: existing?.customScoreLabel ?? '',
  };
}

export function studentLineCount(cfg: OmrFieldConfig): number {
  let c = 0;
  if (cfg.showStudentName || cfg.showStudentId) c += 1;
  if (cfg.showScoreBox) c += 1;
  return c;
}

export function hasAnySubjectBand(cfg: OmrFieldConfig): boolean {
  return cfg.showSubject || cfg.showCurriculum || cfg.showExamTime || cfg.showQuestionSummary;
}

export interface ExamLayoutTemplate {
  id: string;
  name: string;
  examPageCount: number;
  examColumnCount: number;
  omrWidthCm: number;
  omrPlacement: OmrBoxPlacement;
  labelPlacements: Record<ExamLabelId, ExamLabelZone>;
  omrFieldConfig: OmrFieldConfig;
  updatedAtMillis: number;
}

export interface ExamQuestionContent {
  prompt: string;
  optionTexts: Record<string, string>;
}

export interface CustomQuestionType {
  id: string;
  name: string;
  optionLabels: string[];
  allowMultiple: boolean;
  createdAtMillis: number;
}

export interface QuizTemplate {
  id: string;
  title: string;
  schoolName: string;
  subject: string;
  curriculum: string;
  examTime: string;
  questionCount: number;
  choicesPerQuestion: number;
  columnsCount: number;
  scoringMode: ScoringMode;
  pointsPerQuestion: number;
  templateCode: string;
  examPageCount: number;
  examColumnCount: number;
  omrWidthCm: number;
  omrPlacement: OmrBoxPlacement;
  labelPlacements: Record<ExamLabelId, ExamLabelZone>;
  omrFieldConfig: OmrFieldConfig;
  answerKey: Record<string, string[]>;
  questionTypes: Record<string, string>;
  textAnswerKeys: Record<string, string>;
  customTypeDefs: Record<string, CustomQuestionType>;
  questionContents: Record<string, ExamQuestionContent>;
  createdAtMillis: number;
  updatedAtMillis: number;
  studentCount: number;
}

export interface SchoolClass {
  id: string;
  name: string;
  subject: string;
  academicYear: string;
  studentCount: number;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface RosterStudent {
  id: string;
  classId: string;
  className: string;
  fullName: string;
  studentCode: string;
  notes: string;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface ScanResult {
  id: string;
  quizId: string;
  quizTitle: string;
  classId: string;
  className: string;
  studentRosterId: string;
  studentName: string;
  studentCode: string;
  score: number;
  maxScore: number;
  percentage: number;
  correctCount: number;
  partialCount: number;
  wrongCount: number;
  blankCount: number;
  confidence: number;
  answers: Record<string, string[]>;
  textAnswers: Record<string, string>;
  questionScores?: Record<string, number>;
  sheetImageDataUrl: string;
  scannedAtMillis: number;
  createdAtMillis: number;
}

export enum ExamHistoryEventType {
  CREATED = 'CREATED',
  UPDATED = 'UPDATED',
  SINGLE_SCAN = 'SINGLE_SCAN',
  BATCH_SCAN = 'BATCH_SCAN',
  EXPORT_DOCX = 'EXPORT_DOCX',
  EXPORT_PDF = 'EXPORT_PDF',
  EXPORT_OMR = 'EXPORT_OMR',
  VERSIONS_GENERATED = 'VERSIONS_GENERATED',
}

export interface ExamHistoryEntry {
  id: string;
  quizId: string;
  quizTitle: string;
  templateCode: string;
  schoolName: string;
  subject: string;
  className: string;
  eventType: ExamHistoryEventType;
  sheetsProcessed: number;
  meanPercentage: number | null;
  passRate: number | null;
  details: string;
  createdAtMillis: number;
}

export enum BatchItemStatus {
  QUEUED = 'QUEUED',
  PROCESSING = 'PROCESSING',
  READY = 'READY',
  NEEDS_CHECK = 'NEEDS_CHECK',
  FAILED = 'FAILED',
}

export interface QuestionBubbleScore {
  questionNumber: number;
  optionIndex: number;
  letter: string;
  fillScore: number;
  isMarked: boolean;
  isAmbiguous: boolean;
  centerImg: { x: number; y: number };
  radiusPx: number;
}

export enum ScanStatus {
  NO_MARKERS = 'NO_MARKERS',
  PARTIAL_MARKERS = 'PARTIAL_MARKERS',
  LOCKED_AND_GRADED = 'LOCKED_AND_GRADED',
}

export interface SheetCorners {
  topLeft: { x: number; y: number };
  topRight: { x: number; y: number };
  bottomRight: { x: number; y: number };
  bottomLeft: { x: number; y: number };
}

export interface OmrScanOutput {
  status: ScanStatus;
  confidence: number;
  corners: SheetCorners | null;
  candidateMarkers: { x: number; y: number }[];
  detectedAnswers: Record<number, string[]>;
  ambiguousQuestions: number[];
  bubbleEvaluations: QuestionBubbleScore[];
  imageWidth: number;
  imageHeight: number;
}

export interface BatchScanQueueItem {
  id: string;
  quizId: string;
  sequenceNumber: number;
  classId: string;
  className: string;
  studentRosterId: string;
  studentName: string;
  studentCode: string;
  duplicateStudent: boolean;
  assignedByScanOrder: boolean;
  status: BatchItemStatus;
  score: number;
  maxScore: number;
  percentage: number;
  confidence: number;
  editableAnswers: Record<number, string[]>;
  editableTextAnswers: Record<number, string>;
  scanOutput: OmrScanOutput | null;
  rawImageDataUrl: string;
  annotatedImageDataUrl: string;
  thumbnailDataUrl: string;
  croppedTextBoxes: Record<number, string>;
  errorMessage: string | null;
  capturedAtMillis: number;
}

export interface PendingScanReview {
  quiz: QuizTemplate;
  scanOutput: OmrScanOutput;
  editableAnswers: Record<number, string[]>;
  editableTextAnswers: Record<number, string>;
  croppedTextBoxes: Record<number, string>;
  classId: string;
  className: string;
  studentRosterId: string;
  studentName: string;
  studentCode: string;
  previewImageDataUrl: string | null;
  annotatedImageDataUrl: string | null;
  batchItemId: string | null;
}

export interface HostLogEntry {
  id: string;
  method: string;
  path: string;
  client: string;
  statusCode: number;
  timestampMillis: number;
}

export interface HostState {
  isRunning: boolean;
  pinEnabled: boolean;
  pinCode: string;
  requestsServed: number;
  recentLogs: HostLogEntry[];
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'id-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);
}

export function defaultExamLabelPlacements(rtl: boolean = false): Record<ExamLabelId, ExamLabelZone> {
  if (rtl) {
    return {
      [ExamLabelId.SCHOOL_NAME]: ExamLabelZone.HEADER_TOP_RIGHT,
      [ExamLabelId.SCORE_BOX]: ExamLabelZone.HEADER_TOP_LEFT,
      [ExamLabelId.EXAM_TITLE]: ExamLabelZone.HEADER_TOP_CENTER,
      [ExamLabelId.SUBJECT]: ExamLabelZone.HEADER_MID_RIGHT,
      [ExamLabelId.EXAM_TIME]: ExamLabelZone.HEADER_MID_CENTER,
      [ExamLabelId.TEMPLATE_CODE]: ExamLabelZone.HEADER_MID_LEFT,
      [ExamLabelId.STUDENT_NAME]: ExamLabelZone.HEADER_BOT_RIGHT,
      [ExamLabelId.STUDENT_ID]: ExamLabelZone.HEADER_BOT_LEFT,
      [ExamLabelId.PAGE_NUMBER]: ExamLabelZone.FOOTER_CENTER,
    };
  }
  return {
    [ExamLabelId.SCHOOL_NAME]: ExamLabelZone.HEADER_TOP_LEFT,
    [ExamLabelId.EXAM_TITLE]: ExamLabelZone.HEADER_TOP_CENTER,
    [ExamLabelId.SCORE_BOX]: ExamLabelZone.HEADER_TOP_RIGHT,
    [ExamLabelId.SUBJECT]: ExamLabelZone.HEADER_MID_LEFT,
    [ExamLabelId.EXAM_TIME]: ExamLabelZone.HEADER_MID_CENTER,
    [ExamLabelId.TEMPLATE_CODE]: ExamLabelZone.HEADER_MID_RIGHT,
    [ExamLabelId.STUDENT_NAME]: ExamLabelZone.HEADER_BOT_LEFT,
    [ExamLabelId.STUDENT_ID]: ExamLabelZone.HEADER_BOT_RIGHT,
    [ExamLabelId.PAGE_NUMBER]: ExamLabelZone.FOOTER_CENTER,
  };
}

export function sanitizeLabelPlacements(
  raw?: Partial<Record<ExamLabelId, ExamLabelZone>> | null,
  rtl: boolean = false
): Record<ExamLabelId, ExamLabelZone> {
  const defaults = defaultExamLabelPlacements(rtl);
  const out = { ...defaults };
  if (raw) {
    for (const id of Object.values(ExamLabelId)) {
      const z = raw[id];
      if (z && Object.values(ExamLabelZone).includes(z)) {
        out[id] = z;
      }
    }
  }
  return out;
}

export function sanitizeCustomOptions(labels: string[]): string[] {
  const cleaned = Array.from(
    new Set(
      labels
        .map((s) => s.trim().toUpperCase().slice(0, 3))
        .filter((s) => s.length > 0)
    )
  ).slice(0, 6);
  return cleaned.length >= 2 ? cleaned : ['A', 'B', 'C', 'D'];
}

export function questionTypeFromRaw(raw?: string | null): QuestionType {
  switch (raw?.trim().toUpperCase()) {
    case QuestionType.SINGLE_CHOICE:
      return QuestionType.SINGLE_CHOICE;
    case QuestionType.MULTI_CHOICE_3:
      return QuestionType.MULTI_CHOICE_3;
    case QuestionType.MULTI_CHOICE:
    case 'MULTI_CHOICE_4':
      return QuestionType.MULTI_CHOICE;
    case QuestionType.YES_NO:
    case 'TRUE_FALSE':
    case 'YES/NO':
    case 'Y/N':
      return QuestionType.YES_NO;
    case QuestionType.TEXT_ANSWER:
    case 'TEXT':
    case 'SHORT_ANSWER':
      return QuestionType.TEXT_ANSWER;
    default:
      return QuestionType.MULTI_CHOICE;
  }
}

export function isCustomTypeRaw(raw?: string | null): boolean {
  return Boolean(raw && raw.trim().toUpperCase().startsWith(CUSTOM_QUESTION_TYPE_PREFIX));
}

export function customTypeIdFromRaw(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.toUpperCase().startsWith(CUSTOM_QUESTION_TYPE_PREFIX)) return null;
  return trimmed.slice(CUSTOM_QUESTION_TYPE_PREFIX.length);
}

export function getQuizOptionLetters(quiz: Pick<QuizTemplate, 'choicesPerQuestion'>): string[] {
  return ['A', 'B', 'C', 'D', 'E'].slice(0, Math.min(5, Math.max(3, quiz.choicesPerQuestion)));
}

export function getQuizRawTypeFor(quiz: QuizTemplate, questionNumber: number): string {
  return quiz.questionTypes[String(questionNumber)] ?? QuestionType.MULTI_CHOICE;
}

export function getQuizTypeFor(quiz: QuizTemplate, questionNumber: number): QuestionType {
  const raw = getQuizRawTypeFor(quiz, questionNumber);
  if (isCustomTypeRaw(raw)) {
    const cid = customTypeIdFromRaw(raw);
    const def = cid ? quiz.customTypeDefs[cid] : undefined;
    return def?.allowMultiple ? QuestionType.MULTI_CHOICE : QuestionType.SINGLE_CHOICE;
  }
  return questionTypeFromRaw(raw);
}

export function getQuizCustomDefFor(quiz: QuizTemplate, questionNumber: number): CustomQuestionType | undefined {
  const cid = customTypeIdFromRaw(getQuizRawTypeFor(quiz, questionNumber));
  return cid ? quiz.customTypeDefs[cid] : undefined;
}

export function getQuizAllowMultipleFor(quiz: QuizTemplate, questionNumber: number): boolean {
  const custom = getQuizCustomDefFor(quiz, questionNumber);
  if (custom) return custom.allowMultiple;
  const t = getQuizTypeFor(quiz, questionNumber);
  return t === QuestionType.MULTI_CHOICE_3 || t === QuestionType.MULTI_CHOICE;
}

export function getQuizValidOptionsFor(quiz: QuizTemplate, questionNumber: number): string[] {
  const custom = getQuizCustomDefFor(quiz, questionNumber);
  if (custom) return sanitizeCustomOptions(custom.optionLabels);
  switch (getQuizTypeFor(quiz, questionNumber)) {
    case QuestionType.YES_NO:
      return ['Y', 'N'];
    case QuestionType.MULTI_CHOICE_3:
      return ['A', 'B', 'C'];
    case QuestionType.MULTI_CHOICE:
      return ['A', 'B', 'C', 'D'];
    case QuestionType.SINGLE_CHOICE:
      return getQuizOptionLetters(quiz);
    case QuestionType.TEXT_ANSWER:
      return [];
  }
}

export function getQuizAcceptedTextVariants(quiz: QuizTemplate, questionNumber: number): string[] {
  const raw = quiz.textAnswerKeys[String(questionNumber)] ?? '';
  return raw
    .split('|')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function sanitizeQuizQuestionTypes(
  raw: Record<string, string>,
  questionCount: number,
  customTypeDefs: Record<string, CustomQuestionType>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (let q = 1; q <= questionCount; q++) {
    const k = String(q);
    const v = raw[k];
    if (v && isCustomTypeRaw(v)) {
      const cid = customTypeIdFromRaw(v);
      if (cid && customTypeDefs[cid]) {
        out[k] = `${CUSTOM_QUESTION_TYPE_PREFIX}${cid}`;
        continue;
      }
    }
    out[k] = questionTypeFromRaw(v);
  }
  return out;
}

export function sanitizeQuizAnswerKey(
  raw: Record<string, string[]>,
  questionCount: number,
  validOptions: string[],
  questionTypes: Record<string, string>,
  customTypeDefs: Record<string, CustomQuestionType>
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (let q = 1; q <= questionCount; q++) {
    const k = String(q);
    const rawType = questionTypes[k] ?? QuestionType.MULTI_CHOICE;
    let opts = validOptions;
    let allowMult = true;
    if (isCustomTypeRaw(rawType)) {
      const cid = customTypeIdFromRaw(rawType);
      const def = cid ? customTypeDefs[cid] : undefined;
      if (def) {
        opts = sanitizeCustomOptions(def.optionLabels);
        allowMult = def.allowMultiple;
      }
    } else {
      const qt = questionTypeFromRaw(rawType);
      if (qt === QuestionType.TEXT_ANSWER) {
        out[k] = [];
        continue;
      }
      if (qt === QuestionType.YES_NO) {
        opts = ['Y', 'N'];
        allowMult = false;
      } else if (qt === QuestionType.MULTI_CHOICE_3) {
        opts = ['A', 'B', 'C'];
        allowMult = true;
      } else if (qt === QuestionType.MULTI_CHOICE) {
        opts = ['A', 'B', 'C', 'D'];
        allowMult = true;
      } else {
        opts = validOptions;
        allowMult = false;
      }
    }
    const rawEntry: unknown = raw[k];
    const normalizedArr = Array.isArray(rawEntry)
      ? rawEntry.map((o) => String(o ?? '').trim().toUpperCase())
      : typeof rawEntry === 'string'
      ? rawEntry.split(/[,|;\s]+/).map((o) => o.trim().toUpperCase())
      : [];
    const filtered = normalizedArr.filter((o) => opts.includes(o));
    out[k] = allowMult ? Array.from(new Set(filtered)).sort() : filtered.slice(0, 1);
  }
  return out;
}

export function sanitizeQuizTextAnswerKeys(
  raw: Record<string, string>,
  questionCount: number,
  questionTypes: Record<string, string>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (let q = 1; q <= questionCount; q++) {
    const k = String(q);
    if (questionTypeFromRaw(questionTypes[k]) === QuestionType.TEXT_ANSWER) {
      const val = (raw[k] ?? '').trim();
      if (val) out[k] = val;
    }
  }
  return out;
}

export function sanitizeQuizQuestionContents(
  raw: Record<string, ExamQuestionContent>,
  questionCount: number
): Record<string, ExamQuestionContent> {
  const out: Record<string, ExamQuestionContent> = {};
  for (let q = 1; q <= questionCount; q++) {
    const k = String(q);
    const item = raw[k];
    if (!item) continue;
    const prompt = (item.prompt ?? '').trim();
    const cleanedOpts: Record<string, string> = {};
    for (const [ok, ov] of Object.entries(item.optionTexts ?? {})) {
      const t = ov.trim();
      if (t) cleanedOpts[ok] = t;
    }
    if (prompt || Object.keys(cleanedOpts).length > 0) {
      out[k] = { prompt, optionTexts: cleanedOpts };
    }
  }
  return out;
}

export function sanitizeQuizCustomTypeDefs(
  rawDefs: Record<string, CustomQuestionType>,
  questionTypes: Record<string, string>
): Record<string, CustomQuestionType> {
  const usedIds = new Set(
    Object.values(questionTypes)
      .map((t) => customTypeIdFromRaw(t))
      .filter((x): x is string => Boolean(x))
  );
  const out: Record<string, CustomQuestionType> = {};
  for (const id of usedIds) {
    const def = rawDefs[id];
    if (def) {
      out[id] = {
        ...def,
        optionLabels: sanitizeCustomOptions(def.optionLabels),
      };
    }
  }
  return out;
}

export function computeQuizMaxScore(quiz: QuizTemplate): number {
  const raw = Math.round(quiz.questionCount * quiz.pointsPerQuestion * 100) / 100;
  return Math.max(0.25, raw);
}

export function getUnkeyedQuestions(quiz: QuizTemplate): number[] {
  const missing: number[] = [];
  for (let q = 1; q <= quiz.questionCount; q++) {
    const k = String(q);
    if (getQuizTypeFor(quiz, q) === QuestionType.TEXT_ANSWER) {
      if (!(quiz.textAnswerKeys[k] ?? '').trim()) missing.push(q);
    } else {
      const ans = quiz.answerKey[k] ?? [];
      if (ans.length === 0) missing.push(q);
    }
  }
  return missing;
}

export function hasMultiAnswerQuestions(quiz: QuizTemplate): boolean {
  for (let q = 1; q <= quiz.questionCount; q++) {
    if (getQuizAllowMultipleFor(quiz, q)) return true;
  }
  return false;
}

export function hasMixedQuestionTypes(quiz: QuizTemplate): boolean {
  const seen = new Set<string>();
  for (let q = 1; q <= quiz.questionCount; q++) {
    seen.add(getQuizRawTypeFor(quiz, q));
    if (seen.size > 1) return true;
  }
  return false;
}

export function countWrittenQuestions(quiz: QuizTemplate): number {
  let c = 0;
  for (let q = 1; q <= quiz.questionCount; q++) {
    const content = quiz.questionContents[String(q)];
    if (content && content.prompt.trim().length > 0) c++;
  }
  return c;
}

export function createBlankQuiz(overrides: Partial<QuizTemplate> = {}): QuizTemplate {
  const now = Date.now();
  const questionCount = overrides.questionCount ?? 20;
  const qTypes: Record<string, string> = {};
  for (let q = 1; q <= questionCount; q++) {
    qTypes[String(q)] = QuestionType.MULTI_CHOICE;
  }
  const codeNum = Math.floor(1000 + Math.random() * 9000);
  return {
    id: overrides.id ?? newId(),
    title: overrides.title ?? '',
    schoolName: overrides.schoolName ?? '',
    subject: overrides.subject ?? '',
    curriculum: overrides.curriculum ?? '',
    examTime: overrides.examTime ?? '1 hour',
    questionCount,
    choicesPerQuestion: overrides.choicesPerQuestion ?? 4,
    columnsCount: overrides.columnsCount ?? (questionCount <= 15 ? 1 : questionCount <= 40 ? 2 : 3),
    scoringMode: overrides.scoringMode ?? ScoringMode.PARTIAL_CREDIT,
    pointsPerQuestion: overrides.pointsPerQuestion ?? 1.0,
    templateCode: overrides.templateCode ?? `QG-${codeNum}`,
    examPageCount: overrides.examPageCount ?? 0,
    examColumnCount: overrides.examColumnCount ?? 2,
    omrWidthCm: overrides.omrWidthCm ?? 8.5,
    omrPlacement: overrides.omrPlacement ?? OmrBoxPlacement.TOP_RIGHT,
    labelPlacements: overrides.labelPlacements ?? defaultExamLabelPlacements(false),
    omrFieldConfig: overrides.omrFieldConfig ?? defaultOmrFieldConfig(),
    answerKey: overrides.answerKey ?? {},
    questionTypes: overrides.questionTypes ?? qTypes,
    textAnswerKeys: overrides.textAnswerKeys ?? {},
    customTypeDefs: overrides.customTypeDefs ?? {},
    questionContents: overrides.questionContents ?? {},
    createdAtMillis: overrides.createdAtMillis ?? now,
    updatedAtMillis: overrides.updatedAtMillis ?? now,
    studentCount: overrides.studentCount ?? 0,
  };
}
