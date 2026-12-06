import {
  ArabicNumeralStyle,
  QuestionType,
  QuizTemplate,
  defaultOmrFieldConfig,
  getQuizOptionLetters,
  getQuizTypeFor,
  getQuizValidOptionsFor,
  hasAnySubjectBand,
  studentLineCount,
} from '../types/models';

export interface OmrStripDimensionsCm {
  totalWidthCm: number;
  totalHeightCm: number;
  frameWidthCm: number;
  frameHeightCm: number;
  marginCm: number;
  headerBottomV: number;
  gridTopV: number;
  gridBottomV: number;
  frameAspect: number;
}

export interface SheetSpec {
  questionCount: number;
  choicesPerQuestion: number;
  columnsCount: number;
  templateCode: string;
  title: string;
  subject: string;
  schoolName: string;
  examTime: string;
  curriculum: string;
  showTitle: boolean;
  showSubject: boolean;
  showCurriculum: boolean;
  showStudentInfo: boolean;
  showCode: boolean;
  showSchoolName: boolean;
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
  hasArabicContent: boolean;
  arabicNumeralStyle: ArabicNumeralStyle;
  questionTypes: Record<number, QuestionType>;
  questionOptions: Record<number, string[]>;
  gridChoiceColumns: number;
  headerLabels: string[];
  omrWidthCm: number;
  stripDimensionsCm: OmrStripDimensionsCm;
}

export interface BubbleTarget {
  questionNumber: number;
  choiceIndex: number;
  optionLetter: string;
  u: number;
  v: number;
  radiusU: number;
  radiusV: number;
}

export interface TextBoxTarget {
  questionNumber: number;
  uLeft: number;
  uRight: number;
  vTop: number;
  vBottom: number;
}

export interface ColumnHeaderTarget {
  columnIndex: number;
  labelU: number;
  choiceUs: number[];
  headerLabels: string[];
  headerV: number;
}

export const GRID_LEFT_U = 0.052;
export const GRID_RIGHT_U = 0.948;
const COL_GAP_U = 0.024;
const LABEL_FRACTION = 0.2;

export function hasArabicChars(txt: string): boolean {
  for (let i = 0; i < txt.length; i++) {
    const code = txt.charCodeAt(i);
    if (code >= 0x0600 && code <= 0x06ff) return true;
  }
  return false;
}

export function computeStripDimensionsCm(params: {
  questionCount: number;
  columnsCount: number;
  omrWidthCm?: number;
  showTitle?: boolean;
  showSubject?: boolean;
  showStudentInfo?: boolean;
  showCode?: boolean;
  studentLines?: number;
  showColumnHeaders?: boolean;
}): OmrStripDimensionsCm {
  const qCount = Math.min(60, Math.max(1, Math.round(params.questionCount)));
  const cols = Math.min(3, Math.max(1, Math.round(params.columnsCount)));
  const totalWidthCm = Math.min(9.5, Math.max(8.0, params.omrWidthCm ?? 8.5));
  const marginCm = 0.44;
  const frameWidthCm = Math.max(6.8, totalWidthCm - 2 * marginCm);

  const rowsPerCol = Math.max(1, Math.ceil(qCount / cols));
  const baseRowH = cols === 1 ? 0.68 : cols === 2 ? 0.62 : 0.55;
  const rowHeightCm = rowsPerCol > 24 ? Math.max(0.4, 14.6 / rowsPerCol) : baseRowH;

  let headerCm = 0.14;
  const showTitle = params.showTitle ?? true;
  const showCode = params.showCode ?? true;
  const showSubject = params.showSubject ?? true;
  const showStudentInfo = params.showStudentInfo ?? true;
  const studentLines = params.studentLines ?? (showStudentInfo ? 2 : 0);
  const showColumnHeaders = params.showColumnHeaders ?? true;

  if (showTitle || showCode) headerCm += 0.54;
  if (showSubject) headerCm += 0.44;
  const effStudentLines = showStudentInfo ? Math.min(2, Math.max(0, studentLines)) : 0;
  headerCm += effStudentLines === 2 ? 0.88 : effStudentLines === 1 ? 0.48 : 0;
  headerCm = Math.max(0.28, headerCm);

  const colHeaderCm = showColumnHeaders ? 0.46 : 0.16;
  const bottomPadCm = 0.34;
  const frameHeightCm = Math.max(
    4.6,
    headerCm + colHeaderCm + rowsPerCol * rowHeightCm + bottomPadCm
  );
  const totalHeightCm = frameHeightCm + 2 * marginCm;

  return {
    totalWidthCm,
    totalHeightCm,
    frameWidthCm,
    frameHeightCm,
    marginCm,
    headerBottomV: headerCm / frameHeightCm,
    gridTopV: (headerCm + colHeaderCm) / frameHeightCm,
    gridBottomV: (frameHeightCm - bottomPadCm) / frameHeightCm,
    frameAspect: frameWidthCm / frameHeightCm,
  };
}

