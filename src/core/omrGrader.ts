import {
  QuestionType,
  QuizTemplate,
  ScanResult,
  ScoringMode,
  getQuizAllowMultipleFor,
  getQuizCustomDefFor,
  getQuizTypeFor,
  getQuizValidOptionsFor,
  newId,
} from '../types/models';

export enum QuestionGradeStatus {
  CORRECT = 'CORRECT',
  PARTIAL = 'PARTIAL',
  WRONG = 'WRONG',
  BLANK = 'BLANK',
}

export interface GradedQuestionBreakdown {
  questionNumber: number;
  questionType: QuestionType;
  customTypeName?: string;
  validOptions: string[];
  allowMultiple: boolean;
  studentAnswers: string[];
  correctAnswers: string[];
  studentText: string;
  expectedText: string;
  earnedPoints: number;
  maxPoints: number;
  status: QuestionGradeStatus;
}

export interface GradedEvaluation {
  score: number;
  maxScore: number;
  percentage: number;
  correctCount: number;
  partialCount: number;
  wrongCount: number;
  blankCount: number;
  questionScores: Record<string, number>;
  breakdowns: GradedQuestionBreakdown[];
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeText(input: string): string {
  const easternZero = '٠'.charCodeAt(0);
  const persianZero = '۰'.charCodeAt(0);
  let converted = '';
  const collapsed = input.trim().toLowerCase().replace(/\s+/g, ' ');
  for (let i = 0; i < collapsed.length; i++) {
    const ch = collapsed[i];
    const code = ch.charCodeAt(0);
    if (code >= easternZero && code <= easternZero + 9) {
      converted += String.fromCharCode(48 + (code - easternZero));
    } else if (code >= persianZero && code <= persianZero + 9) {
      converted += String.fromCharCode(48 + (code - persianZero));
    } else if (ch === 'أ' || ch === 'إ' || ch === 'آ') {
      converted += 'ا';
    } else if (ch === 'ى') {
      converted += 'ي';
    } else if (ch === 'ة') {
      converted += 'ه';
    } else {
      converted += ch;
    }
  }
  return converted;
}

export function gradeQuiz(
  quiz: QuizTemplate,
  detectedAnswers: Record<number | string, string[]>,
  textAnswers: Record<number | string, string> = {}
): GradedEvaluation {
  const qCount = Math.min(60, Math.max(1, quiz.questionCount));
  const mode = quiz.scoringMode;
  const pts = Math.max(0.25, quiz.pointsPerQuestion);

  let totalScore = 0;
  let correctCount = 0;
  let partialCount = 0;
  let wrongCount = 0;
  let blankCount = 0;
  const questionScores: Record<string, number> = {};
  const breakdowns: GradedQuestionBreakdown[] = [];

  for (let q = 1; q <= qCount; q++) {
    const key = String(q);
    const qType = getQuizTypeFor(quiz, q);
    const customDef = getQuizCustomDefFor(quiz, q);
    const allowMultiple = getQuizAllowMultipleFor(quiz, q);

    if (qType === QuestionType.TEXT_ANSWER) {
      const expectedRaw = (quiz.textAnswerKeys[key] ?? '').trim();
      const studentRaw = (textAnswers[q] ?? textAnswers[key] ?? '').trim();
      const acceptedVariants = expectedRaw
        .split('|')
        .map(normalizeText)
        .filter((s) => s.length > 0);
      const normalizedStudent = normalizeText(studentRaw);

      let earned = 0;
      let status = QuestionGradeStatus.WRONG;
      if (!normalizedStudent) {
        blankCount++;
        status = QuestionGradeStatus.BLANK;
      } else if (acceptedVariants.length > 0 && acceptedVariants.includes(normalizedStudent)) {
        correctCount++;
        earned = pts;
        status = QuestionGradeStatus.CORRECT;
      } else {
        wrongCount++;
        status = QuestionGradeStatus.WRONG;
      }

      totalScore += earned;
      questionScores[key] = earned;
      breakdowns.push({
        questionNumber: q,
        questionType: qType,
        customTypeName: customDef?.name,
        validOptions: [],
        allowMultiple: false,
        studentAnswers: [],
        correctAnswers: [],
        studentText: studentRaw,
        expectedText: expectedRaw,
        earnedPoints: earned,
        maxPoints: pts,
        status,
      });
      continue;
    }

    const validOptionsList = getQuizValidOptionsFor(quiz, q);
    const validSet = new Set(validOptionsList);
    const defaultAns = [validOptionsList[0] ?? 'A'];

    const rawCorrect = (quiz.answerKey[key] ?? [])
      .map((s) => s.trim().toUpperCase())
      .filter((s) => validSet.has(s));
    const correctList = Array.from(new Set(rawCorrect.length > 0 ? rawCorrect : defaultAns)).sort();
    const correctSet = new Set(correctList);

    const rawMarked = (detectedAnswers[q] ?? detectedAnswers[key] ?? [])
      .map((s) => s.trim().toUpperCase())
      .filter((s) => validSet.has(s));
    const markedList = Array.from(new Set(rawMarked)).sort();
    const markedSet = new Set(markedList);

    const exactMatch =
      markedSet.size === correctSet.size &&
      Array.from(markedSet).every((opt) => correctSet.has(opt));

    let earned = 0;
    let status = QuestionGradeStatus.WRONG;
    if (markedSet.size === 0) {
      blankCount++;
      status = QuestionGradeStatus.BLANK;
    } else if (exactMatch) {
      correctCount++;
      earned = pts;
      status = QuestionGradeStatus.CORRECT;
    } else if (allowMultiple && mode === ScoringMode.PARTIAL_CREDIT) {
      let hits = 0;
      let falsePositives = 0;
      for (const m of markedSet) {
        if (correctSet.has(m)) hits++;
        else falsePositives++;
      }
      const fraction = Math.min(1, Math.max(0, (hits - falsePositives) / correctSet.size));
      const partialPts = round2(pts * fraction);
      if (partialPts > 0) {
        partialCount++;
        earned = partialPts;
        status = QuestionGradeStatus.PARTIAL;
      } else {
        wrongCount++;
      }
    } else if (mode === ScoringMode.PENALTY_WRONG) {
      wrongCount++;
      earned = round2(-0.25 * pts);
    } else {
      wrongCount++;
    }

    totalScore += earned;
    questionScores[key] = earned;
    breakdowns.push({
      questionNumber: q,
      questionType: qType,
      customTypeName: customDef?.name,
      validOptions: validOptionsList,
      allowMultiple,
      studentAnswers: markedList,
      correctAnswers: correctList,
      studentText: '',
      expectedText: '',
      earnedPoints: earned,
      maxPoints: pts,
      status,
    });
  }

  const maxScore = round2(qCount * pts);
  const clampedTotal = round2(Math.max(0, totalScore));
  const percentage =
    maxScore > 0 ? round2(Math.min(100, Math.max(0, (clampedTotal / maxScore) * 100))) : 0;

  return {
    score: clampedTotal,
    maxScore,
    percentage,
    correctCount,
    partialCount,
    wrongCount,
    blankCount,
    questionScores,
    breakdowns,
  };
}

export function buildScanResultFromAnswers(params: {
  quiz: QuizTemplate;
  studentName: string;
  studentCode: string;
  answers: Record<number | string, string[]>;
  confidence: number;
  textAnswers?: Record<number | string, string>;
  sheetImageDataUrl?: string;
  existingId?: string;
  classId?: string;
  className?: string;
  studentRosterId?: string;
  createdAtMillis?: number;
}): ScanResult {
  const {
    quiz,
    studentName,
    studentCode,
    answers,
    confidence,
    textAnswers = {},
    sheetImageDataUrl = '',
    existingId,
    classId = '',
    className = '',
    studentRosterId = '',
    createdAtMillis,
  } = params;

  const evalRes = gradeQuiz(quiz, answers, textAnswers);
  const qCount = quiz.questionCount;
  const stringAnswers: Record<string, string[]> = {};
  const cleanTextAnswers: Record<string, string> = {};

  for (let q = 1; q <= qCount; q++) {
    const k = String(q);
    stringAnswers[k] = Array.from(new Set(answers[q] ?? answers[k] ?? [])).sort();
    if (getQuizTypeFor(quiz, q) === QuestionType.TEXT_ANSWER) {
      const txt = (textAnswers[q] ?? textAnswers[k] ?? '').trim();
      if (txt) cleanTextAnswers[k] = txt;
    }
  }

  const now = Date.now();
  return {
    id: existingId || newId(),
    quizId: quiz.id,
    quizTitle: quiz.title,
    classId: classId.trim(),
    className: className.trim(),
    studentRosterId: studentRosterId.trim(),
    studentName: studentName.trim() || 'Student',
    studentCode: studentCode.trim(),
    score: evalRes.score,
    maxScore: evalRes.maxScore,
    percentage: evalRes.percentage,
    correctCount: evalRes.correctCount,
    partialCount: evalRes.partialCount,
    wrongCount: evalRes.wrongCount,
    blankCount: evalRes.blankCount,
    confidence: Math.min(1, Math.max(0, confidence)),
    answers: stringAnswers,
    textAnswers: cleanTextAnswers,
    questionScores: evalRes.questionScores,
    sheetImageDataUrl,
    scannedAtMillis: now,
    createdAtMillis: createdAtMillis ?? now,
  };
}
