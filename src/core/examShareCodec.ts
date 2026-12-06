import pako from 'pako';
import QRCode from 'qrcode';
import {
  CustomQuestionType,
  ExamLabelId,
  ExamLabelZone,
  ExamQuestionContent,
  OmrFieldConfig,
  OmrBoxPlacement,
  QuestionType,
  QuizTemplate,
  ScoringMode,
  createBlankQuiz,
  defaultExamLabelPlacements,
  defaultOmrFieldConfig,
  getQuizOptionLetters,
  newId,
  sanitizeCustomOptions,
  sanitizeLabelPlacements,
  sanitizeQuizAnswerKey,
  sanitizeQuizCustomTypeDefs,
  sanitizeQuizQuestionContents,
  sanitizeQuizQuestionTypes,
  sanitizeQuizTextAnswerKeys,
} from '../types/models';
import { getSiblingVersions, getVersionLetter } from './gradingSafeguards';

// ---------------------------------------------------------------------------
// Base45 (RFC 9285)
// ---------------------------------------------------------------------------

const BASE45_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

export function base45Encode(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  while (i + 1 < bytes.length) {
    const n = bytes[i] * 256 + bytes[i + 1];
    out +=
      BASE45_ALPHABET[n % 45] +
      BASE45_ALPHABET[Math.floor(n / 45) % 45] +
      BASE45_ALPHABET[Math.floor(n / 2025)];
    i += 2;
  }
  if (i < bytes.length) {
    const n = bytes[i];
    out += BASE45_ALPHABET[n % 45] + BASE45_ALPHABET[Math.floor(n / 45)];
  }
  return out;
}

export function base45Decode(text: string): Uint8Array | null {
  if (text.length % 3 === 1) return null;
  const out: number[] = [];
  for (let i = 0; i < text.length; ) {
    const c = BASE45_ALPHABET.indexOf(text[i]);
    const d = BASE45_ALPHABET.indexOf(text[i + 1]);
    if (c < 0 || d < 0) return null;
    if (i + 2 < text.length) {
      const e = BASE45_ALPHABET.indexOf(text[i + 2]);
      if (e < 0) return null;
      const n = c + d * 45 + e * 2025;
      if (n > 0xffff) return null;
      out.push(n >> 8, n & 0xff);
      i += 3;
    } else {
      const n = c + d * 45;
      if (n > 0xff) return null;
      out.push(n);
      i += 2;
    }
  }
  return new Uint8Array(out);
}

// ---------------------------------------------------------------------------
// Shared Exam Result & Sanitization
// ---------------------------------------------------------------------------

export enum SharedExamError {
  NOT_AN_EXAM = 'NOT_AN_EXAM',
  NEWER_VERSION = 'NEWER_VERSION',
  TOO_LARGE = 'TOO_LARGE',
  TOO_MANY_EXAMS = 'TOO_MANY_EXAMS',
  DAMAGED = 'DAMAGED',
}

export type SharedExamResult =
  | { ok: true; exams: QuizTemplate[] }
  | { ok: false; error: SharedExamError };

export const SHARED_EXAM_KIND = 'optigrade-exam';
export const SHARED_EXAM_VERSION = 1;
export const SHARED_EXAM_MAX_BYTES = 1_048_576;
export const SHARED_EXAM_MAX_EXAMS = 26;
export const QR_PREFIX = 'OG1:';
export const QR_MAX_CHARS = 970;

const SAFE_ID_REGEX = /^[A-Za-z0-9-]{1,64}$/;

function parseJsonValue(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch {
    return undefined;
  }
}

function asObjectRecord(raw: unknown): Record<string, unknown> | undefined {
  const parsed = parseJsonValue(raw);
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    return parsed as Record<string, unknown>;
  }
  return undefined;
}