export function buildSheetSpecFromQuiz(
  quiz: QuizTemplate,
  opts?: {
    fallbackSchoolName?: string;
    fallbackSubject?: string;
    fallbackExamTime?: string;
    arabicNumeralStyle?: ArabicNumeralStyle;
  }
): SheetSpec {
  const qCount = Math.min(60, Math.max(1, quiz.questionCount));
  const cols = Math.min(3, Math.max(1, quiz.columnsCount));
  const questionTypes: Record<number, QuestionType> = {};
  const questionOptions: Record<number, string[]> = {};

  for (let q = 1; q <= qCount; q++) {
    questionTypes[q] = getQuizTypeFor(quiz, q);
    questionOptions[q] = getQuizValidOptionsFor(quiz, q);
  }

  let maxFromQuestions = 0;
  const distinctKeys = new Set<string>();
  let firstDistinctSet: string[] | null = null;
  for (let q = 1; q <= qCount; q++) {
    if (questionTypes[q] === QuestionType.TEXT_ANSWER) continue;
    const o = questionOptions[q] ?? [];
    if (o.length > maxFromQuestions) maxFromQuestions = o.length;
    if (!(o.length === 2 && o[0] === 'Y' && o[1] === 'N')) {
      const k = o.join('|');
      distinctKeys.add(k);
      if (!firstDistinctSet) firstDistinctSet = o;
    }
  }
  const gridChoiceColumns = Math.min(6, Math.max(3, maxFromQuestions || 4));
  const headerLabels =
    distinctKeys.size === 1 && firstDistinctSet && firstDistinctSet.length === gridChoiceColumns
      ? firstDistinctSet
      : ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, gridChoiceColumns);

  const omrWidthCm = Math.min(9.5, Math.max(8.0, quiz.omrWidthCm || 8.5));
  const cfg = quiz.omrFieldConfig ?? defaultOmrFieldConfig();
  const hasTitleRow = cfg.showTitle || cfg.showSchoolName;
  const hasSubjectRow = hasAnySubjectBand(cfg);
  const stuLines = studentLineCount(cfg);

  const effectiveSchool = (quiz.schoolName || opts?.fallbackSchoolName || '').trim();
  const effectiveSubject = (quiz.subject || opts?.fallbackSubject || '').trim();
  const effectiveExamTime = (quiz.examTime || opts?.fallbackExamTime || '').trim();
  const effectiveTitle = (quiz.title || 'Quiz').trim();

  let hasArabic = [
    effectiveSchool,
    effectiveTitle,
    effectiveSubject,
    quiz.curriculum || '',
    effectiveExamTime,
    cfg.customTitleLabel,
    cfg.customNameLabel,
    cfg.customIdLabel,
    cfg.customScoreLabel,
  ].some(hasArabicChars);

  if (!hasArabic) {
    for (let q = 1; q <= qCount; q++) {
      const c = quiz.questionContents[String(q)];
      if (c) {
        if (hasArabicChars(c.prompt) || Object.values(c.optionTexts).some(hasArabicChars)) {
          hasArabic = true;
          break;
        }
      }
    }
  }

  return {
    questionCount: qCount,
    choicesPerQuestion: Math.min(5, Math.max(3, quiz.choicesPerQuestion)),
    columnsCount: cols,
    templateCode: quiz.templateCode.trim() || 'QG-1001',
    title: effectiveTitle,
    subject: effectiveSubject,
    schoolName: effectiveSchool,
    examTime: effectiveExamTime,
    curriculum: quiz.curriculum || '',
    showTitle: cfg.showTitle,
    showSubject: cfg.showSubject,
    showCurriculum: cfg.showCurriculum,
    showStudentInfo: stuLines > 0,
    showCode: cfg.showCode,
    showSchoolName: cfg.showSchoolName,
    showExamTime: cfg.showExamTime,
    showQuestionSummary: cfg.showQuestionSummary,
    showStudentName: cfg.showStudentName,
    showStudentId: cfg.showStudentId,
    showScoreBox: cfg.showScoreBox,
    showColumnHeaders: cfg.showColumnHeaders,
    showQuestionNumbers: cfg.showQuestionNumbers,
    showBubbleLetters: cfg.showBubbleLetters,
    customTitleLabel: cfg.customTitleLabel,
    customNameLabel: cfg.customNameLabel,
    customIdLabel: cfg.customIdLabel,
    customScoreLabel: cfg.customScoreLabel,
    hasArabicContent: hasArabic,
    arabicNumeralStyle: opts?.arabicNumeralStyle ?? ArabicNumeralStyle.WESTERN,
    questionTypes,
    questionOptions,
    gridChoiceColumns,
    headerLabels,
    omrWidthCm,
    stripDimensionsCm: computeStripDimensionsCm({
      questionCount: qCount,
      columnsCount: cols,
      omrWidthCm,
      showTitle: hasTitleRow,
      showSubject: hasSubjectRow,
      showStudentInfo: stuLines > 0,
      showCode: cfg.showCode,
      studentLines: stuLines,
      showColumnHeaders: cfg.showColumnHeaders,
    }),
  };
}

