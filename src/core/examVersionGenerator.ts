import {
  ExamQuestionContent,
  QuestionType,
  QuizTemplate,
  getQuizOptionLetters,
  getQuizTypeFor,
  getQuizValidOptionsFor,
  newId,
  sanitizeQuizAnswerKey,
  sanitizeQuizQuestionContents,
  sanitizeQuizQuestionTypes,
  sanitizeQuizTextAnswerKeys,
} from '../types/models';

const VERSION_LABELS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
const VERSION_SUFFIX_REGEX = /\s*\((?:Version|نموذج)\s+[A-Z0-9]+\)\s*$/;
const CODE_SUFFIX_REGEX = /-[A-Z]$/;

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i >= 1; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function nextDistinctPermutation(qCount: number, used: Set<string>): number[] {
  const base = Array.from({ length: qCount }, (_, i) => i + 1);
  if (qCount <= 1) return [1];
  for (let attempt = 0; attempt < 24; attempt++) {
    const cand = shuffleArray(base);
    const key = cand.join(',');
    if (!used.has(key)) return cand;
  }
  for (let shift = 1; shift < qCount; shift++) {
    const rot = [...base.slice(shift), ...base.slice(0, shift)];
    if (!used.has(rot.join(','))) return rot;
  }
  return shuffleArray(base);
}

export function generateExamVersions(params: {
  baseQuiz: QuizTemplate;
  versionCount: number;
  keepVersionAOriginal?: boolean;
  shuffleOptions?: boolean;
  isArabic?: boolean;
}): QuizTemplate[] {
  const {
    baseQuiz,
    versionCount,
    keepVersionAOriginal = true,
    shuffleOptions = false,
    isArabic = false,
  } = params;

  const count = Math.min(VERSION_LABELS.length, Math.max(2, versionCount));
  const qCount = Math.min(60, Math.max(1, baseQuiz.questionCount));

  const cleanTitle =
    baseQuiz.title.replace(VERSION_SUFFIX_REGEX, '').trim() || (isArabic ? 'اختبار' : 'Exam');
  const cleanCode = baseQuiz.templateCode.replace(CODE_SUFFIX_REGEX, '').trim() || 'QG-1001';

  const usedPermutations = new Set<string>();
  const baseOrder = Array.from({ length: qCount }, (_, i) => i + 1);
  const results: QuizTemplate[] = [];

  for (let idx = 0; idx < count; idx++) {
    const versionTag = VERSION_LABELS[idx];
    const order =
      idx === 0 && keepVersionAOriginal
        ? baseOrder
        : nextDistinctPermutation(qCount, usedPermutations);
    usedPermutations.add(order.join(','));

    const newTypes: Record<string, string> = {};
    const newContents: Record<string, ExamQuestionContent> = {};
    const newAnswerKey: Record<string, string[]> = {};
    const newTextKeys: Record<string, string> = {};

    order.forEach((oldQ, newIdx) => {
      const newQ = newIdx + 1;
      const oldKey = String(oldQ);
      const newKey = String(newQ);

      newTypes[newKey] = baseQuiz.questionTypes[oldKey] ?? QuestionType.MULTI_CHOICE;
      const qType = getQuizTypeFor(baseQuiz, oldQ);
      const opts = getQuizValidOptionsFor(baseQuiz, oldQ);
      const oldContent = baseQuiz.questionContents[oldKey];
      const oldAnswers = baseQuiz.answerKey[oldKey] ?? [];
      const hasOptionTexts =
        oldContent && Object.values(oldContent.optionTexts).some((t) => t.trim().length > 0);
      const canShuffleOptions =
        shuffleOptions &&
        qType !== QuestionType.TEXT_ANSWER &&
        qType !== QuestionType.YES_NO &&
        opts.length >= 2 &&
        hasOptionTexts;

      if (canShuffleOptions && oldContent) {
        const permOpts = shuffleArray(opts);
        const newOptTexts: Record<string, string> = {};
        const oldToNewLetter: Record<string, string> = {};
        opts.forEach((targetLetter, pos) => {
          const srcLetter = permOpts[pos];
          oldToNewLetter[srcLetter] = targetLetter;
          const txt = oldContent.optionTexts[srcLetter] ?? '';
          if (txt.trim().length > 0) {
            newOptTexts[targetLetter] = txt;
          }
        });
        newAnswerKey[newKey] = Array.from(
          new Set(oldAnswers.map((a) => oldToNewLetter[a]).filter(Boolean))
        );
        newContents[newKey] = {
          prompt: oldContent.prompt,
          optionTexts: newOptTexts,
        };
      } else {
        if (oldAnswers.length > 0) newAnswerKey[newKey] = [...oldAnswers];
        if (oldContent) {
          newContents[newKey] = {
            prompt: oldContent.prompt,
            optionTexts: { ...oldContent.optionTexts },
          };
        }
      }

      const oldText = baseQuiz.textAnswerKeys[oldKey];
      if (oldText && oldText.trim().length > 0) {
        newTextKeys[newKey] = oldText;
      }
    });

    const versionTitle = isArabic
      ? `${cleanTitle} (نموذج ${versionTag})`
      : `${cleanTitle} (Version ${versionTag})`;
    const versionCode = `${cleanCode.slice(0, 12)}-${versionTag}`;

    const cleanedTypes = sanitizeQuizQuestionTypes(newTypes, qCount, baseQuiz.customTypeDefs);
    const cleanedKey = sanitizeQuizAnswerKey(
      newAnswerKey,
      qCount,
      getQuizOptionLetters(baseQuiz),
      cleanedTypes,
      baseQuiz.customTypeDefs
    );
    const cleanedTextKeys = sanitizeQuizTextAnswerKeys(newTextKeys, qCount, cleanedTypes);
    const cleanedContents = sanitizeQuizQuestionContents(newContents, qCount);

    const now = Date.now() + idx;
    const preserveId = idx === 0 && keepVersionAOriginal && Boolean(baseQuiz.id);

    results.push({
      ...baseQuiz,
      id: preserveId ? baseQuiz.id : newId(),
      title: versionTitle.slice(0, 80),
      templateCode: versionCode,
      questionTypes: cleanedTypes,
      answerKey: cleanedKey,
      textAnswerKeys: cleanedTextKeys,
      questionContents: cleanedContents,
      studentCount: preserveId ? baseQuiz.studentCount : 0,
      updatedAtMillis: now,
      createdAtMillis: preserveId ? baseQuiz.createdAtMillis : now,
    });
  }

  return results;
}