function normalizeCustomTypeDefsInput(rawVal: unknown): Record<string, CustomQuestionType> {
  const parsed = parseJsonValue(rawVal);
  const out: Record<string, CustomQuestionType> = {};
  if (!parsed || typeof parsed !== 'object') return out;

  const entries: [string, unknown][] = Array.isArray(parsed)
    ? parsed.map((item, idx) => {
        const rec = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return [String(rec.id ?? `ct_${idx}`), item];
      })
    : Object.entries(parsed as Record<string, unknown>);

  for (const [key, val] of entries) {
    if (!val || typeof val !== 'object') continue;
    const d = val as Record<string, unknown>;
    const id = typeof d.id === 'string' && d.id.trim() ? d.id.trim() : key;
    if (!id) continue;
    const rawLabels = parseJsonValue(d.optionLabels ?? d.options ?? d.labels ?? d.optionLabelsJson);
    const optionLabels = Array.isArray(rawLabels)
      ? rawLabels.map((x) => String(x ?? '').trim()).filter(Boolean)
      : typeof rawLabels === 'string'
      ? rawLabels
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean)
      : [];
    out[id] = {
      id,
      name: typeof d.name === 'string' && d.name.trim() ? d.name.trim() : 'Custom',
      optionLabels: sanitizeCustomOptions(optionLabels),
      allowMultiple: typeof d.allowMultiple === 'boolean' ? d.allowMultiple : true,
      createdAtMillis: typeof d.createdAtMillis === 'number' ? d.createdAtMillis : Date.now(),
    };
  }
  return out;
}

function normalizeQuestionTypesInput(rawVal: unknown): Record<string, string> {
  const parsed = parseJsonValue(rawVal);
  const out: Record<string, string> = {};
  if (!parsed || typeof parsed !== 'object') return out;
  if (Array.isArray(parsed)) {
    parsed.forEach((v, idx) => {
      if (typeof v === 'string') out[String(idx + 1)] = v;
    });
    return out;
  }
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v === 'string') out[String(k)] = v;
  }
  return out;
}

function normalizeAnswerKeyInput(rawVal: unknown): Record<string, string[]> {
  const parsed = parseJsonValue(rawVal);
  const out: Record<string, string[]> = {};
  if (!parsed || typeof parsed !== 'object') return out;
  if (Array.isArray(parsed)) {
    parsed.forEach((v, idx) => {
      const arr = Array.isArray(v)
        ? v.map((x) => String(x ?? '').trim().toUpperCase()).filter(Boolean)
        : typeof v === 'string'
        ? v
            .split(/[,|;\s]+/)
            .map((x) => x.trim().toUpperCase())
            .filter(Boolean)
        : [];
      out[String(idx + 1)] = arr;
    });
    return out;
  }
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (Array.isArray(v)) {
      out[String(k)] = v.map((x) => String(x ?? '').trim().toUpperCase()).filter(Boolean);
    } else if (typeof v === 'string') {
      out[String(k)] = v
        .split(/[,|;\s]+/)
        .map((x) => x.trim().toUpperCase())
        .filter(Boolean);
    }
  }
  return out;
}

function normalizeTextAnswerKeysInput(rawVal: unknown): Record<string, string> {
  const parsed = parseJsonValue(rawVal);
  const out: Record<string, string> = {};
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out;
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v === 'string') out[String(k)] = v;
    else if (typeof v === 'number') out[String(k)] = String(v);
  }
  return out;
}