export function getSpecOptionsFor(spec: SheetSpec, qNum: number): string[] {
  if (spec.questionOptions[qNum]) return spec.questionOptions[qNum];
  const t = spec.questionTypes[qNum] ?? QuestionType.MULTI_CHOICE;
  if (t === QuestionType.YES_NO) return ['Y', 'N'];
  if (t === QuestionType.TEXT_ANSWER) return [];
  if (t === QuestionType.MULTI_CHOICE_3) return ['A', 'B', 'C'];
  if (t === QuestionType.MULTI_CHOICE) return ['A', 'B', 'C', 'D'];
  return getQuizOptionLetters({ choicesPerQuestion: spec.choicesPerQuestion });
}

export function computeColumnHeaders(spec: SheetSpec): ColumnHeaderTarget[] {
  const cols = Math.min(3, Math.max(1, spec.columnsCount));
  const gridCols = Math.min(6, Math.max(3, spec.gridChoiceColumns));
  const totalW = GRID_RIGHT_U - GRID_LEFT_U;
  const colGap = cols > 1 ? COL_GAP_U : 0;
  const colW = (totalW - colGap * (cols - 1)) / cols;
  const labels =
    spec.headerLabels.length >= gridCols
      ? spec.headerLabels.slice(0, gridCols)
      : ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, gridCols);
  const { headerBottomV, gridTopV } = spec.stripDimensionsCm;
  const headerV = headerBottomV + (gridTopV - headerBottomV) * 0.58;

  const out: ColumnHeaderTarget[] = [];
  for (let col = 0; col < cols; col++) {
    const colLeft = GRID_LEFT_U + col * (colW + colGap);
    const bubblesStart = colLeft + colW * LABEL_FRACTION;
    const bubblesWidth = colW * (1 - LABEL_FRACTION);
    const cellW = bubblesWidth / gridCols;
    const choiceUs: number[] = [];
    for (let c = 0; c < gridCols; c++) {
      choiceUs.push(bubblesStart + (c + 0.5) * cellW);
    }
    out.push({
      columnIndex: col,
      labelU: colLeft + colW * 0.095,
      choiceUs,
      headerLabels: labels,
      headerV,
    });
  }
  return out;
}

