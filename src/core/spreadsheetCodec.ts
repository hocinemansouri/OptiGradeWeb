import * as XLSX from 'xlsx';
import {
  CUSTOM_QUESTION_TYPE_PREFIX,
  CustomQuestionType,
  ExamQuestionContent,
  QuestionType,
  QuizTemplate,
  RosterStudent,
  getQuizCustomDefFor,
  getQuizOptionLetters,
  getQuizRawTypeFor,
  getQuizTypeFor,
  getQuizValidOptionsFor,
  newId,
  sanitizeCustomOptions,
  sanitizeQuizAnswerKey,
  sanitizeQuizCustomTypeDefs,
  sanitizeQuizQuestionContents,
  sanitizeQuizQuestionTypes,
  sanitizeQuizTextAnswerKeys,
} from '../types/models';

export interface ImportedExamResult {
  updatedQuiz: QuizTemplate;
  importedCount: number;
  writtenPromptCount: number;
  textQuestionCount: number;
  multiAnswerCount: number;
  warnings: string[];
}

export interface ParsedRosterPreview {
  entries: RosterStudent[];
  detectedClassNames: string[];
  hasExplicitClassColumn: boolean;
  warnings: string[];
}

const EXAM_HEADERS = [
  'Q#',
  'Type',
  'Question',
  'Option A',
  'Option B',
  'Option C',
  'Option D',
  'Option E',
  'Option F',
  'Correct Answer',
];

function escapeCsvCell(value: string): string {
  return value.includes(',') || value.includes('"') || value.includes('\n') || value.includes(';')
    ? `"${value.replace(/"/g, '""')}"`
    : value;
}

function buildExamExportRows(quiz: QuizTemplate): string[][] {
  const qCount = Math.min(60, Math.max(1, quiz.questionCount));
  const optLetters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const rows: string[][] = [];

  for (let q = 1; q <= qCount; q++) {
    const k = String(q);
    const qType = getQuizTypeFor(quiz, q);
    const custom = getQuizCustomDefFor(quiz, q);
    const validOpts = getQuizValidOptionsFor(quiz, q);
    const content = quiz.questionContents[k];
    const typeStr = custom?.name ?? qType;
    const ansStr =
      qType === QuestionType.TEXT_ANSWER
        ? quiz.textAnswerKeys[k] ?? ''
        : (quiz.answerKey[k] ?? []).join(',');

    const optValues = optLetters.map((letter, idx) => {
      if (qType === QuestionType.TEXT_ANSWER || qType === QuestionType.YES_NO) return '';
      const direct = content?.optionTexts[letter] ?? '';
      if (direct) return direct;
      const customLbl = validOpts[idx];
      return customLbl ? content?.optionTexts[customLbl] ?? '' : '';
    });

    rows.push([
      String(q),
      typeStr,
      content?.prompt ?? '',
      optValues[0],
      optValues[1],
      optValues[2],
      optValues[3],
      optValues[4],
      optValues[5],
      ansStr,
    ]);
  }
  return rows;
}