function normalizeQuestionContentsInput(rawVal: unknown): Record<string, ExamQuestionContent> {
  const parsed = parseJsonValue(rawVal);
  const out: Record<string, ExamQuestionContent> = {};
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out;
  const fallbackLetters = ['A', 'B', 'C', 'D', 'E', 'F'];

  for (const [k, rawItem] of Object.entries(parsed as Record<string, unknown>)) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue;
    const item = rawItem as Record<string, unknown>;
    const promptRaw = item.prompt ?? item.question ?? item.questionText ?? item.text ?? '';
    const prompt = typeof promptRaw === 'string' ? promptRaw : String(promptRaw ?? '');

    const rawOpts = parseJsonValue(item.optionTexts ?? item.options ?? item.choices);
    const optionTexts: Record<string, string> = {};
    if (Array.isArray(rawOpts)) {
      rawOpts.forEach((v, idx) => {
        const letter = fallbackLetters[idx];
        const text = typeof v === 'string' ? v : String(v ?? '');
        if (letter && text.trim()) optionTexts[letter] = text;
      });
    } else if (rawOpts && typeof rawOpts === 'object') {
      for (const [ok, ov] of Object.entries(rawOpts as Record<string, unknown>)) {
        const keyTrim = ok.trim();
        const normKey = /^[a-f]$/i.test(keyTrim) ? keyTrim.toUpperCase() : keyTrim;
        const text = typeof ov === 'string' ? ov : String(ov ?? '');
        if (normKey && text.trim()) optionTexts[normKey] = text;
      }
    }

    if (prompt.trim() || Object.keys(optionTexts).length > 0) {
      out[String(k)] = { prompt, optionTexts };
    }
  }
  return out;
}

export function sanitizeIncomingQuiz(raw: Partial<QuizTemplate> | Record<string, unknown>): QuizTemplate | null {
  const r = raw as Record<string, unknown>;
  const title = (typeof r.title === 'string' ? r.title : '').trim().slice(0, 100);
  if (!title) return null;
  const pts = Number(r.pointsPerQuestion ?? 1);
  const omrW = Number(r.omrWidthCm ?? 8.5);
  if (!Number.isFinite(pts) || !Number.isFinite(omrW)) return null;

  const qCount = Math.min(60, Math.max(1, Math.round(Number(r.questionCount ?? 20))));
  const choices = Math.min(5, Math.max(3, Math.round(Number(r.choicesPerQuestion ?? 4))));
  const cols = Math.min(3, Math.max(1, Math.round(Number(r.columnsCount ?? 2))));

  const customTypeDefsRaw = normalizeCustomTypeDefsInput(r.customTypeDefsJson ?? r.customTypeDefs);
  const questionTypesRaw = normalizeQuestionTypesInput(r.questionTypesJson ?? r.questionTypes);
  const questionTypes = sanitizeQuizQuestionTypes(questionTypesRaw, qCount, customTypeDefsRaw);
  const defs = sanitizeQuizCustomTypeDefs(customTypeDefsRaw, questionTypes);

  const answerKeyRaw = normalizeAnswerKeyInput(r.answerKeyJson ?? r.answerKey);
  const answerKey = sanitizeQuizAnswerKey(
    answerKeyRaw,
    qCount,
    getQuizOptionLetters({ choicesPerQuestion: choices }),
    questionTypes,
    defs
  );

  const textAnswerKeysRaw = normalizeTextAnswerKeysInput(r.textAnswerKeysJson ?? r.textAnswerKeys);
  const textAnswerKeys = sanitizeQuizTextAnswerKeys(textAnswerKeysRaw, qCount, questionTypes);

  const questionContentsRaw = normalizeQuestionContentsInput(
    r.questionContentsJson ?? r.questionContents
  );
  const questionContents = sanitizeQuizQuestionContents(questionContentsRaw, qCount);

  const labelPlacementsRaw = asObjectRecord(r.labelPlacementsJson ?? r.labelPlacements) as
    | Partial<Record<ExamLabelId, ExamLabelZone>>
    | undefined;
  const labelPlacements = sanitizeLabelPlacements(labelPlacementsRaw ?? defaultExamLabelPlacements(false));

  const omrFieldCfgRaw = asObjectRecord(r.omrFieldConfig ?? r.omrFieldConfigJson);
  const omrFieldConfig: OmrFieldConfig = defaultOmrFieldConfig();
  if (omrFieldCfgRaw) {
    (Object.keys(omrFieldConfig) as (keyof OmrFieldConfig)[]).forEach((key) => {
      const val = omrFieldCfgRaw[key];
      if (typeof omrFieldConfig[key] === 'boolean' && typeof val === 'boolean') {
        (omrFieldConfig as unknown as Record<string, unknown>)[key] = val;
      } else if (typeof omrFieldConfig[key] === 'string' && typeof val === 'string') {
        (omrFieldConfig as unknown as Record<string, unknown>)[key] = val;
      }
    });
  }

  const rawId = typeof r.id === 'string' ? r.id.trim() : '';
  const idStr = rawId && SAFE_ID_REGEX.test(rawId) ? rawId : newId();

  return createBlankQuiz({
    id: idStr,
    title,
    schoolName: typeof r.schoolName === 'string' ? r.schoolName : '',
    subject: typeof r.subject === 'string' ? r.subject : '',
    curriculum: typeof r.curriculum === 'string' ? r.curriculum : '',
    examTime: typeof r.examTime === 'string' && r.examTime.trim() ? r.examTime : '1 hour',
    templateCode: typeof r.templateCode === 'string' && r.templateCode.trim() ? r.templateCode : undefined,
    questionCount: qCount,
    choicesPerQuestion: choices,
    columnsCount: cols,
    scoringMode: Object.values(ScoringMode).includes(r.scoringMode as ScoringMode)
      ? (r.scoringMode as ScoringMode)
      : ScoringMode.PARTIAL_CREDIT,
    pointsPerQuestion: Math.min(100, Math.max(0.25, pts)),
    examPageCount: Math.max(0, Math.round(Number(r.examPageCount ?? 0) || 0)),
    examColumnCount: Math.min(3, Math.max(1, Math.round(Number(r.examColumnCount ?? 2) || 2))),
    omrWidthCm: Math.min(9.5, Math.max(8.0, omrW)),
    omrPlacement: Object.values(OmrBoxPlacement).includes(r.omrPlacement as OmrBoxPlacement)
      ? (r.omrPlacement as OmrBoxPlacement)
      : OmrBoxPlacement.TOP_RIGHT,
    omrFieldConfig,
    questionTypes,
    customTypeDefs: defs,
    answerKey,
    textAnswerKeys,
    questionContents,
    labelPlacements,
    studentCount: 0,
  });
}