export function computeBubblePositions(spec: SheetSpec): BubbleTarget[] {
  const qCount = Math.min(60, Math.max(1, spec.questionCount));
  const cols = Math.min(3, Math.max(1, spec.columnsCount));
  const gridCols = Math.min(6, Math.max(3, spec.gridChoiceColumns));

  const rowsPerCol = Math.max(1, Math.ceil(qCount / cols));
  const totalW = GRID_RIGHT_U - GRID_LEFT_U;
  const { gridTopV, gridBottomV, frameAspect } = spec.stripDimensionsCm;
  const totalH = gridBottomV - gridTopV;
  const colGap = cols > 1 ? COL_GAP_U : 0;
  const colW = (totalW - colGap * (cols - 1)) / cols;
  const rowH = totalH / rowsPerCol;

  const bubblesWidth = colW * (1 - LABEL_FRACTION);
  const cellW = bubblesWidth / gridCols;
  const aspect = Math.min(1.95, Math.max(0.28, frameAspect));
  const rU = Math.min(0.046, Math.max(0.011, Math.min(cellW * 0.385, (rowH * 0.385) / aspect)));
  const rV = Math.min(0.056, Math.max(0.008, rU * aspect));

  const targets: BubbleTarget[] = [];
  for (let qIndex = 0; qIndex < qCount; qIndex++) {
    const qNum = qIndex + 1;
    const qType = spec.questionTypes[qNum] ?? QuestionType.MULTI_CHOICE;
    if (qType === QuestionType.TEXT_ANSWER) continue;
    const opts = getSpecOptionsFor(spec, qNum);
    if (opts.length === 0) continue;

    const col = Math.floor(qIndex / rowsPerCol);
    const row = qIndex % rowsPerCol;
    const colLeft = GRID_LEFT_U + col * (colW + colGap);
    const bubblesStart = colLeft + colW * LABEL_FRACTION;
    const v = gridTopV + (row + 0.5) * rowH;

    for (let c = 0; c < opts.length; c++) {
      const u = bubblesStart + (c + 0.5) * cellW;
      targets.push({
        questionNumber: qNum,
        choiceIndex: c,
        optionLetter: opts[c],
        u,
        v,
        radiusU: rU,
        radiusV: rV,
      });
    }
  }
  return targets;
}

export function computeTextBoxTargets(spec: SheetSpec): TextBoxTarget[] {
  const qCount = Math.min(60, Math.max(1, spec.questionCount));
  const cols = Math.min(3, Math.max(1, spec.columnsCount));
  const rowsPerCol = Math.max(1, Math.ceil(qCount / cols));
  const totalW = GRID_RIGHT_U - GRID_LEFT_U;
  const { gridTopV, gridBottomV } = spec.stripDimensionsCm;
  const totalH = gridBottomV - gridTopV;
  const colGap = cols > 1 ? COL_GAP_U : 0;
  const colW = (totalW - colGap * (cols - 1)) / cols;
  const rowH = totalH / rowsPerCol;

  const boxes: TextBoxTarget[] = [];
  for (let qIndex = 0; qIndex < qCount; qIndex++) {
    const qNum = qIndex + 1;
    if ((spec.questionTypes[qNum] ?? QuestionType.MULTI_CHOICE) !== QuestionType.TEXT_ANSWER) {
      continue;
    }
    const col = Math.floor(qIndex / rowsPerCol);
    const row = qIndex % rowsPerCol;
    const colLeft = GRID_LEFT_U + col * (colW + colGap);
    const uLeft = colLeft + colW * LABEL_FRACTION;
    const uRight = colLeft + colW - 0.008;
    const vCenter = gridTopV + (row + 0.5) * rowH;
    const halfH = Math.max(0.011, rowH * 0.39);
    boxes.push({
      questionNumber: qNum,
      uLeft,
      uRight,
      vTop: vCenter - halfH,
      vBottom: vCenter + halfH,
    });
  }
  return boxes;
}

export function computeQuestionRowCenter(spec: SheetSpec, questionNumber: number): { u: number; v: number } {
  const qCount = Math.min(60, Math.max(1, spec.questionCount));
  const cols = Math.min(3, Math.max(1, spec.columnsCount));
  const rowsPerCol = Math.max(1, Math.ceil(qCount / cols));
  const qIndex = Math.min(qCount - 1, Math.max(0, questionNumber - 1));
  const col = Math.floor(qIndex / rowsPerCol);
  const row = qIndex % rowsPerCol;

  const totalW = GRID_RIGHT_U - GRID_LEFT_U;
  const { gridTopV, gridBottomV } = spec.stripDimensionsCm;
  const totalH = gridBottomV - gridTopV;
  const colGap = cols > 1 ? COL_GAP_U : 0;
  const colW = (totalW - colGap * (cols - 1)) / cols;
  const rowH = totalH / rowsPerCol;

  const colLeft = GRID_LEFT_U + col * (colW + colGap);
  return {
    u: colLeft + colW * 0.095,
    v: gridTopV + (row + 0.5) * rowH,
  };
}