export function renderExamTemplateCsvString(quiz: QuizTemplate): string {
  const rows = buildExamExportRows(quiz);
  const lines = [
    EXAM_HEADERS.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  return '\uFEFF' + lines.join('\n');
}

export function renderExamTemplateXlsxBlob(quiz: QuizTemplate): Blob {
  const sheet1Data = [EXAM_HEADERS, ...buildExamExportRows(quiz)];
  const sheet2Data: string[][] = [
    ['Field / Column', "AI & Teacher Guide (Keep Sheet 1 'ExamQuestions' headers exact)"],
    ['Q#', 'Question number 1 to 60. Leave sequential (1, 2, 3...).'],
    [
      'Type',
      'Allowed values: SINGLE_CHOICE, MULTI_CHOICE_3, MULTI_CHOICE, YES_NO, TEXT_ANSWER.',
    ],
    ['Question', 'Full question text in English, Arabic, or any language.'],
    ['Option A .. Option D', 'Answer option texts for choice questions. Leave blank for YES_NO and TEXT_ANSWER.'],
    ['Option E, Option F', 'Optional extra options for 5- or 6-option questions.'],
    [
      'Correct Answer',
      'SINGLE_CHOICE: letter e.g. B | MULTI_CHOICE: comma-separated e.g. A,C | YES_NO: Y or N | TEXT_ANSWER: accepted text (multiple separated by |).',
    ],
    [
      'Example Row 1 (Single)',
      '1 | SINGLE_CHOICE | What is the powerhouse of the cell? | Nucleus | Mitochondria | Ribosome | Golgi | | | B',
    ],
    ['Example Row 2 (Multi)', '2 | MULTI_CHOICE | Select prime numbers: | 2 | 4 | 5 | 9 | | | A,C'],
  ];

  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.aoa_to_sheet(sheet1Data);
  ws1['!cols'] = [
    { wch: 7 },
    { wch: 18 },
    { wch: 44 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 18 },
    { wch: 18 },
    { wch: 20 },
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(sheet2Data);
  ws2['!cols'] = [{ wch: 22 }, { wch: 72 }];
  XLSX.utils.book_append_sheet(wb, ws1, 'ExamQuestions');
  XLSX.utils.book_append_sheet(wb, ws2, 'Instructions');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function buildAiPromptTemplate(params: {
  quiz: QuizTemplate;
  isArabic?: boolean;
  fallbackSubject?: string;
  fallbackCurriculum?: string;
  fallbackSchoolName?: string;
  fallbackExamTime?: string;
}): string {
  const {
    quiz,
    isArabic = false,
    fallbackSubject = '',
    fallbackCurriculum = '',
    fallbackSchoolName = '',
    fallbackExamTime = '',
  } = params;
  const sampleCsv = renderExamTemplateCsvString(quiz).replace(/^\uFEFF/, '').trimEnd();
  const qCount = Math.min(60, Math.max(1, quiz.questionCount));
  const resolvedSubject =
    quiz.subject.trim() ||
    fallbackSubject.trim() ||
    quiz.title.trim() ||
    (isArabic ? 'المادة الدراسية المحددة' : 'the target subject');
  const resolvedCurriculum = quiz.curriculum.trim() || fallbackCurriculum.trim();
  const resolvedSchool = quiz.schoolName.trim() || fallbackSchoolName.trim();
  const resolvedTime = quiz.examTime.trim() || fallbackExamTime.trim();
  const choiceLimit = Math.min(5, Math.max(3, quiz.choicesPerQuestion));
  const validLetterRange = ['A', 'B', 'C', 'D', 'E'].slice(0, choiceLimit).join(', ');

  const allowedTypesList = [
    'SINGLE_CHOICE',
    'MULTI_CHOICE_3',
    'MULTI_CHOICE',
    'YES_NO',
    'TEXT_ANSWER',
    ...Object.values(quiz.customTypeDefs).map(
      (c) => `CUSTOM:${c.id} (${c.name}: ${sanitizeCustomOptions(c.optionLabels).join('/')})`
    ),
  ];

  const counts: Record<string, number> = {};
  for (let q = 1; q <= qCount; q++) {
    const raw = getQuizRawTypeFor(quiz, q);
    counts[raw] = (counts[raw] ?? 0) + 1;
  }
  const activeTypeBreakdown = Object.entries(counts)
    .map(([k, v]) => `${k} x${v}`)
    .join(', ');

  if (isArabic) {
    const curriculumLine = resolvedCurriculum
      ? `- المنهج الدراسي المعتمد: ${resolvedCurriculum} (التزم حرفياً بمفردات هذا المنهج ومستواه التعليمي ومصطلحاته المعتمدة)`
      : `- المنهج الدراسي: اتبع المنهج التعليمي القياسي المناسب لمادة (${resolvedSubject})`;
    const metaLines = [
      `- عنوان الاختبار: ${quiz.title || resolvedSubject} (${quiz.templateCode})`,
      `- المادة الدراسية: ${resolvedSubject}`,
      curriculumLine,
      resolvedSchool ? `- المؤسسة / المدرسة: ${resolvedSchool}` : '',
      resolvedTime ? `- مدة الاختبار: ${resolvedTime}` : '',
      `- عدد الأسئلة المطلوب بدقة: ${qCount} سؤال (من 1 إلى ${qCount})`,
      `- النقاط: ${quiz.pointsPerQuestion} نقطة/سؤال • نظام التصحيح: ${quiz.scoringMode}`,
      `- توزيع الأنواع في القالب: ${activeTypeBreakdown}`,
    ]
      .filter(Boolean)
      .join('\n');

    return `أنشئ أسئلة اختبار متكاملة واحترافية وفق المعطيات التالية بدقة، واملأ جدول القالب وأعده كملف Excel (.xlsx) أو CSV (.csv) بنفس أسماء الأعمدة العشرة تماماً:

بيانات الاختبار والمنهج:
${metaLines}

قواعد الأعمدة:
- Q#: رقم السؤال بالتسلسل من 1 إلى ${qCount}
- Type: القيم المسموحة: ${allowedTypesList.join(' | ')}
- Question: نص السؤال كاملاً وبصياغة علمية واضحة متوافقة مع المنهج
- Option A .. Option F: نصوص الخيارات (خيارات SINGLE_CHOICE المتاحة حالياً: ${validLetterRange}؛ اترك E و F فارغين للأسئلة ذات 3 أو 4 خيارات، واترك كل الخيارات فارغة لأسئلة YES_NO و TEXT_ANSWER)
- Correct Answer: حرف الإجابة الصحيحة (مثال B) أو أحرف مفصولة بفاصلة للاختيار المتعدد (مثال A,C)، أو Y/N لأسئلة نعم/لا، أو الإجابة النصية المقبولة لأسئلة TEXT_ANSWER.

القالب الحالي:
${sampleCsv}`;
  }

  const curriculumLine = resolvedCurriculum
    ? `- Educational Curriculum: ${resolvedCurriculum} (strictly follow this syllabus, grade level, learning objectives, and official terminology)`
    : `- Educational Curriculum: Align questions with the standard academic curriculum for ${resolvedSubject}`;
  const metaLines = [
    `- Exam Title: ${quiz.title || resolvedSubject} (${quiz.templateCode})`,
    `- Subject: ${resolvedSubject}`,
    curriculumLine,
    resolvedSchool ? `- School / Institution: ${resolvedSchool}` : '',
    resolvedTime ? `- Exam Duration: ${resolvedTime}` : '',
    `- Exact Question Count: ${qCount} questions (1 to ${qCount})`,
    `- Scoring: ${quiz.pointsPerQuestion} pts/question • Rule: ${quiz.scoringMode}`,
    `- Question Types in Template: ${activeTypeBreakdown}`,
  ]
    .filter(Boolean)
    .join('\n');

  return `Generate complete, well-structured exam questions following the specification below, and return a filled Excel (.xlsx) or CSV (.csv) file preserving the exact 10 columns:

Exam & Curriculum Specification:
${metaLines}

Column Rules:
- Q#: sequential question number (1 to ${qCount})
- Type: allowed values: ${allowedTypesList.join(' | ')}
- Question: full question prompt aligned with the subject & curriculum above
- Option A .. Option F: option texts (SINGLE_CHOICE uses ${validLetterRange}; leave Option E and F blank for 3- or 4-option questions; leave all options blank for YES_NO and TEXT_ANSWER)
- Correct Answer: letter (e.g. B), comma-separated letters for multi-answer (e.g. A,C), Y or N for YES_NO, or accepted text for TEXT_ANSWER.

Current template:
${sampleCsv}`;
}

function splitAnswerTokens(raw: string): string[] {
  if (!raw.trim()) return [];
  const arMap: Record<string, string> = {
    أ: 'A',
    ا: 'A',
    آ: 'A',
    إ: 'A',
    ب: 'B',
    ج: 'C',
    د: 'D',
    هـ: 'E',
    ه: 'E',
    و: 'F',
  };
  const numMap: Record<string, string> = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', '5': 'E', '6': 'F' };
  const out: string[] = [];
  for (const part of raw.split(/[,|;/\n]/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (/^option\s+/i.test(trimmed)) {
      out.push(trimmed.slice(7).trim().toUpperCase());
    } else if (arMap[trimmed]) {
      out.push(arMap[trimmed]);
    } else if (numMap[trimmed]) {
      out.push(numMap[trimmed]);
    } else if (trimmed.length >= 2 && trimmed.length <= 6 && /^[A-Fa-f]+$/.test(trimmed)) {
      for (const ch of trimmed.toUpperCase()) out.push(ch);
    } else {
      out.push(trimmed.toUpperCase());
    }
  }
  return out.filter(Boolean);
}

function parseYesNoAnswer(raw: string): string | null {
  const n = raw.trim().toLowerCase();
  if (['n', 'no', 'false', 'f', '0', 'لا', 'خطأ', 'خطا', 'b'].includes(n)) return 'N';
  if (['y', 'yes', 'true', 't', '1', 'نعم', 'صح', 'صحيح', 'a'].includes(n)) return 'Y';
  return null;
}

function parseChoiceAnswerTokens(
  rawAnswer: string,
  validOptions: string[],
  optValues: Record<string, string>
): string[] {
  const validSet = new Set(validOptions);
  const tokens = Array.from(
    new Set(splitAnswerTokens(rawAnswer).filter((t) => validSet.has(t)))
  ).sort();
  if (tokens.length > 0) return tokens;
  const trimmed = rawAnswer.trim().toLowerCase();
  if (trimmed) {
    for (const letter of validOptions) {
      if ((optValues[letter] ?? '').trim().toLowerCase() === trimmed) return [letter];
    }
  }
  return [];
}

function resolveImportedType(
  rawType: string,
  optValues: Record<string, string>,
  rawAnswer: string,
  customTypes: Map<string, CustomQuestionType>
): string {
  const norm = rawType.trim().toUpperCase().replace(/-/g, '_').replace(/\s+/g, '_');
  if (norm) {
    if (rawType.trim().toUpperCase().startsWith(CUSTOM_QUESTION_TYPE_PREFIX)) {
      const cid = rawType.trim().split(':')[1];
      if (cid && customTypes.has(cid)) return `${CUSTOM_QUESTION_TYPE_PREFIX}${cid}`;
    }
    for (const ct of customTypes.values()) {
      if (ct.name.toLowerCase() === rawType.trim().toLowerCase()) {
        return `${CUSTOM_QUESTION_TYPE_PREFIX}${ct.id}`;
      }
    }
    if (['SINGLE_CHOICE', 'SINGLE', 'SC', 'MC', 'MCQ', 'MULTIPLE_CHOICE_SINGLE', 'CHOICE', 'اختيار', 'اختيار_واحد'].includes(norm)) {
      return QuestionType.SINGLE_CHOICE;
    }
    if (['MULTI_CHOICE_3', 'M3', 'MULTI3', 'MULTI_(3)', 'MULTIPLE_3', '3_OPTIONS', 'متعدد_3', 'متعدد_(3)'].includes(norm)) {
      return QuestionType.MULTI_CHOICE_3;
    }
    if (['MULTI_CHOICE', 'MULTI_CHOICE_4', 'M4', 'MULTI', 'MULTI4', 'MULTI_(4)', 'MULTIPLE', 'MULTIPLE_CHOICE', 'MCQ_MULTI', 'متعدد', 'متعدد_4', 'متعدد_(4)'].includes(norm)) {
      return QuestionType.MULTI_CHOICE;
    }
    if (['YES_NO', 'Y/N', 'YN', 'YES/NO', 'TRUE_FALSE', 'TRUE/FALSE', 'T/F', 'TF', 'BOOLEAN', 'نعم/لا', 'صح/خطأ', 'نعم_لا', 'صح_خطأ'].includes(norm)) {
      return QuestionType.YES_NO;
    }
    if (['TEXT_ANSWER', 'TEXT', 'TXT', 'SHORT_ANSWER', 'OPEN', 'WRITTEN', 'ESSAY', 'FILL_IN_THE_BLANK', 'نصي', 'مقالي', 'إجابة_نصية'].includes(norm)) {
      return QuestionType.TEXT_ANSWER;
    }
  }

  const hasAnyOpt = Object.values(optValues).some((v) => v.trim().length > 0);
  const ansUpper = rawAnswer.trim().toUpperCase();
  if (!hasAnyOpt && ['Y', 'N', 'YES', 'NO', 'TRUE', 'FALSE', 'T', 'F', 'نعم', 'لا', 'صح', 'خطأ'].includes(ansUpper)) {
    return QuestionType.YES_NO;
  }
  const optA = (optValues.A ?? '').trim().toLowerCase();
  const optB = (optValues.B ?? '').trim().toLowerCase();
  if (
    ['yes', 'true', 'نعم', 'صح'].includes(optA) &&
    ['no', 'false', 'لا', 'خطأ'].includes(optB) &&
    !(optValues.C ?? '').trim() &&
    !(optValues.D ?? '').trim()
  ) {
    return QuestionType.YES_NO;
  }
  const ansTokens = splitAnswerTokens(rawAnswer);
  if (!hasAnyOpt && rawAnswer.trim() && ansTokens.every((t) => !['A', 'B', 'C', 'D', 'E', 'F'].includes(t))) {
    return QuestionType.TEXT_ANSWER;
  }
  if ((optValues.C ?? '').trim() && !(optValues.D ?? '').trim() && !(optValues.E ?? '').trim()) {
    return QuestionType.MULTI_CHOICE_3;
  }
  if (ansTokens.length > 1) return QuestionType.MULTI_CHOICE;
  return QuestionType.SINGLE_CHOICE;
}

export function parseExamSpreadsheetBuffer(
  buffer: ArrayBuffer,
  currentQuiz: QuizTemplate,
  availableCustomTypes: CustomQuestionType[] = []
): ImportedExamResult {
  const wb = XLSX.read(buffer, { type: 'array' });
  const preferredSheetName =
    wb.SheetNames.find(
      (n) => n.toLowerCase() === 'examquestions' || n.toLowerCase().includes('question')
    ) ??
    wb.SheetNames.find((n) => !n.toLowerCase().includes('instruction')) ??
    wb.SheetNames[0];
  if (!preferredSheetName) throw new Error('No worksheet found in spreadsheet');

  const rawRows = (
    XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[preferredSheetName], { header: 1, defval: '' }) ??
    []
  )
    .map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '')) : []))
    .filter((r) => r.some((c) => c.trim().length > 0));

  if (rawRows.length === 0) throw new Error('Spreadsheet has no rows');

  let bestScore = -1;
  let colMap = {
    headerRowIndex: -1,
    qNumCol: 0 as number | null,
    typeCol: 1 as number | null,
    questionCol: 2 as number | null,
    optionCols: { A: 3, B: 4, C: 5, D: 6, E: 7, F: 8 } as Record<string, number>,
    answerCol: 9 as number | null,
  };

  for (let i = 0; i < Math.min(rawRows.length, 6); i++) {
    const row = rawRows[i];
    let qNumCol: number | null = null;
    let typeCol: number | null = null;
    let questionCol: number | null = null;
    const optCols: Record<string, number> = {};
    let answerCol: number | null = null;
    let score = 0;

    row.forEach((rawHdr, colIdx) => {
      const h = rawHdr.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
      if (!h) return;
      if (qNumCol === null && ['q#', 'q', 'no', 'no.', '#', 'num', 'number', 'question #', 'question number', 'رقم', 'رقم السؤال'].includes(h)) {
        qNumCol = colIdx;
        score += 2;
      } else if (typeCol === null && ['type', 'qtype', 'question type', 'نوع', 'نوع السؤال'].includes(h)) {
        typeCol = colIdx;
        score += 2;
      } else if (questionCol === null && ['question', 'prompt', 'question text', 'stem', 'text', 'السؤال', 'نص السؤال'].includes(h)) {
        questionCol = colIdx;
        score += 3;
      } else if (answerCol === null && ['correct answer', 'correct', 'answer', 'right answer', 'answer key', 'key', 'correct option', 'الإجابة', 'الإجابة الصحيحة', 'الجواب'].includes(h)) {
        answerCol = colIdx;
        score += 3;
      } else if (['option a', 'opt a', 'choice a', 'a', 'خيار أ', 'أ', 'ا'].includes(h) && optCols.A === undefined) {
        optCols.A = colIdx;
        score += 2;
      } else if (['option b', 'opt b', 'choice b', 'b', 'خيار ب', 'ب'].includes(h) && optCols.B === undefined) {
        optCols.B = colIdx;
        score += 2;
      } else if (['option c', 'opt c', 'choice c', 'c', 'خيار ج', 'ج'].includes(h) && optCols.C === undefined) {
        optCols.C = colIdx;
        score += 2;
      } else if (['option d', 'opt d', 'choice d', 'd', 'خيار د', 'د'].includes(h) && optCols.D === undefined) {
        optCols.D = colIdx;
        score += 2;
      } else if (['option e', 'opt e', 'choice e', 'e', 'خيار ه', 'ه', 'هـ'].includes(h) && optCols.E === undefined) {
        optCols.E = colIdx;
        score += 1;
      } else if (['option f', 'opt f', 'choice f', 'f', 'خيار و', 'و'].includes(h) && optCols.F === undefined) {
        optCols.F = colIdx;
        score += 1;
      }
    });

    if (score > bestScore && score >= 4) {
      bestScore = score;
      colMap = {
        headerRowIndex: i,
        qNumCol,
        typeCol,
        questionCol,
        optionCols: optCols,
        answerCol,
      };
    }
  }

  const dataRows = rawRows.slice(colMap.headerRowIndex + 1);
  if (dataRows.length === 0) throw new Error('No question rows found below header');

  const mergedCustom = new Map<string, CustomQuestionType>();
  Object.entries(currentQuiz.customTypeDefs).forEach(([k, v]) => mergedCustom.set(k, v));
  availableCustomTypes.forEach((ct) => mergedCustom.set(ct.id, ct));

  const nextTypes: Record<string, string> = {};
  const nextKey: Record<string, string[]> = {};
  const nextTextKeys: Record<string, string> = {};
  const nextContents: Record<string, ExamQuestionContent> = {};
  const warnings: string[] = [];

  let maxObservedChoices = Math.min(5, Math.max(3, currentQuiz.choicesPerQuestion));
  let importedCount = 0;
  let writtenPromptCount = 0;
  let textQuestionCount = 0;
  let multiAnswerCount = 0;
  let autoSeqNum = 0;

  for (const row of dataRows) {
    const cell = (idx: number | null) =>
      idx !== null && idx >= 0 && idx < row.length ? row[idx].trim() : '';

    const rawQNum = cell(colMap.qNumCol);
    const digitsOnly = rawQNum.replace(/\D/g, '');
    const parsedQNum = digitsOnly ? parseInt(digitsOnly, 10) : null;
    const promptText = cell(colMap.questionCol);
    const rawType = cell(colMap.typeCol);
    const rawAnswer = cell(colMap.answerCol);
    const optValues: Record<string, string> = {};
    for (const [l, idx] of Object.entries(colMap.optionCols)) {
      optValues[l] = cell(idx);
    }

    const hasContent =
      promptText.length > 0 ||
      rawAnswer.length > 0 ||
      Object.values(optValues).some((v) => v.length > 0);
    if (!hasContent) continue;

    autoSeqNum++;
    const qNum = Math.min(60, Math.max(1, parsedQNum || autoSeqNum));
    const nonBlankLetters = Object.entries(optValues)
      .filter(([, v]) => v.length > 0)
      .map(([k]) => k);
    const maxOptIdx = Math.max(
      0,
      ...nonBlankLetters.map((l) => l.charCodeAt(0) - 65 + 1)
    );

    const buildOptsMap = (letters: string[]) => {
      const m: Record<string, string> = {};
      for (const l of letters) {
        const t = (optValues[l] ?? '').trim();
        if (t) m[l] = t.slice(0, 200);
      }
      return m;
    };

    const resolvedRaw = resolveImportedType(rawType, optValues, rawAnswer, mergedCustom);
    const qKey = String(qNum);

    if (resolvedRaw.startsWith(CUSTOM_QUESTION_TYPE_PREFIX)) {
      const cid = resolvedRaw.slice(CUSTOM_QUESTION_TYPE_PREFIX.length);
      const def = mergedCustom.get(cid);
      const opts = def ? sanitizeCustomOptions(def.optionLabels) : ['A', 'B', 'C', 'D'];
      nextTypes[qKey] = resolvedRaw;
      const parsed = parseChoiceAnswerTokens(rawAnswer, opts, optValues);
      const finalAns = def && !def.allowMultiple ? parsed.slice(0, 1) : parsed;
      nextKey[qKey] = finalAns;
      if (finalAns.length > 1) multiAnswerCount++;
      const cleanOpts = buildOptsMap(opts);
      if (promptText || Object.keys(cleanOpts).length > 0) {
        nextContents[qKey] = { prompt: promptText.slice(0, 600), optionTexts: cleanOpts };
        if (promptText) writtenPromptCount++;
      }
    } else {
      let qType = resolvedRaw as QuestionType;
      if (maxOptIdx === 5 && qType !== QuestionType.TEXT_ANSWER && qType !== QuestionType.YES_NO) {
        maxObservedChoices = 5;
        if (qType === QuestionType.MULTI_CHOICE) qType = QuestionType.SINGLE_CHOICE;
      } else if (maxOptIdx >= 6 && qType !== QuestionType.TEXT_ANSWER && qType !== QuestionType.YES_NO) {
        const c6Id = 'imported_6opt';
        const c6: CustomQuestionType = mergedCustom.get(c6Id) ?? {
          id: c6Id,
          name: 'Multi (6)',
          optionLabels: ['A', 'B', 'C', 'D', 'E', 'F'],
          allowMultiple: true,
          createdAtMillis: Date.now(),
        };
        mergedCustom.set(c6Id, c6);
        nextTypes[qKey] = `${CUSTOM_QUESTION_TYPE_PREFIX}${c6Id}`;
        const parsed = parseChoiceAnswerTokens(rawAnswer, c6.optionLabels, optValues);
        nextKey[qKey] = parsed;
        if (parsed.length > 1) multiAnswerCount++;
        const cleanOpts = buildOptsMap(c6.optionLabels);
        if (promptText || Object.keys(cleanOpts).length > 0) {
          nextContents[qKey] = { prompt: promptText.slice(0, 600), optionTexts: cleanOpts };
          if (promptText) writtenPromptCount++;
        }
        importedCount++;
        continue;
      }

      if (qType === QuestionType.TEXT_ANSWER) {
        nextTypes[qKey] = QuestionType.TEXT_ANSWER;
        nextKey[qKey] = [];
        if (rawAnswer) nextTextKeys[qKey] = rawAnswer.slice(0, 180);
        if (promptText) {
          nextContents[qKey] = { prompt: promptText.slice(0, 600), optionTexts: {} };
          writtenPromptCount++;
        }
        textQuestionCount++;
      } else if (qType === QuestionType.YES_NO) {
        nextTypes[qKey] = QuestionType.YES_NO;
        const yn = parseYesNoAnswer(rawAnswer);
        if (!yn && rawAnswer) warnings.push(`Q${qNum}: unrecognized answer '${rawAnswer}', left unset`);
        nextKey[qKey] = yn ? [yn] : [];
        if (promptText) {
          nextContents[qKey] = { prompt: promptText.slice(0, 600), optionTexts: {} };
          writtenPromptCount++;
        }
      } else if (qType === QuestionType.MULTI_CHOICE_3 || qType === QuestionType.MULTI_CHOICE) {
        const opts = qType === QuestionType.MULTI_CHOICE_3 ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];
        nextTypes[qKey] = qType;
        const parsed = parseChoiceAnswerTokens(rawAnswer, opts, optValues);
        if (parsed.length === 0 && rawAnswer) warnings.push(`Q${qNum}: unrecognized answer '${rawAnswer}'`);
        nextKey[qKey] = parsed;
        if (parsed.length > 1) multiAnswerCount++;
        const cleanOpts = buildOptsMap(opts);
        if (promptText || Object.keys(cleanOpts).length > 0) {
          nextContents[qKey] = { prompt: promptText.slice(0, 600), optionTexts: cleanOpts };
          if (promptText) writtenPromptCount++;
        }
      } else {
        const scCount = Math.min(5, Math.max(3, Math.max(maxObservedChoices, maxOptIdx)));
        maxObservedChoices = scCount;
        const opts = ['A', 'B', 'C', 'D', 'E'].slice(0, scCount);
        const parsed = parseChoiceAnswerTokens(rawAnswer, opts, optValues);
        if (parsed.length > 1 && scCount <= 4) {
          nextTypes[qKey] = scCount === 3 ? QuestionType.MULTI_CHOICE_3 : QuestionType.MULTI_CHOICE;
          nextKey[qKey] = parsed;
          multiAnswerCount++;
        } else {
          nextTypes[qKey] = QuestionType.SINGLE_CHOICE;
          nextKey[qKey] = parsed.slice(0, 1);
        }
        if (parsed.length === 0 && rawAnswer) warnings.push(`Q${qNum}: unrecognized answer '${rawAnswer}'`);
        const cleanOpts = buildOptsMap(opts);
        if (promptText || Object.keys(cleanOpts).length > 0) {
          nextContents[qKey] = { prompt: promptText.slice(0, 600), optionTexts: cleanOpts };
          if (promptText) writtenPromptCount++;
        }
      }
    }
    importedCount++;
  }

  if (importedCount === 0) throw new Error('No valid questions found in spreadsheet');

  const maxParsedQ = Math.max(
    importedCount,
    ...Object.keys(nextTypes).map((k) => parseInt(k, 10) || 1)
  );
  const finalCount = Math.min(60, Math.max(1, maxParsedQ));
  for (let q = 1; q <= finalCount; q++) {
    const k = String(q);
    if (!nextTypes[k]) {
      nextTypes[k] = currentQuiz.questionTypes[k] ?? QuestionType.MULTI_CHOICE;
      nextKey[k] = currentQuiz.answerKey[k] ?? [];
    }
  }

  const customObj: Record<string, CustomQuestionType> = {};
  mergedCustom.forEach((v, k) => {
    customObj[k] = v;
  });

  const cleanedTypes = sanitizeQuizQuestionTypes(nextTypes, finalCount, customObj);
  const cleanedCustom = sanitizeQuizCustomTypeDefs(customObj, cleanedTypes);
  const cleanedKey = sanitizeQuizAnswerKey(
    nextKey,
    finalCount,
    getQuizOptionLetters({ choicesPerQuestion: maxObservedChoices }),
    cleanedTypes,
    cleanedCustom
  );
  const cleanedText = sanitizeQuizTextAnswerKeys(nextTextKeys, finalCount, cleanedTypes);
  const cleanedContents = sanitizeQuizQuestionContents(nextContents, finalCount);
  const recCols = finalCount <= 15 ? 1 : finalCount <= 40 ? 2 : 3;

  return {
    updatedQuiz: {
      ...currentQuiz,
      questionCount: finalCount,
      choicesPerQuestion: maxObservedChoices,
      columnsCount: recCols,
      questionTypes: cleanedTypes,
      answerKey: cleanedKey,
      textAnswerKeys: cleanedText,
      customTypeDefs: cleanedCustom,
      questionContents: cleanedContents,
      updatedAtMillis: Date.now(),
    },
    importedCount,
    writtenPromptCount,
    textQuestionCount,
    multiAnswerCount,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Student Roster Spreadsheet Codec
// ---------------------------------------------------------------------------

const ROSTER_HEADERS = ['Class', 'Student ID', 'Full Name', 'Notes'];
const SAMPLE_ROSTER_ROWS = [
  ['Grade 10-A', '1001', 'Amina Benali', ''],
  ['Grade 10-A', '1002', 'Youssef Mansouri', ''],
  ['Grade 10-B', '1003', 'Nadia Khelifi', ''],
  ['Grade 10-B', '1004', 'Omar Haddad', ''],
];

export function renderRosterTemplateCsvString(): string {
  const lines = [
    ROSTER_HEADERS.map(escapeCsvCell).join(','),
    ...SAMPLE_ROSTER_ROWS.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  return '\uFEFF' + lines.join('\n');
}

export function renderRosterTemplateXlsxBlob(): Blob {
  const sheet1 = [ROSTER_HEADERS, ...SAMPLE_ROSTER_ROWS];
  const sheet2 = [
    ['Column', 'How to prepare your Classes & Students Excel file'],
    [
      'Class',
      'Class, section, or group name (e.g. Grade 10-A, 1AS-2). You can also organize classes on separate Excel sheet tabs.',
    ],
    ['Student ID', 'Optional student code, matricule, or seat number (e.g. 2026-01).'],
    ['Full Name', 'Required student full name (or use separate First Name and Last Name columns).'],
    ['Notes', 'Optional note for the teacher.'],
    [
      'Multilingual Headers',
      'Supports English (Class, Student ID, Full Name), Arabic (القسم، الرقم، الاسم واللقب), and French (Classe, Matricule, Nom, Prenom).',
    ],
  ];

  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.aoa_to_sheet(sheet1);
  ws1['!cols'] = [{ wch: 20 }, { wch: 18 }, { wch: 34 }, { wch: 26 }];
  const ws2 = XLSX.utils.aoa_to_sheet(sheet2);
  ws2['!cols'] = [{ wch: 22 }, { wch: 74 }];
  XLSX.utils.book_append_sheet(wb, ws1, 'StudentsRoster');
  XLSX.utils.book_append_sheet(wb, ws2, 'Instructions');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function isGenericRosterSheetName(name: string): boolean {
  const l = name.trim().toLowerCase();
  return (
    /^(sheet|feuil|hoja|ورقة)\s*\d*$/.test(l) ||
    ['studentsroster', 'students', 'roster', 'list'].includes(l)
  );
}

export function parseRosterSpreadsheetBuffer(
  buffer: ArrayBuffer,
  fallbackClassName: string = 'Class A'
): ParsedRosterPreview {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetNames = wb.SheetNames.filter(
    (n) =>
      !n.toLowerCase().includes('instruction') &&
      !n.toLowerCase().includes('guide') &&
      !n.includes('تعليمات')
  );
  if (sheetNames.length === 0) throw new Error('No roster worksheet found in file');

  const normHdr = (raw: string) =>
    raw.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  const isClassH = (h: string) =>
    [
      'class',
      'class name',
      'classroom',
      'section',
      'group',
      'grp',
      'grade',
      'classe',
      'groupe',
      'القسم',
      'الصف',
      'الفوج',
      'الشعبة',
      'المستوى',
      'اسم القسم',
    ].includes(h);
  const isIdH = (h: string) =>
    [
      'id',
      'student id',
      'student code',
      'code',
      'matricule',
      'number',
      'no',
      'num',
      'seat',
      'roll',
      'roll no',
      'n°',
      'الرقم',
      'رقم التسجيل',
      'المعرف',
      'الرمز',
      'الرقم التسلسلي',
      'رقم الطالب',
    ].includes(h);
  const isFirstH = (h: string) =>
    ['first name', 'firstname', 'given name', 'prenom', 'prénom', 'الاسم الشخصي'].includes(h);
  const isLastH = (h: string) =>
    ['last name', 'lastname', 'surname', 'family name', 'nom', 'اللقب', 'اسم العائلة'].includes(h);
  const isFullH = (h: string) =>
    [
      'name',
      'full name',
      'fullname',
      'student',
      'student name',
      'nom complet',
      'nom et prenom',
      'nom et prénom',
      'eleve',
      'élève',
      'etudiant',
      'étudiant',
      'الاسم',
      'الاسم الكامل',
      'الاسم واللقب',
      'اسم الطالب',
      'الطالب',
      'التلميذ',
      'اللقب والاسم',
    ].includes(h) ||
    h.includes('student name') ||
    h.includes('full name');
  const isNotesH = (h: string) =>
    ['notes', 'note', 'remark', 'remarks', 'comment', 'ملاحظات', 'ملاحظة'].includes(h);

  const allEntries: RosterStudent[] = [];
  let anyExplicitClass = false;
  const now = Date.now();

  for (const sName of sheetNames) {
    const rows = (
      XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sName], { header: 1, defval: '' }) ?? []
    )
      .map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '')) : []))
      .filter((r) => r.some((c) => c.trim().length > 0));
    if (rows.length === 0) continue;

    let mapping = {
      headerRowIndex: -1,
      classCol: null as number | null,
      idCol: null as number | null,
      fullNameCol: 0 as number | null,
      firstNameCol: null as number | null,
      lastNameCol: null as number | null,
      notesCol: null as number | null,
    };

    let matchedHeader = false;
    for (let rIdx = 0; rIdx < Math.min(6, rows.length); rIdx++) {
      const row = rows[rIdx];
      let classCol: number | null = null;
      let idCol: number | null = null;
      let fullNameCol: number | null = null;
      let firstNameCol: number | null = null;
      let lastNameCol: number | null = null;
      let notesCol: number | null = null;

      row.forEach((cell, idx) => {
        const n = normHdr(cell);
        if (!n) return;
        if (classCol === null && isClassH(n)) classCol = idx;
        else if (idCol === null && isIdH(n)) idCol = idx;
        else if (firstNameCol === null && isFirstH(n)) firstNameCol = idx;
        else if (lastNameCol === null && isLastH(n)) lastNameCol = idx;
        else if (fullNameCol === null && isFullH(n)) fullNameCol = idx;
        else if (notesCol === null && isNotesH(n)) notesCol = idx;
      });

      if (lastNameCol !== null && firstNameCol === null && fullNameCol !== null) {
        const fh = normHdr(row[fullNameCol]);
        if (fh === 'الاسم' || fh === 'name') {
          firstNameCol = fullNameCol;
          fullNameCol = null;
        }
      }
      if (fullNameCol !== null || firstNameCol !== null || lastNameCol !== null) {
        mapping = {
          headerRowIndex: rIdx,
          classCol,
          idCol,
          fullNameCol,
          firstNameCol,
          lastNameCol,
          notesCol,
        };
        matchedHeader = true;
        break;
      }
    }

    if (!matchedHeader) {
      const maxCols = Math.max(1, ...rows.map((r) => r.length));
      if (maxCols >= 3) {
        mapping = {
          headerRowIndex: -1,
          classCol: 0,
          idCol: 1,
          fullNameCol: 2,
          firstNameCol: null,
          lastNameCol: null,
          notesCol: maxCols >= 4 ? 3 : null,
        };
      } else if (maxCols === 2) {
        mapping = {
          headerRowIndex: -1,
          classCol: null,
          idCol: 0,
          fullNameCol: 1,
          firstNameCol: null,
          lastNameCol: null,
          notesCol: null,
        };
      }
    }

    if (mapping.classCol !== null) anyExplicitClass = true;
    const sheetFallback =
      sName.trim() && !isGenericRosterSheetName(sName)
        ? (anyExplicitClass = true, sName.trim())
        : fallbackClassName.trim() || 'Class A';

    const startIdx = mapping.headerRowIndex >= 0 ? mapping.headerRowIndex + 1 : 0;
    for (let r = startIdx; r < rows.length; r++) {
      const row = rows[r];
      const direct = mapping.fullNameCol !== null ? (row[mapping.fullNameCol] ?? '').trim() : '';
      const first = mapping.firstNameCol !== null ? (row[mapping.firstNameCol] ?? '').trim() : '';
      const last = mapping.lastNameCol !== null ? (row[mapping.lastNameCol] ?? '').trim() : '';
      const fullName = direct || [first, last].filter(Boolean).join(' ');
      if (!fullName) continue;

      const clsName =
        (mapping.classCol !== null ? (row[mapping.classCol] ?? '').trim() : '') || sheetFallback;
      const code = mapping.idCol !== null ? (row[mapping.idCol] ?? '').trim() : '';
      const notes = mapping.notesCol !== null ? (row[mapping.notesCol] ?? '').trim() : '';

      allEntries.push({
        id: newId(),
        classId: '',
        className: clsName.slice(0, 80),
        fullName: fullName.slice(0, 80),
        studentCode: code.slice(0, 24),
        notes: notes.slice(0, 120),
        createdAtMillis: now,
        updatedAtMillis: now,
      });
    }
  }

  if (allEntries.length === 0) {
    throw new Error(
      'No valid student rows found. Make sure your Excel/CSV has Student Name (and optional Class, Student ID) columns.'
    );
  }

  return {
    entries: allEntries,
    detectedClassNames: Array.from(new Set(allEntries.map((e) => e.className))),
    hasExplicitClassColumn: anyExplicitClass,
    warnings: [],
  };
}
