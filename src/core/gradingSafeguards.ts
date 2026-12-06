import { QuizTemplate, ScanResult } from '../types/models';

const PLACEHOLDER_REGEX = /^(student|طالب)(\s*#\s*[0-9٠-٩۰-۹]+)?$/;
const VERSION_CODE_REGEX = /^(.+)-([A-Z])$/;

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isPlaceholderStudentName(name: string): boolean {
  const n = normalizeName(name);
  return n.length === 0 || PLACEHOLDER_REGEX.test(n);
}

export function isSameStudent(
  aId: string,
  aName: string,
  bId: string,
  bName: string
): boolean {
  const idA = aId.trim();
  const idB = bId.trim();
  if (idA && idB) return idA === idB;
  if (isPlaceholderStudentName(aName) || isPlaceholderStudentName(bName)) return false;
  return normalizeName(aName) === normalizeName(bName);
}

export function findDuplicateResult(
  quizId: string,
  studentRosterId: string,
  studentName: string,
  results: ScanResult[],
  ignoreResultId: string = ''
): ScanResult | undefined {
  return results.find(
    (r) =>
      r.quizId === quizId &&
      (!ignoreResultId || r.id !== ignoreResultId) &&
      isSameStudent(studentRosterId, studentName, r.studentRosterId, r.studentName)
  );
}

export function getVersionLetter(quiz: QuizTemplate): string | null {
  const m = VERSION_CODE_REGEX.exec(quiz.templateCode.trim());
  return m ? m[2] : null;
}

export function getSiblingVersions(
  quiz: QuizTemplate,
  allQuizzes: QuizTemplate[]
): QuizTemplate[] {
  const m = VERSION_CODE_REGEX.exec(quiz.templateCode.trim());
  if (!m) return [];
  const base = m[1];
  return allQuizzes.filter((other) => {
    if (other.id === quiz.id) return false;
    const om = VERSION_CODE_REGEX.exec(other.templateCode.trim());
    return om ? om[1] === base : false;
  });
}