// ---------------------------------------------------------------------------
// .optigrade File Codec (100% compatible with Android QuizJsonCodec)
// ---------------------------------------------------------------------------

export function encodeSharedExamFile(exams: QuizTemplate[]): string {
  const serialized = exams.map((q) => ({
    id: q.id,
    title: q.title,
    schoolName: q.schoolName,
    subject: q.subject,
    curriculum: q.curriculum,
    examTime: q.examTime,
    questionCount: q.questionCount,
    choicesPerQuestion: q.choicesPerQuestion,
    columnsCount: q.columnsCount,
    scoringMode: q.scoringMode,
    pointsPerQuestion: q.pointsPerQuestion,
    templateCode: q.templateCode,
    answerKeyJson: JSON.stringify(q.answerKey),
    questionTypesJson: JSON.stringify(q.questionTypes),
    textAnswerKeysJson: JSON.stringify(q.textAnswerKeys),
    customTypeDefsJson: JSON.stringify(q.customTypeDefs),
    questionContentsJson: JSON.stringify(q.questionContents),
    examPageCount: q.examPageCount,
    examColumnCount: q.examColumnCount,
    labelPlacementsJson: JSON.stringify(q.labelPlacements),
    omrWidthCm: q.omrWidthCm,
    omrPlacement: q.omrPlacement,
    omrFieldConfig: q.omrFieldConfig,
  }));
  return JSON.stringify({
    kind: SHARED_EXAM_KIND,
    v: SHARED_EXAM_VERSION,
    exams: serialized,
  });
}

