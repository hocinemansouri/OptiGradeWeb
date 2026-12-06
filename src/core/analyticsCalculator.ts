import {
  QuestionType,
  QuizTemplate,
  ScanResult,
  getQuizCustomDefFor,
  getQuizTypeFor,
  getQuizValidOptionsFor,
} from '../types/models';
import { gradeQuiz } from './omrGrader';

export interface ScoreBucket {
  label: string;
  count: number;
}

export interface QuestionAnalytics {
  questionNumber: number;
  questionType: QuestionType;
  customTypeName?: string;
  correctOptions: string[];
  correctRate: number;
  optionCounts: Record<string, number>;
  blankCount: number;
  topDistractor: string | null;
}

export interface QuizAnalytics {
  totalStudents: number;
  meanPercentage: number;
  medianPercentage: number;
  highestPercentage: number;
  lowestPercentage: number;
  stdDeviation: number;
  passRate: number;
  buckets: ScoreBucket[];
  questionStats: QuestionAnalytics[];
  hardestQuestions: QuestionAnalytics[];
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export function computeQuizAnalytics(
  quiz: QuizTemplate,
  results: ScanResult[]
): QuizAnalytics {
  const quizResults = results.filter((r) => r.quizId === quiz.id);
  const qCount = Math.min(60, Math.max(1, quiz.questionCount));

  if (quizResults.length === 0) {
    const emptyStats: QuestionAnalytics[] = [];
    for (let q = 1; q <= qCount; q++) {
      const k = String(q);
      const qType = getQuizTypeFor(quiz, q);
      const customDef = getQuizCustomDefFor(quiz, q);
      const opts = getQuizValidOptionsFor(quiz, q);
      const corr =
        qType === QuestionType.TEXT_ANSWER
          ? quiz.textAnswerKeys[k]
            ? [quiz.textAnswerKeys[k]]
            : []
          : quiz.answerKey[k] ?? [];
      const optionCounts: Record<string, number> = {};
      for (const o of opts) optionCounts[o] = 0;

      emptyStats.push({
        questionNumber: q,
        questionType: qType,
        customTypeName: customDef?.name,
        correctOptions: corr,
        correctRate: 0,
        optionCounts,
        blankCount: 0,
        topDistractor: null,
      });
    }
    return {
      totalStudents: 0,
      meanPercentage: 0,
      medianPercentage: 0,
      highestPercentage: 0,
      lowestPercentage: 0,
      stdDeviation: 0,
      passRate: 0,
      buckets: [
        { label: '0-19%', count: 0 },
        { label: '20-39%', count: 0 },
        { label: '40-59%', count: 0 },
        { label: '60-79%', count: 0 },
        { label: '80-100%', count: 0 },
      ],
      questionStats: emptyStats,
      hardestQuestions: [],
    };
  }

  const percentages = quizResults.map((r) => r.percentage).sort((a, b) => a - b);
  const mean = percentages.reduce((acc, v) => acc + v, 0) / percentages.length;
  const median =
    percentages.length % 2 === 1
      ? percentages[Math.floor(percentages.length / 2)]
      : (percentages[percentages.length / 2 - 1] + percentages[percentages.length / 2]) / 2;
  const variance =
    percentages.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / percentages.length;
  const stdDev = Math.sqrt(variance);
  const passCount = percentages.filter((p) => p >= 60).length;
  const passRate = (passCount / percentages.length) * 100;

  const buckets: ScoreBucket[] = [
    { label: '0-19%', count: percentages.filter((p) => p < 20).length },
    { label: '20-39%', count: percentages.filter((p) => p >= 20 && p < 40).length },
    { label: '40-59%', count: percentages.filter((p) => p >= 40 && p < 60).length },
    { label: '60-79%', count: percentages.filter((p) => p >= 60 && p < 80).length },
    { label: '80-100%', count: percentages.filter((p) => p >= 80).length },
  ];

  // Fallback per-question scores if a ScanResult didn't persist questionScores
  const perResultScores = quizResults.map((res) => {
    if (res.questionScores && Object.keys(res.questionScores).length > 0) {
      return res.questionScores;
    }
    return gradeQuiz(quiz, res.answers, res.textAnswers).questionScores;
  });

  const questionStats: QuestionAnalytics[] = [];
  for (let q = 1; q <= qCount; q++) {
    const key = String(q);
    const qType = getQuizTypeFor(quiz, q);
    const customDef = getQuizCustomDefFor(quiz, q);
    const opts = getQuizValidOptionsFor(quiz, q);
    const isText = qType === QuestionType.TEXT_ANSWER;

    const correctOptions = isText
      ? (quiz.textAnswerKeys[key] ?? '').trim()
        ? [quiz.textAnswerKeys[key]]
        : []
      : (quiz.answerKey[key] ?? []).length > 0
      ? quiz.answerKey[key]
      : opts[0]
      ? [opts[0]]
      : [];

    const correctSet = new Set(correctOptions);
    const optionCounts: Record<string, number> = {};
    for (const o of opts) optionCounts[o] = 0;

    let blankCount = 0;
    let exactOrCreditSum = 0;

    for (let idx = 0; idx < quizResults.length; idx++) {
      const res = quizResults[idx];
      if (isText) {
        const txt = (res.textAnswers[key] ?? '').trim();
        if (!txt) blankCount++;
      } else {
        const chosen = res.answers[key] ?? [];
        if (chosen.length === 0) {
          blankCount++;
        } else {
          for (const opt of chosen) {
            if (opt in optionCounts) {
              optionCounts[opt] = optionCounts[opt] + 1;
            }
          }
        }
      }

      const ptsEarned = perResultScores[idx][key] ?? 0;
      if (quiz.pointsPerQuestion > 0) {
        exactOrCreditSum += Math.min(1, Math.max(0, ptsEarned / quiz.pointsPerQuestion));
      }
    }

    const correctRate = Math.min(100, Math.max(0, (exactOrCreditSum / quizResults.length) * 100));
    let topDistractor: string | null = null;
    if (!isText) {
      let bestCount = 0;
      for (const [opt, count] of Object.entries(optionCounts)) {
        if (!correctSet.has(opt) && count > bestCount) {
          bestCount = count;
          topDistractor = opt;
        }
      }
    }

    questionStats.push({
      questionNumber: q,
      questionType: qType,
      customTypeName: customDef?.name,
      correctOptions,
      correctRate: round1(correctRate),
      optionCounts,
      blankCount,
      topDistractor,
    });
  }

  const hardestQuestions = [...questionStats]
    .sort((a, b) => a.correctRate - b.correctRate)
    .slice(0, 5);

  return {
    totalStudents: quizResults.length,
    meanPercentage: round1(mean),
    medianPercentage: round1(median),
    highestPercentage: round1(percentages[percentages.length - 1]),
    lowestPercentage: round1(percentages[0]),
    stdDeviation: round1(stdDev),
    passRate: round1(passRate),
    buckets,
    questionStats,
    hardestQuestions,
  };
}