export function sharedExamFileName(quiz: QuizTemplate): string {
  const clean = (raw: string) =>
    raw
      .replace(/[/\\:*?"<>|\s\x00-\x1f]/g, ' ')
      .trim()
      .replace(/ +/g, '_')
      .replace(/^[._]+|[._]+$/g, '');
  const base = clean(quiz.title) || `exam_${clean(quiz.templateCode) || 'exam'}`;
  return `${base.slice(0, 80)}.optigrade`;
}

export function decodeSharedExamFile(rawText: string): SharedExamResult {
  const cleanedText = rawText.replace(/^\uFEFF/, '').trim();
  const encoder = new TextEncoder();
  if (encoder.encode(cleanedText).length > SHARED_EXAM_MAX_BYTES) {
    return { ok: false, error: SharedExamError.TOO_LARGE };
  }
  const unreadable = cleanedText.includes(SHARED_EXAM_KIND)
    ? SharedExamError.DAMAGED
    : SharedExamError.NOT_AN_EXAM;

  let root: Record<string, unknown>;
  try {
    const parsed = JSON.parse(cleanedText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: unreadable };
    }
    root = parsed as Record<string, unknown>;
  } catch {
    return { ok: false, error: unreadable };
  }

  if (root.kind !== SHARED_EXAM_KIND) return { ok: false, error: SharedExamError.NOT_AN_EXAM };
  const version = typeof root.v === 'number' ? root.v : 0;
  if (version > SHARED_EXAM_VERSION) return { ok: false, error: SharedExamError.NEWER_VERSION };
  if (version < 1) return { ok: false, error: SharedExamError.DAMAGED };
  if (!Array.isArray(root.exams) || root.exams.length === 0) {
    return { ok: false, error: SharedExamError.DAMAGED };
  }
  if (root.exams.length > SHARED_EXAM_MAX_EXAMS) {
    return { ok: false, error: SharedExamError.TOO_MANY_EXAMS };
  }

  const exams: QuizTemplate[] = [];
  for (const item of root.exams) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: SharedExamError.DAMAGED };
    }
    const clean = sanitizeIncomingQuiz(item as Record<string, unknown>);
    if (!clean) return { ok: false, error: SharedExamError.DAMAGED };
    exams.push(clean);
  }
  return { ok: true, exams };
}

// ---------------------------------------------------------------------------
// Compact OG1 QR Payload Codec
// ---------------------------------------------------------------------------

export function encodeExamQrPayload(quiz: QuizTemplate): string | null {
  const qCount = Math.min(60, Math.max(1, quiz.questionCount));
  const types = sanitizeQuizQuestionTypes(quiz.questionTypes, qCount, quiz.customTypeDefs);
  const defs = sanitizeQuizCustomTypeDefs(quiz.customTypeDefs, types);
  const key = sanitizeQuizAnswerKey(
    quiz.answerKey,
    qCount,
    getQuizOptionLetters(quiz),
    types,
    defs
  );
  const texts = sanitizeQuizTextAnswerKeys(quiz.textAnswerKeys, qCount, types);

  const o: Record<string, unknown> = {
    v: 1,
    i: quiz.id,
  };
  if (quiz.title) o.t = quiz.title;
  if (quiz.subject) o.s = quiz.subject;
  if (quiz.schoolName) o.sn = quiz.schoolName;
  if (quiz.examTime) o.et = quiz.examTime;
  if (quiz.templateCode) o.c = quiz.templateCode;
  o.n = qCount;
  o.ch = quiz.choicesPerQuestion;
  o.co = quiz.columnsCount;
  o.m = quiz.scoringMode;
  if (quiz.pointsPerQuestion !== 1.0) o.p = quiz.pointsPerQuestion;
  if (quiz.omrWidthCm !== 8.5) o.w = Number(quiz.omrWidthCm.toFixed(2));
  o.k = Array.from({ length: qCount }, (_, idx) => key[String(idx + 1)] ?? []);

  const defaultType = QuestionType.MULTI_CHOICE;
  const typeList = Array.from({ length: qCount }, (_, idx) => types[String(idx + 1)] ?? defaultType);
  if (typeList.some((t) => t !== defaultType)) o.ty = typeList;
  if (Object.keys(texts).length > 0) o.tx = texts;
  if (Object.keys(defs).length > 0) {
    const cd: Record<string, unknown> = {};
    for (const [id, d] of Object.entries(defs)) {
      cd[id] = {
        n: d.name,
        o: sanitizeCustomOptions(d.optionLabels),
        mu: d.allowMultiple,
      };
    }
    o.cd = cd;
  }

  const baseCfg = defaultOmrFieldConfig();
  const changed: Partial<OmrFieldConfig> = {};
  (Object.keys(baseCfg) as (keyof OmrFieldConfig)[]).forEach((k) => {
    if (quiz.omrFieldConfig[k] !== baseCfg[k]) {
      (changed as Record<string, unknown>)[k] = quiz.omrFieldConfig[k];
    }
  });
  if (Object.keys(changed).length > 0) o.f = changed;

  const deflated = pako.deflateRaw(new TextEncoder().encode(JSON.stringify(o)), { level: 9 });
  const text = QR_PREFIX + base45Encode(deflated);
  return text.length <= QR_MAX_CHARS ? text : null;
}

export function isExamQrCode(text: string): boolean {
  return text.startsWith(QR_PREFIX);
}

export function decodeExamQrPayload(text: string): SharedExamResult {
  if (!isExamQrCode(text)) return { ok: false, error: SharedExamError.NOT_AN_EXAM };
  const packed = base45Decode(text.slice(QR_PREFIX.length));
  if (!packed) return { ok: false, error: SharedExamError.DAMAGED };

  let jsonText: string;
  try {
    const inflated = pako.inflateRaw(packed);
    if (inflated.length > 262_144) return { ok: false, error: SharedExamError.DAMAGED };
    jsonText = new TextDecoder().decode(inflated);
  } catch {
    return { ok: false, error: SharedExamError.DAMAGED };
  }

  let o: Record<string, unknown>;
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: SharedExamError.DAMAGED };
    }
    o = parsed as Record<string, unknown>;
  } catch {
    return { ok: false, error: SharedExamError.DAMAGED };
  }

  const v = typeof o.v === 'number' ? o.v : 0;
  if (v > 1) return { ok: false, error: SharedExamError.NEWER_VERSION };
  if (v < 1) return { ok: false, error: SharedExamError.DAMAGED };

  const qCount = Math.min(60, Math.max(1, Number(o.n ?? 20)));
  const answers: Record<string, string[]> = {};
  if (Array.isArray(o.k)) {
    for (let i = 0; i < Math.min(o.k.length, qCount); i++) {
      const inner = o.k[i];
      if (Array.isArray(inner)) {
        answers[String(i + 1)] = inner
          .slice(0, 8)
          .filter((x): x is string => typeof x === 'string')
          .map((x) => x.trim().toUpperCase());
      } else if (typeof inner === 'string') {
        answers[String(i + 1)] = inner
          .split('')
          .map((x) => x.trim().toUpperCase())
          .filter(Boolean)
          .slice(0, 8);
      }
    }
  }
  const types: Record<string, string> = {};
  if (Array.isArray(o.ty)) {
    for (let i = 0; i < Math.min(o.ty.length, qCount); i++) {
      if (typeof o.ty[i] === 'string') types[String(i + 1)] = o.ty[i].slice(0, 60);
    }
  }
  const texts: Record<string, string> = {};
  if (o.tx && typeof o.tx === 'object' && !Array.isArray(o.tx)) {
    for (const [k, val] of Object.entries(o.tx as Record<string, unknown>)) {
      if (typeof val === 'string') texts[k] = val;
    }
  }
  const defs: Record<string, CustomQuestionType> = {};
  if (o.cd && typeof o.cd === 'object' && !Array.isArray(o.cd)) {
    for (const [id, rawDef] of Object.entries(o.cd as Record<string, unknown>)) {
      if (!rawDef || typeof rawDef !== 'object') continue;
      const d = rawDef as Record<string, unknown>;
      defs[id] = {
        id,
        name: typeof d.n === 'string' ? d.n : 'Custom',
        optionLabels: Array.isArray(d.o)
          ? d.o.slice(0, 10).filter((x): x is string => typeof x === 'string')
          : [],
        allowMultiple: typeof d.mu === 'boolean' ? d.mu : true,
        createdAtMillis: Date.now(),
      };
    }
  }

  const fPatch =
    o.f && typeof o.f === 'object' && !Array.isArray(o.f)
      ? (o.f as Partial<OmrFieldConfig>)
      : {};

  const clean = sanitizeIncomingQuiz({
    id: typeof o.i === 'string' ? o.i : '',
    title: typeof o.t === 'string' ? o.t : '',
    schoolName: typeof o.sn === 'string' ? o.sn : '',
    subject: typeof o.s === 'string' ? o.s : '',
    examTime: typeof o.et === 'string' ? o.et : '',
    templateCode: typeof o.c === 'string' ? o.c : '',
    questionCount: qCount,
    choicesPerQuestion: Number(o.ch ?? 4),
    columnsCount: Number(o.co ?? 2),
    scoringMode: (o.m as ScoringMode) ?? ScoringMode.PARTIAL_CREDIT,
    pointsPerQuestion: Number(o.p ?? 1),
    omrWidthCm: Number(o.w ?? 8.5),
    answerKey: answers,
    questionTypes: types,
    textAnswerKeys: texts,
    customTypeDefs: defs,
    omrFieldConfig: { ...defaultOmrFieldConfig(), ...fPatch },
  });

  if (!clean) return { ok: false, error: SharedExamError.DAMAGED };
  return { ok: true, exams: [clean] };
}

export async function generateQrCodeDataUrl(payload: string, widthPx = 560): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: widthPx,
    margin: 2,
    errorCorrectionLevel: 'L',
    color: { dark: '#000000', light: '#FFFFFF' },
  });
}

// ---------------------------------------------------------------------------
// Share Planner
// ---------------------------------------------------------------------------

export enum ExamImportChoice {
  REPLACE = 'REPLACE',
  KEEP_BOTH = 'KEEP_BOTH',
}

export function versionsForQuiz(quiz: QuizTemplate, all: QuizTemplate[]): QuizTemplate[] {
  return [quiz, ...getSiblingVersions(quiz, all)].sort((a, b) =>
    (getVersionLetter(a) ?? '').localeCompare(getVersionLetter(b) ?? '')
  );
}

export function findAlreadyHereExams(
  incoming: QuizTemplate[],
  existing: QuizTemplate[]
): QuizTemplate[] {
  const ids = new Set(existing.map((e) => e.id));
  return incoming.filter((e) => ids.has(e.id));
}

export function resolveImportedExams(
  incoming: QuizTemplate[],
  existingIds: Set<string>,
  choice: ExamImportChoice
): QuizTemplate[] {
  if (choice === ExamImportChoice.REPLACE) return incoming;
  return incoming.map((q) => (existingIds.has(q.id) ? { ...q, id: newId() } : q));
}

export function keepExistingPaperLayout(
  incoming: QuizTemplate,
  existing: QuizTemplate
): QuizTemplate {
  return {
    ...incoming,
    questionContents: existing.questionContents,
    curriculum: existing.curriculum,
    labelPlacements: existing.labelPlacements,
    examPageCount: existing.examPageCount,
    examColumnCount: existing.examColumnCount,
    omrPlacement: existing.omrPlacement,
  };
}
