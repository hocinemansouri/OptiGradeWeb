import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { formatArabicNumerals } from '../i18n/strings';
import {
  ArabicNumeralStyle,
  ExamLabelId,
  ExamLabelZone,
  OmrBoxPlacement,
  OmrScanOutput,
  QuestionType,
  QuizTemplate,
  ScanResult,
  computeQuizMaxScore,
  getQuizCustomDefFor,
  getQuizTypeFor,
  getQuizValidOptionsFor,
  sanitizeLabelPlacements,
} from '../types/models';
import { QuizAnalytics } from './analyticsCalculator';
import {
  SheetSpec,
  buildSheetSpecFromQuiz,
  computeBubblePositions,
  computeColumnHeaders,
  computeQuestionRowCenter,
  computeTextBoxTargets,
  hasArabicChars,
} from './omrGeometry';

const INK_DARK = '#0F172A';
const INK_MUTED = '#475569';
const TEAL_ACCENT = '#0D9488';
const ROW_TINT = '#F1F5F9';
const RULE_GRAY = '#CBD5E1';
const SANS_FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
const MONO_FONT = '"JetBrains Mono", ui-monospace, monospace';

export function triggerFileDownload(blob: Blob | Uint8Array | string, fileName: string, mime?: string): void {
  const realBlob =
    blob instanceof Blob
      ? blob
      : typeof blob === 'string'
      ? new Blob([blob], { type: mime ?? 'text/plain;charset=utf-8' })
      : new Blob([new Uint8Array(blob)], { type: mime ?? 'application/octet-stream' });
  const url = URL.createObjectURL(realBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function sheetFileSlug(quiz: QuizTemplate): string {
  const cleaned = quiz.title.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  return cleaned || 'quiz';
}

function mapArabicTime(rawTime: string, hasArabic: boolean): string {
  if (!hasArabic) return rawTime;
  switch (rawTime.trim().toLowerCase()) {
    case '60 min':
    case '60 دقيقة':
    case '1 hour':
    case '1 hr':
      return 'ساعة واحدة';
    case '90 min':
    case '90 دقيقة':
    case '1.5 hours':
    case '1.5 hrs':
      return 'ساعة ونصف';
    case '120 min':
    case '120 دقيقة':
    case '2 hours':
    case '2 hrs':
      return 'ساعتين';
    case '180 min':
    case '180 دقيقة':
    case '3 hours':
    case '3 hrs':
      return '3 ساعات';
    default:
      return rawTime;
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function drawOmrSheetFrame(
  ctx: CanvasRenderingContext2D,
  frame: { left: number; top: number; right: number; bottom: number },
  spec: SheetSpec,
  markedAnswers: Record<number, string[]> = {},
  markedTextAnswers: Record<number, string> = {},
  includeStudentBox = true
): void {
  const fw = frame.right - frame.left;
  const fh = frame.bottom - frame.top;
  const toX = (u: number) => frame.left + u * fw;
  const toY = (v: number) => frame.top + v * fh;

  const hasArabicInSpec =
    spec.hasArabicContent ||
    [
      spec.schoolName,
      spec.title,
      spec.subject,
      spec.examTime,
      spec.customTitleLabel,
      spec.customNameLabel,
      spec.customIdLabel,
      spec.customScoreLabel,
    ].some(hasArabicChars);

  const omrNum = (raw: string) =>
    hasArabicInSpec ? formatArabicNumerals(raw, spec.arabicNumeralStyle) : raw;
  const omrExamTime = mapArabicTime(spec.examTime, hasArabicInSpec);

  // 1. Concentric Fiducial Corner Markers
  const markerSize = Math.min(fw * 0.072, fh * 0.1);
  const corners: [number, number][] = [
    [frame.left, frame.top],
    [frame.right, frame.top],
    [frame.left, frame.bottom],
    [frame.right, frame.bottom],
  ];
  for (const [cx, cy] of corners) {
    const ho = markerSize * 0.5;
    const hm = markerSize * 0.3;
    const hc = markerSize * 0.15;
    ctx.fillStyle = '#000000';
    ctx.fillRect(cx - ho, cy - ho, ho * 2, ho * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - hm, cy - hm, hm * 2, hm * 2);
    ctx.fillStyle = '#000000';
    ctx.fillRect(cx - hc, cy - hc, hc * 2, hc * 2);
  }

  // 2. Header Block
  const headerLeft = toX(0.062);
  const headerRight = toX(0.938);
  const headerTop = toY(0.012);
  const headerBottom = toY(spec.stripDimensionsCm.headerBottomV);
  const headerPx = Math.max(14, headerBottom - headerTop);

  const showTitleRow = spec.showTitle || spec.showSchoolName || spec.showCode;
  const showSubjectRow = spec.showSubject || spec.showExamTime || spec.showQuestionSummary;
  const hasTopStudentLine = includeStudentBox && (spec.showStudentName || spec.showScoreBox);
  const hasIdStudentLine = includeStudentBox && spec.showStudentId;
  const studentLines = (hasTopStudentLine ? 1 : 0) + (hasIdStudentLine ? 1 : 0);
  const showStudentRows = studentLines > 0;

  const wTitle = showTitleRow ? 0.54 : 0;
  const wSub = showSubjectRow ? 0.44 : 0;
  const wStu = studentLines === 2 ? 0.88 : studentLines === 1 ? 0.48 : 0;
  const wTotal = Math.max(0.01, wTitle + wSub + wStu);
  const usableHeaderPx = Math.max(8, headerPx * 0.92);
  let cursorY = headerTop + headerPx * 0.04;

  if (showTitleRow) {
    const bandH = usableHeaderPx * (wTitle / wTotal);
    const titleSize = Math.max(11, Math.min(fw * 0.05, bandH * 0.62));
    const codeSize = Math.max(9.5, Math.min(fw * 0.034, bandH * 0.54));
    const rowBaseline = cursorY + bandH * 0.68;

    const titleParts: string[] = [];
    if (spec.showSchoolName && spec.schoolName.trim()) titleParts.push(spec.schoolName.trim().slice(0, 22));
    if (spec.showTitle) {
      const effT = (spec.customTitleLabel.trim() || spec.title).trim();
      if (effT) titleParts.push(effT.slice(0, 28));
    }

    ctx.font = `700 ${codeSize}px ${MONO_FONT}`;
    const codeWidth = spec.showCode ? ctx.measureText(spec.templateCode).width + fw * 0.03 : 0;

    if (titleParts.length > 0) {
      let rawJoined = omrNum(titleParts.join(' • '));
      ctx.font = `700 ${titleSize}px ${SANS_FONT}`;
      const maxTitleW = Math.max(fw * 0.25, headerRight - headerLeft - codeWidth);
      while (rawJoined.length > 2 && ctx.measureText(rawJoined).width > maxTitleW) {
        rawJoined = rawJoined.slice(0, -2) + '…';
      }
      ctx.fillStyle = INK_DARK;
      ctx.textAlign = hasArabicInSpec ? 'right' : 'left';
      ctx.fillText(
        hasArabicInSpec ? `\u200F${rawJoined}` : rawJoined,
        hasArabicInSpec ? headerRight : headerLeft,
        rowBaseline
      );
    }

    if (spec.showCode) {
      ctx.font = `700 ${codeSize}px ${MONO_FONT}`;
      ctx.fillStyle = TEAL_ACCENT;
      ctx.textAlign = hasArabicInSpec ? 'left' : 'right';
      ctx.fillText(spec.templateCode, hasArabicInSpec ? headerLeft : headerRight, rowBaseline);
    }
    cursorY += bandH;
  }

  if (showSubjectRow) {
    const bandH = usableHeaderPx * (wSub / wTotal);
    const subSize = Math.max(9.5, Math.min(fw * 0.033, bandH * 0.62));
    const metaParts: string[] = [];
    if (spec.showSubject && spec.subject.trim()) metaParts.push(spec.subject.trim().slice(0, 20));
    if (spec.showExamTime && omrExamTime.trim()) metaParts.push(omrExamTime.trim().slice(0, 18));
    if (spec.showQuestionSummary) {
      const rangeStr = `${spec.headerLabels[0]}-${spec.headerLabels[spec.headerLabels.length - 1]}`;
      metaParts.push(
        hasArabicInSpec ? `${spec.questionCount} س (\u200E${rangeStr}\u200E)` : `${spec.questionCount}Q • ${rangeStr}`
      );
    }
    if (metaParts.length > 0) {
      const rawMeta = omrNum(metaParts.join(' • '));
      ctx.font = `700 ${subSize}px ${SANS_FONT}`;
      ctx.fillStyle = '#1E293B';
      ctx.textAlign = hasArabicInSpec ? 'right' : 'left';
      ctx.fillText(
        hasArabicInSpec ? `\u200F${rawMeta}` : rawMeta,
        hasArabicInSpec ? headerRight : headerLeft,
        cursorY + bandH * 0.66
      );
    }
    cursorY += bandH;
  }

  if (showStudentRows) {
    const bandH = usableHeaderPx * (wStu / wTotal);
    const div = studentLines === 1 ? 0.56 : 0.34;
    const lblSize = Math.max(9.5, Math.min(fw * 0.033, bandH * div));
    ctx.font = `700 ${lblSize}px ${SANS_FONT}`;
    ctx.fillStyle = INK_DARK;
    ctx.textAlign = hasArabicInSpec ? 'right' : 'left';

    const formatStuLbl = (custom: string, fallback: string) => {
      const base = custom.trim() || fallback;
      const withColon = base.endsWith(':') || base.endsWith('：') ? base : `${base}:`;
      return hasArabicInSpec && hasArabicChars(withColon) ? `\u200F${withColon}\u200F` : withColon;
    };
    const nameLbl = formatStuLbl(spec.customNameLabel, hasArabicInSpec ? 'الاسم:' : 'Name:');
    const idLbl = formatStuLbl(spec.customIdLabel, hasArabicInSpec ? 'الرقم:' : 'ID:');
    const scoreLbl = formatStuLbl(spec.customScoreLabel, hasArabicInSpec ? 'الدرجة:' : 'Score:');

    const lblPad =
      Math.max(
        spec.showStudentName ? ctx.measureText(nameLbl).width : 0,
        spec.showStudentId ? ctx.measureText(idLbl).width : 0
      ) +
      fw * 0.025;

    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = Math.max(1.5, fw * 0.0022);

    const drawRule = (x1: number, y: number, x2: number) => {
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
    };

    if (hasTopStudentLine) {
      const line1Y = cursorY + bandH * (studentLines === 1 ? 0.72 : 0.4);
      if (hasArabicInSpec) {
        if (spec.showStudentName && spec.showScoreBox) {
          const splitX = headerRight - (headerRight - headerLeft) * 0.64;
          ctx.fillText(nameLbl, headerRight, line1Y);
          const nLeft = splitX + fw * 0.02;
          const nRight = Math.max(nLeft + 4, headerRight - lblPad);
          drawRule(nLeft, line1Y + 2, nRight);
          ctx.fillText(scoreLbl, splitX, line1Y);
          const sPad = ctx.measureText(scoreLbl).width + fw * 0.015;
          drawRule(headerLeft, line1Y + 2, Math.max(headerLeft + 4, splitX - sPad));
        } else if (spec.showStudentName) {
          ctx.fillText(nameLbl, headerRight, line1Y);
          drawRule(headerLeft, line1Y + 2, Math.max(headerLeft + 4, headerRight - lblPad));
        } else if (spec.showScoreBox) {
          ctx.fillText(scoreLbl, headerRight, line1Y);
          const sPad = ctx.measureText(scoreLbl).width + fw * 0.02;
          drawRule(headerLeft, line1Y + 2, Math.max(headerLeft + 4, headerRight - sPad));
        }
      } else {
        if (spec.showStudentName && spec.showScoreBox) {
          const splitX = headerLeft + (headerRight - headerLeft) * 0.64;
          ctx.fillText(nameLbl, headerLeft, line1Y);
          drawRule(headerLeft + lblPad, line1Y + 2, splitX - fw * 0.02);
          ctx.fillText(scoreLbl, splitX, line1Y);
          const sPad = ctx.measureText(scoreLbl).width + fw * 0.015;
          drawRule(splitX + sPad, line1Y + 2, headerRight);
        } else if (spec.showStudentName) {
          ctx.fillText(nameLbl, headerLeft, line1Y);
          drawRule(headerLeft + lblPad, line1Y + 2, headerRight);
        } else if (spec.showScoreBox) {
          ctx.fillText(scoreLbl, headerLeft, line1Y);
          const sPad = ctx.measureText(scoreLbl).width + fw * 0.02;
          drawRule(headerLeft + sPad, line1Y + 2, headerRight);
        }
      }
    }

    if (hasIdStudentLine) {
      const line2Y = cursorY + bandH * (studentLines === 1 ? 0.72 : 0.84);
      if (hasArabicInSpec) {
        ctx.fillText(idLbl, headerRight, line2Y);
        drawRule(headerLeft, line2Y + 2, Math.max(headerLeft + 4, headerRight - lblPad));
      } else {
        ctx.fillText(idLbl, headerLeft, line2Y);
        drawRule(headerLeft + lblPad, line2Y + 2, headerRight);
      }
    }
  }

  if (showTitleRow || showSubjectRow || showStudentRows) {
    ctx.strokeStyle = RULE_GRAY;
    ctx.lineWidth = Math.max(1.4, fw * 0.0022);
    ctx.beginPath();
    ctx.moveTo(headerLeft, headerBottom);
    ctx.lineTo(headerRight, headerBottom);
    ctx.stroke();
  }

  // 3. Column Headers
  if (spec.showColumnHeaders) {
    const bandPx = Math.max(16, toY(spec.stripDimensionsCm.gridTopV) - headerBottom);
    const colSize = Math.max(9.5, Math.min(fw * 0.034, bandPx * 0.64));
    ctx.font = `700 ${colSize}px ${MONO_FONT}`;
    ctx.fillStyle = '#1E293B';
    ctx.textAlign = 'center';
    for (const col of computeColumnHeaders(spec)) {
      if (spec.showQuestionNumbers) {
        ctx.fillText('Q#', toX(col.labelU), toY(col.headerV));
      }
      col.choiceUs.forEach((u, i) => {
        ctx.fillText(col.headerLabels[i] ?? '', toX(u), toY(col.headerV));
      });
    }
  }

  // 4. Bubbles & Text Answer Boxes
  const targets = computeBubblePositions(spec);
  const textBoxes = computeTextBoxTargets(spec);
  const textBoxMap = new Map(textBoxes.map((b) => [b.questionNumber, b]));
  const grouped = new Map<number, typeof targets>();
  for (const t of targets) {
    const arr = grouped.get(t.questionNumber) ?? [];
    arr.push(t);
    grouped.set(t.questionNumber, arr);
  }

  const rowsPerCol = Math.max(1, Math.ceil(spec.questionCount / spec.columnsCount));
  const rowHeightPx = Math.max(
    12,
    (toY(spec.stripDimensionsCm.gridBottomV) - toY(spec.stripDimensionsCm.gridTopV)) / rowsPerCol
  );
  const qNumSize = Math.max(9, Math.min(fw * 0.034, rowHeightPx * 0.56));
  const subSize = Math.max(9.5, Math.min(fw * 0.032, usableHeaderPx * 0.24));

  const headersRef = computeColumnHeaders(spec);
  const firstUs = headersRef[0]?.choiceUs ?? [];
  const defaultRadiusU = Math.min(
    0.046,
    Math.max(0.011, firstUs.length >= 2 ? (firstUs[1] - firstUs[0]) * 0.385 : 0.022)
  );
  const defaultRadiusPx = defaultRadiusU * fw;

  for (let q = 1; q <= spec.questionCount; q++) {
    const qType = spec.questionTypes[q] ?? QuestionType.MULTI_CHOICE;
    const { u: qLabelU, v: rowV } = computeQuestionRowCenter(spec, q);
    const qTargets = grouped.get(q) ?? [];
    const tBox = textBoxMap.get(q);
    const radiusPx =
      qTargets.length > 0
        ? Math.min(qTargets[0].radiusU * fw, qTargets[0].radiusV * fh)
        : defaultRadiusPx;

    if (q % 2 === 0) {
      const sLeft = toX(qLabelU) - fw * 0.036;
      const sRight = tBox
        ? toX(tBox.uRight) + fw * 0.004
        : qTargets.length > 0
        ? toX(qTargets[qTargets.length - 1].u) + radiusPx * 1.38
        : toX(qLabelU) + fw * 0.25;
      const sTop = toY(rowV) - radiusPx * 1.18;
      const sBot = toY(rowV) + radiusPx * 1.18;
      ctx.fillStyle = ROW_TINT;
      drawRoundedRect(ctx, sLeft, sTop, sRight - sLeft, sBot - sTop, radiusPx * 0.38);
      ctx.fill();
    }

    if (spec.showQuestionNumbers) {
      ctx.font = `700 ${qNumSize}px ${MONO_FONT}`;
      ctx.fillStyle = INK_DARK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(q).padStart(2, '0'), toX(qLabelU), toY(rowV));
      ctx.textBaseline = 'alphabetic';
    }

    if (qType === QuestionType.TEXT_ANSWER && tBox) {
      const bx = toX(tBox.uLeft);
      const bw = toX(tBox.uRight) - bx;
      const by = toY(tBox.vTop);
      const bh = toY(tBox.vBottom) - by;
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, bx, by, bw, bh, 6);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = Math.max(1.8, fw * 0.0024);
      ctx.stroke();

      const written = markedTextAnswers[q] ?? '';
      if (written.trim()) {
        ctx.font = `italic ${qNumSize}px serif`;
        ctx.fillStyle = '#1E3A8A';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(written.slice(0, 22), bx + 8, by + bh * 0.5);
        ctx.textBaseline = 'alphabetic';
      }
    } else {
      const markedSet = new Set(markedAnswers[q] ?? []);
      for (const b of qTargets) {
        const bx = toX(b.u);
        const by = toY(b.v);
        if (markedSet.has(b.optionLetter)) {
          ctx.beginPath();
          ctx.arc(bx, by, radiusPx * 0.96, 0, Math.PI * 2);
          ctx.fillStyle = '#111827';
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(bx, by, radiusPx, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.strokeStyle = INK_DARK;
          ctx.lineWidth = Math.max(2.2, fw * 0.0032);
          ctx.stroke();

          if (spec.showBubbleLetters) {
            const lblSize =
              b.optionLetter.length >= 3
                ? radiusPx * 0.66
                : b.optionLetter.length === 2
                ? radiusPx * 0.78
                : radiusPx * 0.98;
            ctx.font = `700 ${lblSize}px ${SANS_FONT}`;
            ctx.fillStyle = '#1E293B';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(b.optionLetter, bx, by);
            ctx.textBaseline = 'alphabetic';
          }
        }
      }

      if (qType === QuestionType.YES_NO && qTargets.length === 2 && spec.columnsCount === 1) {
        ctx.font = `400 ${subSize}px ${SANS_FONT}`;
        ctx.fillStyle = '#1E293B';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          hasArabicInSpec ? 'نعم/لا' : 'Yes/No',
          toX(qTargets[qTargets.length - 1].u) + radiusPx * 1.4,
          toY(rowV)
        );
        ctx.textBaseline = 'alphabetic';
      }
    }
  }
}

export function renderSheetPngCanvas(
  quiz: QuizTemplate,
  opts?: {
    widthPx?: number;
    fallbackSchoolName?: string;
    fallbackSubject?: string;
    fallbackExamTime?: string;
    arabicNumeralStyle?: ArabicNumeralStyle;
  }
): HTMLCanvasElement {
  const widthPx = opts?.widthPx ?? 1004;
  const spec = buildSheetSpecFromQuiz(quiz, opts);
  const dims = spec.stripDimensionsCm;
  const heightPx = Math.max(240, Math.round(widthPx * (dims.totalHeightCm / dims.totalWidthCm)));

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, widthPx, heightPx);

  const marginX = widthPx * (dims.marginCm / dims.totalWidthCm);
  const marginY = heightPx * (dims.marginCm / dims.totalHeightCm);
  drawOmrSheetFrame(
    ctx,
    { left: marginX, top: marginY, right: widthPx - marginX, bottom: heightPx - marginY },
    spec
  );
  return canvas;
}

export function renderSimulatedFilledSheetCanvas(
  quiz: QuizTemplate,
  studentAnswers: Record<number, string[]>,
  studentTextAnswers: Record<number, string> = {},
  tiltDegrees = 3.2,
  addLightingGradient = true
): HTMLCanvasElement {
  const spec = buildSheetSpecFromQuiz(quiz);
  const dims = spec.stripDimensionsCm;
  const sheetW = 900;
  const sheetH = Math.max(360, Math.round(sheetW * (dims.totalHeightCm / dims.totalWidthCm)));

  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = sheetW;
  sheetCanvas.height = sheetH;
  const sCtx = sheetCanvas.getContext('2d')!;
  sCtx.fillStyle = '#FFFFFF';
  sCtx.fillRect(0, 0, sheetW, sheetH);

  const marginX = sheetW * (dims.marginCm / dims.totalWidthCm);
  const marginY = sheetH * (dims.marginCm / dims.totalHeightCm);
  drawOmrSheetFrame(
    sCtx,
    { left: marginX, top: marginY, right: sheetW - marginX, bottom: sheetH - marginY },
    spec,
    studentAnswers,
    studentTextAnswers,
    true
  );

  const outW = Math.max(1160, sheetW + 240);
  const outH = Math.max(1160, sheetH + 260);
  const desk = document.createElement('canvas');
  desk.width = outW;
  desk.height = outH;
  const dCtx = desk.getContext('2d')!;
  dCtx.fillStyle = '#334155';
  dCtx.fillRect(0, 0, outW, outH);

  dCtx.save();
  dCtx.translate(outW / 2, outH / 2);
  dCtx.scale(0.94, 0.92);
  dCtx.rotate((tiltDegrees * Math.PI) / 180);
  dCtx.drawImage(sheetCanvas, -sheetW / 2, -sheetH / 2);
  dCtx.restore();

  if (addLightingGradient) {
    const grad = dCtx.createLinearGradient(0, 0, outW, outH);
    grad.addColorStop(0, 'rgba(0,0,0,0.16)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.19)');
    dCtx.fillStyle = grad;
    dCtx.fillRect(0, 0, outW, outH);
  }
  return desk;
}

export function renderAnnotatedSheetDataUrl(
  sourceCanvas: HTMLCanvasElement,
  scanOutput: OmrScanOutput,
  quiz: QuizTemplate,
  studentAnswers: Record<number, string[]>
): string {
  const out = document.createElement('canvas');
  out.width = sourceCanvas.width;
  out.height = sourceCanvas.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(sourceCanvas, 0, 0);

  if (scanOutput.imageWidth <= 0 || scanOutput.imageHeight <= 0) {
    return out.toDataURL('image/jpeg', 0.9);
  }

  const sx = out.width / scanOutput.imageWidth;
  const sy = out.height / scanOutput.imageHeight;

  if (scanOutput.corners) {
    const q = scanOutput.corners;
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = Math.max(3, out.width * 0.004);
    ctx.beginPath();
    ctx.moveTo(q.topLeft.x * sx, q.topLeft.y * sy);
    ctx.lineTo(q.topRight.x * sx, q.topRight.y * sy);
    ctx.lineTo(q.bottomRight.x * sx, q.bottomRight.y * sy);
    ctx.lineTo(q.bottomLeft.x * sx, q.bottomLeft.y * sy);
    ctx.closePath();
    ctx.stroke();
  }

  for (const evalItem of scanOutput.bubbleEvaluations) {
    const q = evalItem.questionNumber;
    const letter = evalItem.letter;
    const keySet = new Set(quiz.answerKey[String(q)] ?? []);
    const selSet = new Set(studentAnswers[q] ?? []);
    const isKey = keySet.has(letter);
    const isSelected = selSet.has(letter);

    const cx = evalItem.centerImg.x * sx;
    const cy = evalItem.centerImg.y * sy;
    const r = Math.max(8, evalItem.radiusPx * Math.min(sx, sy) * 1.18);

    if (isSelected && isKey) {
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = Math.max(3, out.width * 0.0042);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isSelected && !isKey) {
      ctx.strokeStyle = '#E11D48';
      ctx.lineWidth = Math.max(3, out.width * 0.0042);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.55, cy - r * 0.55);
      ctx.lineTo(cx + r * 0.55, cy + r * 0.55);
      ctx.moveTo(cx + r * 0.55, cy - r * 0.55);
      ctx.lineTo(cx - r * 0.55, cy + r * 0.55);
      ctx.stroke();
    } else if (!isSelected && isKey) {
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = Math.max(2.5, out.width * 0.0034);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  return out.toDataURL('image/jpeg', 0.9);
}

export function renderTiledOmrPdfBlob(
  quiz: QuizTemplate,
  opts?: {
    fallbackSchoolName?: string;
    fallbackSubject?: string;
    fallbackExamTime?: string;
    arabicNumeralStyle?: ArabicNumeralStyle;
  }
): Blob {
  const pageW = 1190;
  const pageH = 1684;
  const spec = buildSheetSpecFromQuiz(quiz, opts);
  const dims = spec.stripDimensionsCm;

  const canvas = document.createElement('canvas');
  canvas.width = pageW;
  canvas.height = pageH;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, pageW, pageH);

  const pxPerCm = pageW / 21.0;
  const stripW = dims.totalWidthCm * pxPerCm;
  const stripH = dims.totalHeightCm * pxPerCm;
  const gapX = 28;
  const gapY = 24;

  ctx.font = `700 20px ${SANS_FONT}`;
  ctx.fillStyle = INK_DARK;
  ctx.textAlign = 'left';
  ctx.fillText(
    `OPTIGRADE COMPACT OMR STRIPS (${dims.totalWidthCm.toFixed(1)} × ${dims.totalHeightCm.toFixed(1)} cm)`,
    56,
    48
  );
  ctx.font = `400 16px ${SANS_FONT}`;
  ctx.fillStyle = INK_MUTED;
  ctx.fillText(
    'Cut along dashed lines or print as-is. Keep the 4 corner targets unobstructed.',
    56,
    74
  );

  const topStartY = 100;
  const colsPerPage = stripW * 2 + gapX + 80 <= pageW ? 2 : 1;
  const rowsPerPage = Math.max(1, Math.floor((pageH - 42 - topStartY + gapY) / (stripH + gapY)));
  const blockW = colsPerPage * stripW + (colsPerPage - 1) * gapX;
  const startX = Math.max(36, (pageW - blockW) / 2);

  for (let r = 0; r < rowsPerPage; r++) {
    const tileTop = topStartY + r * (stripH + gapY);
    if (tileTop + stripH > pageH - 28 && r > 0) break;
    for (let c = 0; c < colsPerPage; c++) {
      const tileLeft = startX + c * (stripW + gapX);
      ctx.save();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([10, 7]);
      ctx.strokeRect(tileLeft, tileTop, stripW, stripH);
      ctx.restore();

      const padX = stripW * (dims.marginCm / dims.totalWidthCm);
      const padY = stripH * (dims.marginCm / dims.totalHeightCm);
      drawOmrSheetFrame(
        ctx,
        {
          left: tileLeft + padX,
          top: tileTop + padY,
          right: tileLeft + stripW - padX,
          bottom: tileTop + stripH - padY,
        },
        spec
      );
    }
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const imgData = canvas.toDataURL('image/jpeg', 0.94);
  doc.addImage(imgData, 'JPEG', 0, 0, doc.internal.pageSize.getWidth(), doc.internal.pageSize.getHeight());
  return doc.output('blob');
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = (text || ' ').split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      // Break single oversized word if needed
      if (ctx.measureText(word).width > maxWidth) {
        let part = '';
        for (const ch of word) {
          if (ctx.measureText(part + ch).width > maxWidth && part) {
            lines.push(part);
            part = ch;
          } else {
            part += ch;
          }
        }
        current = part;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [' '];
}

export function renderExamDocumentPages(params: {
  quiz: QuizTemplate;
  fallbackSchoolName?: string;
  fallbackSubject?: string;
  fallbackCurriculum?: string;
  fallbackExamTime?: string;
  includeOmrSheetPage?: boolean;
  includeAnswerKeyPage?: boolean;
  pageWidth?: number;
  arabicNumeralStyle?: ArabicNumeralStyle;
}): HTMLCanvasElement[] {
  const {
    quiz,
    fallbackSchoolName = '',
    fallbackSubject = '',
    fallbackCurriculum = '',
    fallbackExamTime = '',
    includeOmrSheetPage = true,
    includeAnswerKeyPage = false,
    pageWidth = 1190,
    arabicNumeralStyle = ArabicNumeralStyle.WESTERN,
  } = params;

  const pageHeight = Math.round((pageWidth * 1684) / 1190);
  const school = (quiz.schoolName || fallbackSchoolName).trim();
  const subject = (quiz.subject || fallbackSubject).trim();
  const curriculum = (quiz.curriculum || fallbackCurriculum).trim();
  const examTime = (quiz.examTime || fallbackExamTime).trim();
  const effQuiz: QuizTemplate = {
    ...quiz,
    schoolName: school,
    subject,
    curriculum,
    examTime,
  };
  const qCount = Math.min(60, Math.max(1, effQuiz.questionCount));
  const examCols = Math.min(3, Math.max(1, effQuiz.examColumnCount || 2));
  const targetPages = Math.min(12, Math.max(0, effQuiz.examPageCount || 0));
  const placements = sanitizeLabelPlacements(effQuiz.labelPlacements);
  const fieldCfg = effQuiz.omrFieldConfig;

  let hasArabicText = [
    school,
    subject,
    curriculum,
    examTime,
    effQuiz.title,
    fieldCfg.customTitleLabel,
    fieldCfg.customNameLabel,
    fieldCfg.customIdLabel,
    fieldCfg.customScoreLabel,
  ].some(hasArabicChars);

  if (!hasArabicText) {
    for (let q = 1; q <= qCount; q++) {
      const c = effQuiz.questionContents[String(q)];
      if (c && (hasArabicChars(c.prompt) || Object.values(c.optionTexts).some(hasArabicChars))) {
        hasArabicText = true;
        break;
      }
    }
  }

  const scale = pageWidth / 1190;
  const marginX = 68 * scale;
  const contentW = Math.max(200, pageWidth - marginX * 2);
  const colGap = examCols > 1 ? 28 * scale : 0;
  const colWidthFloat = Math.max(120, (contentW - colGap * (examCols - 1)) / examCols);
  const footerTopY = pageHeight - 74 * scale;

  const displayExamTime = mapArabicTime(examTime, hasArabicText);
  const arNum = (raw: string) =>
    hasArabicText ? formatArabicNumerals(raw, arabicNumeralStyle) : raw;

  const resolveLabelText = (id: ExamLabelId, pageIdx: number, totalQPages: number): string => {
    switch (id) {
      case ExamLabelId.SCHOOL_NAME:
        return fieldCfg.showSchoolName ? school : '';
      case ExamLabelId.EXAM_TITLE:
        return fieldCfg.showTitle
          ? (fieldCfg.customTitleLabel.trim() || effQuiz.title.trim()) ||
              (hasArabicText ? 'نموذج اختبار' : 'Examination Paper')
          : '';
      case ExamLabelId.SUBJECT: {
        const sPart =
          fieldCfg.showSubject && subject
            ? hasArabicText
              ? `المادة: ${subject}`
              : `Subject: ${subject}`
            : '';
        const cPart =
          fieldCfg.showCurriculum && curriculum
            ? hasArabicText
              ? `المنهج: ${curriculum}`
              : `Curriculum: ${curriculum}`
            : '';
        return [sPart, cPart].filter(Boolean).join('  •  ');
      }
      case ExamLabelId.EXAM_TIME:
        return fieldCfg.showExamTime && displayExamTime
          ? hasArabicText
            ? `المدة: ${arNum(displayExamTime)}`
            : `Time: ${displayExamTime}`
          : '';
      case ExamLabelId.TEMPLATE_CODE:
        return fieldCfg.showCode ? effQuiz.templateCode : '';
      case ExamLabelId.STUDENT_NAME: {
        if (!fieldCfg.showStudentName) return '';
        const lbl =
          fieldCfg.customNameLabel.trim() || (hasArabicText ? 'اسم الطالب' : 'Student Name');
        return `${lbl}: ______________________`;
      }
      case ExamLabelId.STUDENT_ID: {
        if (!fieldCfg.showStudentId) return '';
        const lbl = fieldCfg.customIdLabel.trim() || (hasArabicText ? 'الرقم' : 'ID');
        return `${lbl}: ____________`;
      }
      case ExamLabelId.SCORE_BOX: {
        if (!fieldCfg.showScoreBox) return '';
        const lbl = fieldCfg.customScoreLabel.trim() || (hasArabicText ? 'الدرجة' : 'Score');
        return arNum(`${lbl}: ____ / ${computeQuizMaxScore(effQuiz)}`);
      }
      case ExamLabelId.PAGE_NUMBER:
        return hasArabicText
          ? arNum(`صفحة ${pageIdx} من ${totalQPages}`)
          : `Page ${pageIdx} / ${totalQPages}`;
    }
  };

  const labelsInZone = (zone: ExamLabelZone): ExamLabelId[] =>
    Object.values(ExamLabelId).filter((id) => placements[id] === zone);

  const headerRowMetrics = (rowIdx: number, pageIdx: number, totalQPages: number) => {
    const zones =
      rowIdx === 0
        ? [
            ExamLabelZone.HEADER_TOP_LEFT,
            ExamLabelZone.HEADER_TOP_CENTER,
            ExamLabelZone.HEADER_TOP_RIGHT,
          ]
        : rowIdx === 1
        ? [
            ExamLabelZone.HEADER_MID_LEFT,
            ExamLabelZone.HEADER_MID_CENTER,
            ExamLabelZone.HEADER_MID_RIGHT,
          ]
        : [
            ExamLabelZone.HEADER_BOT_LEFT,
            ExamLabelZone.HEADER_BOT_CENTER,
            ExamLabelZone.HEADER_BOT_RIGHT,
          ];

    const colItems = zones.map((z) =>
      labelsInZone(z)
        .map((id) => ({ id, text: resolveLabelText(id, pageIdx, totalQPages) }))
        .filter((x) => x.text.trim().length > 0)
    );
    const maxLines = Math.max(0, ...colItems.map((c) => c.length));
    if (maxLines === 0) return { rowH: 0, colItems, active: false };
    const hasTitle = colItems.some((c) => c.some((x) => x.id === ExamLabelId.EXAM_TITLE));
    const perLineH = (hasTitle ? 40 : 33) * scale;
    return { rowH: maxLines * perLineH + 6 * scale, colItems, active: true };
  };

  let firstHeaderH = 0;
  let activeRows = 0;
  for (let r = 0; r <= 2; r++) {
    const m = headerRowMetrics(r, 1, Math.max(1, targetPages));
    if (m.active) {
      firstHeaderH += m.rowH;
      activeRows++;
    }
  }
  if (activeRows > 0) firstHeaderH += 38 * scale;

  const firstPageTopY = 54 * scale;
  const firstPageBodyTopY = firstHeaderH > 0 ? firstPageTopY + firstHeaderH + 24 * scale : firstPageTopY;
  const contPageBodyTopY = 98 * scale;
  const bodyBottomY = footerTopY - 20 * scale;
  const firstColAvailH = Math.max(180, bodyBottomY - firstPageBodyTopY);
  const contColAvailH = Math.max(180, bodyBottomY - contPageBodyTopY);

  const omrPlacement = effQuiz.omrPlacement;
  const embedOmrOnPage1 = includeOmrSheetPage && omrPlacement !== OmrBoxPlacement.OFF;
  const omrSpec = buildSheetSpecFromQuiz(
    { ...effQuiz, examTime: displayExamTime },
    { arabicNumeralStyle }
  );
  const omrDims = omrSpec.stripDimensionsCm;
  const pxPerCm = pageWidth / 21.0;
  const omrRawW = omrDims.totalWidthCm * pxPerCm;
  const omrRawH = omrDims.totalHeightCm * pxPerCm;
  const omrFitScale = embedOmrOnPage1
    ? Math.min(1, (firstColAvailH * 0.9) / Math.max(1, omrRawH))
    : 1;
  const omrBoxW = omrRawW * omrFitScale;
  const omrBoxH = omrRawH * omrFitScale;
  const omrGapX = 22 * scale;
  const omrGapY = 18 * scale;

  const omrBoxRect = !embedOmrOnPage1
    ? null
    : omrPlacement === OmrBoxPlacement.TOP_RIGHT
    ? {
        left: pageWidth - marginX - omrBoxW,
        top: firstPageBodyTopY,
        right: pageWidth - marginX,
        bottom: firstPageBodyTopY + omrBoxH,
      }
    : omrPlacement === OmrBoxPlacement.TOP_LEFT
    ? {
        left: marginX,
        top: firstPageBodyTopY,
        right: marginX + omrBoxW,
        bottom: firstPageBodyTopY + omrBoxH,
      }
    : omrPlacement === OmrBoxPlacement.BOTTOM_RIGHT
    ? {
        left: pageWidth - marginX - omrBoxW,
        top: bodyBottomY - omrBoxH,
        right: pageWidth - marginX,
        bottom: bodyBottomY,
      }
    : {
        left: marginX,
        top: bodyBottomY - omrBoxH,
        right: marginX + omrBoxW,
        bottom: bodyBottomY,
      };

  interface FlowSlot {
    x: number;
    y: number;
    width: number;
    height: number;
  }

  const buildBandSlots = (
    bandX: number,
    bandY: number,
    bandW: number,
    bandH: number,
    colsCount: number
  ): FlowSlot[] => {
    if (bandW < 150 * scale || bandH < 90 * scale) return [];
    const cCount = Math.min(3, Math.max(1, colsCount));
    const gap = cCount > 1 ? 24 * scale : 0;
    const eachW = Math.max(100, (bandW - gap * (cCount - 1)) / cCount);
    const list: FlowSlot[] = [];
    for (let logical = 0; logical < cCount; logical++) {
      const visualCol = hasArabicText ? cCount - 1 - logical : logical;
      list.push({
        x: bandX + visualCol * (eachW + gap),
        y: bandY,
        width: eachW,
        height: bandH,
      });
    }
    return list;
  };

  const buildPageSlots = (pageIdx: number): FlowSlot[] => {
    if (pageIdx > 0 || !omrBoxRect) {
      const topY = pageIdx === 0 ? firstPageBodyTopY : contPageBodyTopY;
      const availH = pageIdx === 0 ? firstColAvailH : contColAvailH;
      return buildBandSlots(marginX, topY, contentW, availH, examCols);
    }
    const isOmrTop =
      omrPlacement === OmrBoxPlacement.TOP_RIGHT || omrPlacement === OmrBoxPlacement.TOP_LEFT;
    if (examCols >= 2) {
      const baseCols = buildBandSlots(marginX, firstPageBodyTopY, contentW, firstColAvailH, examCols);
      const omrLeftGuard = omrBoxRect.left - 8 * scale;
      const omrRightGuard = omrBoxRect.right + 8 * scale;
      return baseCols
        .map((col) => {
          const overlaps = col.x < omrRightGuard && col.x + col.width > omrLeftGuard;
          if (!overlaps) return col;
          if (isOmrTop) {
            const top = omrBoxRect.bottom + omrGapY;
            const h = bodyBottomY - top;
            return h >= 90 * scale ? { x: col.x, y: top, width: col.width, height: h } : null;
          }
          const h = omrBoxRect.top - omrGapY - firstPageBodyTopY;
          return h >= 90 * scale
            ? { x: col.x, y: firstPageBodyTopY, width: col.width, height: h }
            : null;
        })
        .filter((x): x is FlowSlot => x !== null);
    }

    const omrWidth = omrBoxRect.right - omrBoxRect.left;
    const omrHeight = omrBoxRect.bottom - omrBoxRect.top;
    const sideW = contentW - omrWidth - omrGapX;
    const sideX =
      omrBoxRect.left > marginX + contentW * 0.35 ? marginX : omrBoxRect.right + omrGapX;
    const sideSlots = buildBandSlots(sideX, omrBoxRect.top, sideW, omrHeight, 1);
    const remSlots = isOmrTop
      ? buildBandSlots(
          marginX,
          omrBoxRect.bottom + omrGapY,
          contentW,
          Math.max(0, bodyBottomY - (omrBoxRect.bottom + omrGapY)),
          1
        )
      : buildBandSlots(
          marginX,
          firstPageBodyTopY,
          contentW,
          Math.max(0, omrBoxRect.top - omrGapY - firstPageBodyTopY),
          1
        );
    return isOmrTop ? [...sideSlots, ...remSlots] : [...remSlots, ...sideSlots];
  };

  // Scratch context for text measurements
  const scratchCanvas = document.createElement('canvas');
  scratchCanvas.width = 100;
  scratchCanvas.height = 100;
  const mCtx = scratchCanvas.getContext('2d')!;

  interface MeasuredQuestion {
    qNum: number;
    isTextAnswer: boolean;
    slotWidth: number;
    promptLines: string[];
    promptLineH: number;
    optionLayouts: { code: string; lines: string[]; lineH: number; blockH: number }[];
    blockHeight: number;
    textScale: number;
  }

  const measureQuestion = (q: number, slotWidth: number, fontMul: number): MeasuredQuestion => {
    const slotWInt = Math.max(100, Math.round(slotWidth));
    const widthShrink =
      slotWidth < 400 * scale ? 0.84 : slotWidth < 620 * scale ? 0.92 : 1.0;
    const eff = scale * fontMul * widthShrink;
    const promptFontSize = 24 * eff;
    const optFontSize = 21 * eff;
    const promptLineH = promptFontSize * 1.28;
    const optLineH = optFontSize * 1.26;
    const bubbleIndent = 46 * eff;
    const optionAvailW = Math.max(70, slotWInt - bubbleIndent - 10 * eff);

    const qType = getQuizTypeFor(effQuiz, q);
    const opts = getQuizValidOptionsFor(effQuiz, q);
    const content = effQuiz.questionContents[String(q)];
    const promptBody =
      content?.prompt?.trim() || (hasArabicText ? arNum(`سؤال ${q}`) : `Question ${q}`);
    const promptPrefix = hasArabicText && hasArabicChars(promptBody) ? '\u200F' : '';
    const promptFull = `${promptPrefix}${arNum(String(q))}. ${promptBody}`;

    mCtx.font = `700 ${promptFontSize}px ${SANS_FONT}`;
    const promptLines = wrapTextLines(mCtx, promptFull, slotWInt);

    mCtx.font = `400 ${optFontSize}px ${SANS_FONT}`;
    const optionLayouts: { code: string; lines: string[]; lineH: number; blockH: number }[] = [];
    if (qType === QuestionType.YES_NO) {
      const isAr = hasArabicText || hasArabicChars(promptBody);
      const yLines = wrapTextLines(mCtx, isAr ? 'نعم' : 'Yes', optionAvailW);
      const nLines = wrapTextLines(mCtx, isAr ? 'لا' : 'No', optionAvailW);
      optionLayouts.push({
        code: 'Y',
        lines: yLines,
        lineH: optLineH,
        blockH: Math.max(yLines.length * optLineH, 26 * eff),
      });
      optionLayouts.push({
        code: 'N',
        lines: nLines,
        lineH: optLineH,
        blockH: Math.max(nLines.length * optLineH, 26 * eff),
      });
    } else if (qType !== QuestionType.TEXT_ANSWER) {
      for (const opt of opts) {
        const optTxt =
          content?.optionTexts[opt]?.trim() ||
          (hasArabicText ? `خيار ${opt}` : `Option ${opt}`);
        const lines = wrapTextLines(mCtx, optTxt, optionAvailW);
        optionLayouts.push({
          code: opt,
          lines,
          lineH: optLineH,
          blockH: Math.max(lines.length * optLineH, 26 * eff),
        });
      }
    }

    const promptH = promptLines.length * promptLineH;
    const optionsBlockH =
      qType === QuestionType.TEXT_ANSWER
        ? 84 * eff
        : optionLayouts.reduce((acc, o) => acc + o.blockH + 6 * eff, 0);

    return {
      qNum: q,
      isTextAnswer: qType === QuestionType.TEXT_ANSWER,
      slotWidth,
      promptLines,
      promptLineH,
      optionLayouts,
      blockHeight: promptH + 10 * eff + optionsBlockH + 14 * eff,
      textScale: eff,
    };
  };

  interface PlacedPage {
    slots: FlowSlot[];
    slotItems: MeasuredQuestion[][];
  }

  const greedyPaginate = (fontMul: number): PlacedPage[] => {
    const pages: PlacedPage[] = [];
    const addPage = (pIdx: number): PlacedPage => {
      const slots = buildPageSlots(pIdx);
      const p: PlacedPage = { slots, slotItems: slots.map(() => []) };
      pages.push(p);
      return p;
    };
    let curPageIdx = 0;
    let curPage = addPage(0);
    let curSlotIdx = 0;
    let curY = 0;

    for (let q = 1; q <= qCount; q++) {
      let placed = false;
      while (!placed) {
        if (curSlotIdx >= curPage.slots.length) {
          curPageIdx++;
          curPage = addPage(curPageIdx);
          curSlotIdx = 0;
          curY = 0;
        }
        const slot = curPage.slots[curSlotIdx];
        const blk = measureQuestion(q, slot.width, fontMul);
        if (curY === 0 || curY + blk.blockHeight <= slot.height) {
          curPage.slotItems[curSlotIdx].push(blk);
          curY += blk.blockHeight;
          placed = true;
        } else {
          curSlotIdx++;
          curY = 0;
        }
      }
    }
    return pages;
  };

  const distributeIntoTargetPages = (fontMul: number, pageTarget: number): PlacedPage[] => {
    const refHeights = Array.from({ length: qCount }, (_, i) =>
      measureQuestion(i + 1, colWidthFloat, fontMul).blockHeight
    );
    const pages: PlacedPage[] = Array.from({ length: pageTarget }, (_, pIdx) => {
      const slots = buildPageSlots(pIdx);
      return { slots, slotItems: slots.map(() => []) };
    });
    const pageCaps = pages.map((p) =>
      Math.max(
        1,
        p.slots.reduce((acc, s) => acc + s.height * (s.width / colWidthFloat), 0)
      )
    );
    const totalCap = Math.max(1, pageCaps.reduce((a, b) => a + b, 0));
    const totalW = Math.max(1, refHeights.reduce((a, b) => a + b, 0));

    const buckets: number[][] = Array.from({ length: pageTarget }, () => []);
    let qIdx = 0;
    for (let p = 0; p < pageTarget; p++) {
      if (qIdx >= qCount) break;
      if (p === pageTarget - 1) {
        while (qIdx < qCount) buckets[p].push(++qIdx);
        break;
      }
      const remPages = pageTarget - p;
      const maxEnd = qCount - (remPages - 1);
      const targetChunk = totalW * (pageCaps[p] / totalCap);
      let acc = 0;
      while (qIdx < maxEnd) {
        const nextH = refHeights[qIdx];
        if (buckets[p].length > 0 && acc + nextH * 0.5 > targetChunk) break;
        buckets[p].push(++qIdx);
        acc += nextH;
      }
    }

    for (let p = 0; p < pageTarget; p++) {
      const pQNums = buckets[p];
      const slots = pages[p].slots;
      if (pQNums.length === 0 || slots.length === 0) continue;
      const totalCapP = Math.max(1, slots.reduce((a, s) => a + s.height, 0));
      const totalH = pQNums.reduce((a, qn) => a + refHeights[qn - 1], 0);
      let sIdx = 0;
      let sY = 0;
      for (let itemPos = 0; itemPos < pQNums.length; itemPos++) {
        const qNum = pQNums[itemPos];
        const remItems = pQNums.length - itemPos;
        const remSlots = slots.length - sIdx - 1;
        const cand = measureQuestion(qNum, slots[sIdx].width, fontMul);
        const targetSlotH = totalH * (slots[sIdx].height / totalCapP);
        if (
          sIdx < slots.length - 1 &&
          pages[p].slotItems[sIdx].length > 0 &&
          remItems >= remSlots + 1 &&
          (sY + cand.blockHeight > slots[sIdx].height || sY + cand.blockHeight * 0.5 > targetSlotH)
        ) {
          sIdx++;
          sY = 0;
        }
        const finalBlk = measureQuestion(qNum, slots[sIdx].width, fontMul);
        pages[p].slotItems[sIdx].push(finalBlk);
        sY += finalBlk.blockHeight;
      }
    }
    return pages;
  };

  let paginated: PlacedPage[];
  if (targetPages <= 0) {
    paginated = greedyPaginate(1.0);
  } else {
    const scales = [1.0, 0.9, 0.82, 0.74, 0.66, 0.58];
    let chosenScale = 0.58;
    let chosenGreedy = greedyPaginate(0.58);
    for (const s of scales) {
      const g = greedyPaginate(s);
      if (g.length <= targetPages) {
        chosenScale = s;
        chosenGreedy = g;
        break;
      }
    }
    paginated =
      chosenGreedy.length <= targetPages
        ? distributeIntoTargetPages(chosenScale, targetPages)
        : chosenGreedy;
  }

  const totalQuestionPages = Math.max(1, paginated.length);
  const totalBookletPages = totalQuestionPages + (includeAnswerKeyPage ? 1 : 0);

  const pagesOut: HTMLCanvasElement[] = [];

  const drawPlacedFooter = (ctx: CanvasRenderingContext2D, pageIndex: number) => {
    ctx.strokeStyle = RULE_GRAY;
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(marginX, footerTopY - 10 * scale);
    ctx.lineTo(pageWidth - marginX, footerTopY - 10 * scale);
    ctx.stroke();

    const fZones: [ExamLabelZone, number, CanvasTextAlign][] = [
      [ExamLabelZone.FOOTER_LEFT, marginX, 'left'],
      [ExamLabelZone.FOOTER_CENTER, pageWidth / 2, 'center'],
      [ExamLabelZone.FOOTER_RIGHT, pageWidth - marginX, 'right'],
    ];
    ctx.font = `400 ${19 * scale}px ${SANS_FONT}`;
    ctx.fillStyle = INK_MUTED;
    let drewPageNum = false;
    for (const [zone, xPos, align] of fZones) {
      const items = labelsInZone(zone)
        .map((id) => {
          if (id === ExamLabelId.PAGE_NUMBER) drewPageNum = true;
          return resolveLabelText(id, pageIndex, totalBookletPages);
        })
        .filter((s) => s.trim().length > 0);
      if (items.length > 0) {
        ctx.textAlign = align;
        ctx.fillText(items.join('  •  '), xPos, footerTopY + 16 * scale);
      }
    }
    if (!drewPageNum && !placements[ExamLabelId.PAGE_NUMBER]) {
      ctx.textAlign = 'right';
      ctx.fillText(`Page ${pageIndex} / ${totalBookletPages}`, pageWidth - marginX, footerTopY + 16 * scale);
    }
  };

  for (let pIdx = 0; pIdx < totalQuestionPages; pIdx++) {
    const pageNum = pIdx + 1;
    const canvas = document.createElement('canvas');
    canvas.width = pageWidth;
    canvas.height = pageHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pageWidth, pageHeight);

    let bodyTopY = firstPageTopY;
    if (pIdx === 0) {
      if (firstHeaderH > 0) {
        ctx.fillStyle = ROW_TINT;
        drawRoundedRect(ctx, marginX, firstPageTopY, pageWidth - marginX * 2, firstHeaderH, 16 * scale);
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = Math.max(1.5, 2 * scale);
        ctx.stroke();

        let curY = firstPageTopY + 24 * scale;
        const innerLeft = marginX + 22 * scale;
        const innerCenter = pageWidth / 2;
        const innerRight = pageWidth - marginX - 22 * scale;
        let drewPrev = false;

        for (let r = 0; r <= 2; r++) {
          const { rowH, colItems, active } = headerRowMetrics(r, pageNum, totalBookletPages);
          if (!active) continue;
          if (r === 2 && drewPrev) {
            ctx.strokeStyle = RULE_GRAY;
            ctx.lineWidth = Math.max(1.5, 2 * scale);
            ctx.beginPath();
            ctx.moveTo(marginX + 18 * scale, curY - 8 * scale);
            ctx.lineTo(pageWidth - marginX - 18 * scale, curY - 8 * scale);
            ctx.stroke();
            curY += 6 * scale;
          }
          const anchors: [number, CanvasTextAlign][] = [
            [innerLeft, 'left'],
            [innerCenter, 'center'],
            [innerRight, 'right'],
          ];
          colItems.forEach((items, colIdx) => {
            const [xAnchor, align] = anchors[colIdx];
            let ly = curY + 18 * scale;
            for (const { id, text } of items) {
              ctx.textAlign = align;
              if (id === ExamLabelId.SCHOOL_NAME) {
                ctx.font = `700 ${24 * scale}px ${SANS_FONT}`;
                ctx.fillStyle = TEAL_ACCENT;
              } else if (id === ExamLabelId.EXAM_TITLE) {
                ctx.font = `700 ${31 * scale}px ${SANS_FONT}`;
                ctx.fillStyle = INK_DARK;
              } else if (id === ExamLabelId.TEMPLATE_CODE) {
                ctx.font = `700 ${21 * scale}px ${MONO_FONT}`;
                ctx.fillStyle = TEAL_ACCENT;
              } else if (id === ExamLabelId.SCORE_BOX) {
                ctx.font = `700 ${20 * scale}px ${SANS_FONT}`;
                ctx.fillStyle = INK_DARK;
              } else {
                ctx.font = `400 ${19 * scale}px ${SANS_FONT}`;
                ctx.fillStyle = INK_MUTED;
              }
              const maxChars = items.length > 1 ? 34 : 48;
              ctx.fillText(text.slice(0, maxChars), xAnchor, ly);
              ly += (id === ExamLabelId.EXAM_TITLE ? 38 : 31) * scale;
            }
          });
          curY += rowH;
          drewPrev = true;
        }
        bodyTopY = firstPageTopY + firstHeaderH + 24 * scale;
      }
    } else {
      const topY = 56 * scale;
      const headText = [
        fieldCfg.showSchoolName ? school : '',
        fieldCfg.showTitle
          ? fieldCfg.customTitleLabel.trim() || effQuiz.title || (hasArabicText ? 'نموذج اختبار' : 'Exam')
          : '',
        fieldCfg.showSubject ? subject : '',
        fieldCfg.showCurriculum ? curriculum : '',
        fieldCfg.showExamTime ? displayExamTime : '',
      ]
        .filter(Boolean)
        .join('  •  ');
      const pageLbl = resolveLabelText(ExamLabelId.PAGE_NUMBER, pageNum, totalBookletPages);
      ctx.font = `400 ${19 * scale}px ${SANS_FONT}`;
      ctx.fillStyle = INK_MUTED;
      if (hasArabicText) {
        ctx.textAlign = 'right';
        ctx.fillText(arNum(headText).slice(0, 78), pageWidth - marginX, topY);
        ctx.textAlign = 'left';
        ctx.fillText(pageLbl, marginX, topY);
      } else {
        ctx.textAlign = 'left';
        ctx.fillText(arNum(headText).slice(0, 78), marginX, topY);
        ctx.textAlign = 'right';
        ctx.fillText(pageLbl, pageWidth - marginX, topY);
      }
      ctx.strokeStyle = RULE_GRAY;
      ctx.lineWidth = Math.max(1.5, 2 * scale);
      ctx.beginPath();
      ctx.moveTo(marginX, topY + 14 * scale);
      ctx.lineTo(pageWidth - marginX, topY + 14 * scale);
      ctx.stroke();
      bodyTopY = contPageBodyTopY;
    }

    // Embedded OMR Box on Page 1
    if (pIdx === 0 && omrBoxRect) {
      const bw = omrBoxRect.right - omrBoxRect.left;
      const bh = omrBoxRect.bottom - omrBoxRect.top;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(omrBoxRect.left, omrBoxRect.top, bw, bh);
      ctx.save();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = Math.max(1.4, 1.8 * scale);
      ctx.setLineDash([9 * scale, 6 * scale]);
      ctx.strokeRect(omrBoxRect.left, omrBoxRect.top, bw, bh);
      ctx.restore();

      const padX = bw * (omrDims.marginCm / omrDims.totalWidthCm);
      const padY = bh * (omrDims.marginCm / omrDims.totalHeightCm);
      drawOmrSheetFrame(
        ctx,
        {
          left: omrBoxRect.left + padX,
          top: omrBoxRect.top + padY,
          right: omrBoxRect.right - padX,
          bottom: omrBoxRect.bottom - padY,
        },
        omrSpec
      );
    }

    if (examCols > 1 && (pIdx > 0 || !omrBoxRect)) {
      ctx.strokeStyle = RULE_GRAY;
      ctx.lineWidth = Math.max(1.5, 2 * scale);
      for (let divIdx = 1; divIdx < examCols; divIdx++) {
        const divX = marginX + divIdx * colWidthFloat + (divIdx - 0.5) * colGap;
        ctx.beginPath();
        ctx.moveTo(divX, bodyTopY);
        ctx.lineTo(divX, bodyBottomY);
        ctx.stroke();
      }
    }

    const placedPage = paginated[pIdx];
    placedPage.slots.forEach((slot, sIdx) => {
      let curY = slot.y;
      for (const blk of placedPage.slotItems[sIdx]) {
        const eff = blk.textScale;
        const promptFontSize = 24 * eff;
        const optFontSize = 21 * eff;
        const bubbleIndent = 46 * eff;

        ctx.font = `700 ${promptFontSize}px ${SANS_FONT}`;
        ctx.fillStyle = INK_DARK;
        ctx.textAlign = hasArabicText ? 'right' : 'left';
        ctx.textBaseline = 'top';
        const promptX = hasArabicText ? slot.x + slot.width : slot.x;
        for (const line of blk.promptLines) {
          ctx.fillText(line, promptX, curY);
          curY += blk.promptLineH;
        }
        curY += 10 * eff;

        if (blk.isTextAnswer) {
          const l1 = curY + 26 * eff;
          const l2 = curY + 60 * eff;
          ctx.strokeStyle = RULE_GRAY;
          ctx.lineWidth = Math.max(1.4, 2 * eff);
          ctx.beginPath();
          ctx.moveTo(slot.x + 10 * eff, l1);
          ctx.lineTo(slot.x + slot.width - 6 * eff, l1);
          ctx.moveTo(slot.x + 10 * eff, l2);
          ctx.lineTo(slot.x + slot.width - 6 * eff, l2);
          ctx.stroke();
          curY += 80 * eff;
        } else {
          const r = 12 * eff;
          for (const opt of blk.optionLayouts) {
            const cx = hasArabicText ? slot.x + slot.width - 22 * eff : slot.x + 22 * eff;
            const cy = curY + r + 1 * eff;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.strokeStyle = INK_DARK;
            ctx.lineWidth = Math.max(1.4, 2 * eff);
            ctx.stroke();

            const lblSz =
              opt.code.length >= 3 ? 10.5 * eff : opt.code.length === 2 ? 12 * eff : 14.5 * eff;
            ctx.font = `700 ${lblSz}px ${SANS_FONT}`;
            ctx.fillStyle = INK_DARK;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(opt.code, cx, cy);

            ctx.font = `400 ${optFontSize}px ${SANS_FONT}`;
            ctx.fillStyle = INK_DARK;
            ctx.textAlign = hasArabicText ? 'right' : 'left';
            ctx.textBaseline = 'top';
            const optTextX = hasArabicText
              ? slot.x + slot.width - bubbleIndent
              : slot.x + bubbleIndent;
            let oy = curY;
            for (const line of opt.lines) {
              ctx.fillText(line, optTextX, oy);
              oy += opt.lineH;
            }
            curY += opt.blockH + 6 * eff;
          }
        }

        curY += 4 * eff;
        ctx.strokeStyle = RULE_GRAY;
        ctx.lineWidth = Math.max(1.4, 2 * eff);
        ctx.beginPath();
        ctx.moveTo(slot.x, curY);
        ctx.lineTo(slot.x + slot.width, curY);
        ctx.stroke();
        curY += 10 * eff;
      }
      ctx.textBaseline = 'alphabetic';
    });

    drawPlacedFooter(ctx, pageNum);
    pagesOut.push(canvas);
  }

  if (includeAnswerKeyPage) {
    const keyCanvas = document.createElement('canvas');
    keyCanvas.width = pageWidth;
    keyCanvas.height = pageHeight;
    const kCtx = keyCanvas.getContext('2d')!;
    kCtx.fillStyle = '#FFFFFF';
    kCtx.fillRect(0, 0, pageWidth, pageHeight);

    kCtx.font = `700 ${30 * scale}px ${SANS_FONT}`;
    kCtx.fillStyle = INK_DARK;
    kCtx.textAlign = 'left';
    kCtx.fillText(`TEACHER ANSWER KEY • ${effQuiz.title}`, marginX, 80 * scale);

    const metaLine = [school, subject, displayExamTime, effQuiz.templateCode]
      .filter(Boolean)
      .join('  •  ');
    kCtx.font = `400 ${19 * scale}px ${SANS_FONT}`;
    kCtx.fillStyle = INK_MUTED;
    kCtx.fillText(arNum(metaLine), marginX, 114 * scale);

    kCtx.strokeStyle = RULE_GRAY;
    kCtx.lineWidth = Math.max(1.5, 2 * scale);
    kCtx.beginPath();
    kCtx.moveTo(marginX, 132 * scale);
    kCtx.lineTo(pageWidth - marginX, 132 * scale);
    kCtx.stroke();

    let ky = 172 * scale;
    kCtx.font = `400 ${20 * scale}px ${MONO_FONT}`;
    kCtx.fillStyle = INK_DARK;
    for (let q = 1; q <= qCount; q++) {
      if (ky > footerTopY - 30 * scale) break;
      const qType = getQuizTypeFor(effQuiz, q);
      const custom = getQuizCustomDefFor(effQuiz, q);
      const keyStr =
        qType === QuestionType.TEXT_ANSWER
          ? effQuiz.textAnswerKeys[String(q)] || '-'
          : (effQuiz.answerKey[String(q)] ?? []).join(', ') || '-';
      const typeName = custom?.name ?? qType;
      kCtx.fillText(
        `Q${String(q).padStart(2, '0')}  [${typeName}]   ->   ${keyStr}`,
        marginX,
        ky
      );
      ky += 30 * scale;
    }

    drawPlacedFooter(kCtx, totalQuestionPages + 1);
    pagesOut.push(keyCanvas);
  }

  return pagesOut;
}

export function renderMultiVersionExamPdfBlob(params: {
  quizzes: QuizTemplate[];
  fallbackSchoolName?: string;
  fallbackSubject?: string;
  fallbackCurriculum?: string;
  fallbackExamTime?: string;
  includeOmrSheetPage?: boolean;
  includeAnswerKeyPage?: boolean;
  arabicNumeralStyle?: ArabicNumeralStyle;
}): Blob {
  const { quizzes, ...rest } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  let first = true;

  for (const quiz of quizzes) {
    const pages = renderExamDocumentPages({ ...rest, quiz });
    for (const canvas of pages) {
      if (!first) doc.addPage();
      first = false;
      doc.addImage(canvas.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, pw, ph);
    }
  }
  return doc.output('blob');
}

export function renderAnalyticsPdfBlob(
  quiz: QuizTemplate,
  analytics: QuizAnalytics,
  results: ScanResult[]
): Blob {
  const pageW = 1190;
  const pageH = 1684;

  const c1Canvas = document.createElement('canvas');
  c1Canvas.width = pageW;
  c1Canvas.height = pageH;
  const c1 = c1Canvas.getContext('2d')!;
  c1.fillStyle = '#FFFFFF';
  c1.fillRect(0, 0, pageW, pageH);

  c1.fillStyle = INK_DARK;
  c1.fillRect(0, 0, pageW, 170);
  c1.fillStyle = '#FFFFFF';
  c1.font = `700 38px ${SANS_FONT}`;
  c1.textAlign = 'left';
  c1.fillText('Performance Analytics Report', 64, 72);
  c1.fillStyle = '#CBD5E1';
  c1.font = `400 20px ${SANS_FONT}`;
  const dateStr = new Date().toLocaleString();
  c1.fillText(`${quiz.title} (${quiz.templateCode})  •  Generated ${dateStr}`, 64, 114);
  c1.fillText(
    `Format: ${quiz.questionCount} Questions  |  Scoring: ${quiz.scoringMode}  |  Max Score: ${computeQuizMaxScore(quiz)}`,
    64,
    146
  );

  c1.fillStyle = INK_DARK;
  c1.font = `700 26px ${SANS_FONT}`;
  c1.fillText(`Class Overview (${analytics.totalStudents} Students)`, 64, 232);

  const kpis = [
    ['Mean Score', `${analytics.meanPercentage}%`],
    ['Median', `${analytics.medianPercentage}%`],
    ['Pass Rate (>=60%)', `${analytics.passRate}%`],
    ['High / Low', `${analytics.highestPercentage}% / ${analytics.lowestPercentage}%`],
  ];
  const cardW = (pageW - 128 - 48) / 4;
  kpis.forEach(([lbl, val], idx) => {
    const left = 64 + idx * (cardW + 16);
    c1.fillStyle = ROW_TINT;
    drawRoundedRect(c1, left, 256, cardW, 110, 16);
    c1.fill();
    c1.fillStyle = INK_MUTED;
    c1.font = `400 18px ${SANS_FONT}`;
    c1.fillText(lbl, left + 20, 294);
    c1.fillStyle = TEAL_ACCENT;
    c1.font = `700 32px ${MONO_FONT}`;
    c1.fillText(val, left + 20, 342);
  });

  c1.fillStyle = INK_DARK;
  c1.font = `700 26px ${SANS_FONT}`;
  c1.fillText('Score Distribution', 64, 434);
  const maxBucket = Math.max(1, ...analytics.buckets.map((b) => b.count));
  const barAreaTop = 468;
  const barAreaBottom = 690;
  const barAreaH = barAreaBottom - barAreaTop;
  const barW = (pageW - 180) / 5;
  analytics.buckets.forEach((b, i) => {
    const bx = 90 + i * barW + barW * 0.2;
    const bw = barW * 0.6;
    const bh = (b.count / maxBucket) * (barAreaH - 40);
    const top = barAreaBottom - bh;
    c1.fillStyle = TEAL_ACCENT;
    drawRoundedRect(c1, bx, top, bw, bh, 10);
    c1.fill();
    c1.fillStyle = INK_DARK;
    c1.font = `700 19px ${MONO_FONT}`;
    c1.textAlign = 'center';
    c1.fillText(String(b.count), bx + bw / 2, top - 10);
    c1.fillText(b.label, bx + bw / 2, barAreaBottom + 30);
  });

  c1.textAlign = 'left';
  c1.fillStyle = INK_DARK;
  c1.font = `700 26px ${SANS_FONT}`;
  c1.fillText('Question Item Analysis', 64, 790);
  let y = 830;
  c1.font = `700 18px ${MONO_FONT}`;
  c1.fillStyle = INK_MUTED;
  c1.fillText('Q#   KEY          CORRECT %   TOP DISTRACTOR   BLANK', 64, y);
  y += 14;
  c1.strokeStyle = RULE_GRAY;
  c1.lineWidth = 2;
  c1.beginPath();
  c1.moveTo(64, y);
  c1.lineTo(pageW - 64, y);
  c1.stroke();
  y += 30;

  c1.font = `400 18px ${MONO_FONT}`;
  c1.fillStyle = INK_DARK;
  for (const stat of analytics.questionStats.slice(0, 22)) {
    const qLabel = String(stat.questionNumber).padStart(2, '0');
    const keyStr = stat.correctOptions.join(',').padEnd(11, ' ');
    const rateStr = `${stat.correctRate}%`.padEnd(10, ' ');
    const distStr = (stat.topDistractor ?? '-').padEnd(15, ' ');
    c1.fillText(`${qLabel}   ${keyStr}  ${rateStr}  ${distStr}  ${stat.blankCount}`, 64, y);
    y += 34;
  }

  const c2Canvas = document.createElement('canvas');
  c2Canvas.width = pageW;
  c2Canvas.height = pageH;
  const c2 = c2Canvas.getContext('2d')!;
  c2.fillStyle = '#FFFFFF';
  c2.fillRect(0, 0, pageW, pageH);

  const quizResults = results
    .filter((r) => r.quizId === quiz.id)
    .sort((a, b) => b.percentage - a.percentage);
  c2.fillStyle = INK_DARK;
  c2.font = `700 26px ${SANS_FONT}`;
  c2.fillText(`Student Grades Roster (${quizResults.length} Students)`, 64, 84);
  let ry = 132;
  c2.font = `700 18px ${MONO_FONT}`;
  c2.fillStyle = INK_MUTED;
  c2.fillText(
    'STUDENT NAME                   ID            SCORE           %        COR / WRG / BLK',
    64,
    ry
  );
  ry += 14;
  c2.strokeStyle = RULE_GRAY;
  c2.lineWidth = 2;
  c2.beginPath();
  c2.moveTo(64, ry);
  c2.lineTo(pageW - 64, ry);
  c2.stroke();
  ry += 32;

  c2.font = `400 18px ${MONO_FONT}`;
  c2.fillStyle = INK_DARK;
  for (const res of quizResults.slice(0, 42)) {
    const name = res.studentName.slice(0, 28).padEnd(30, ' ');
    const code = (res.studentCode || '-').slice(0, 12).padEnd(13, ' ');
    const sc = `${res.score}/${res.maxScore}`.padEnd(15, ' ');
    const pct = `${res.percentage}%`.padEnd(8, ' ');
    const breakdown = `${res.correctCount} / ${res.wrongCount} / ${res.blankCount}`;
    c2.fillText(`${name} ${code} ${sc} ${pct} ${breakdown}`, 64, ry);
    ry += 34;
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  doc.addImage(c1Canvas.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, pw, ph);
  doc.addPage();
  doc.addImage(c2Canvas.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, pw, ph);
  return doc.output('blob');
}

export function renderResultsCsvBlob(quiz: QuizTemplate, results: ScanResult[]): Blob {
  const esc = (s: string) =>
    s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  const rows: string[] = [
    '\uFEFFStudent Name,Student ID,Class,Score,Max Score,Percentage %,Correct,Partial,Wrong,Blank,Confidence %',
  ];
  const quizResults = results
    .filter((r) => r.quizId === quiz.id)
    .sort((a, b) => b.percentage - a.percentage);
  for (const r of quizResults) {
    rows.push(
      [
        esc(r.studentName),
        esc(r.studentCode),
        esc(r.className),
        String(r.score),
        String(r.maxScore),
        String(r.percentage),
        String(r.correctCount),
        String(r.partialCount),
        String(r.wrongCount),
        String(r.blankCount),
        String(Math.round(r.confidence * 100)),
      ].join(',')
    );
  }
  return new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
}

// ---------------------------------------------------------------------------
// Word (.docx) OOXML Generator using JSZip
// ---------------------------------------------------------------------------

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeXmlText(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (
      code === 0x9 ||
      code === 0xa ||
      code === 0xd ||
      (code >= 0x20 && code <= 0xd7ff) ||
      (code >= 0xe000 && code <= 0xfffd)
    ) {
      out += raw[i];
    }
  }
  return out;
}

function paragraphXml(opts: {
  text: string;
  bold?: boolean;
  sizeHalfPt: number;
  colorHex: string;
  hasArabic: boolean;
  align?: 'left' | 'center' | 'right';
  spaceBefore?: number;
  spaceAfter?: number;
  indentDxa?: number;
  keepNext?: boolean;
  styleId?: string;
}): string {
  const clean = escapeXml(sanitizeXmlText(opts.text));
  const bidi = opts.hasArabic ? '<w:bidi/>' : '';
  const rtlRun = opts.hasArabic && hasArabicChars(opts.text) ? '<w:rtl/>' : '';
  const styleXml = opts.styleId ? `<w:pStyle w:val="${opts.styleId}"/>` : '';
  const keepNext = opts.keepNext ? '<w:keepNext/>' : '';
  const boldXml = opts.bold ? '<w:b/><w:bCs/>' : '';
  const indXml =
    opts.indentDxa && opts.indentDxa > 0
      ? opts.hasArabic
        ? `<w:ind w:start="${opts.indentDxa}"/>`
        : `<w:ind w:left="${opts.indentDxa}"/>`
      : '';
  return (
    `<w:p><w:pPr>${styleXml}${bidi}${keepNext}<w:jc w:val="${opts.align ?? 'left'}"/>` +
    `<w:spacing w:before="${opts.spaceBefore ?? 0}" w:after="${opts.spaceAfter ?? 40}"/>${indXml}</w:pPr>` +
    `<w:r><w:rPr>${rtlRun}${boldXml}<w:color w:val="${opts.colorHex}"/>` +
    `<w:sz w:val="${opts.sizeHalfPt}"/><w:szCs w:val="${opts.sizeHalfPt}"/></w:rPr>` +
    `<w:t xml:space="preserve">${clean}</w:t></w:r></w:p>`
  );
}

export async function renderExamDocxBlob(params: {
  quiz: QuizTemplate;
  fallbackSchoolName?: string;
  fallbackSubject?: string;
  fallbackCurriculum?: string;
  fallbackExamTime?: string;
  includeOmrSheetImage?: boolean;
  includeAnswerKeyPage?: boolean;
  arabicNumeralStyle?: ArabicNumeralStyle;
}): Promise<Blob> {
  const {
    quiz,
    fallbackSchoolName = '',
    fallbackSubject = '',
    fallbackCurriculum = '',
    fallbackExamTime = '',
    includeOmrSheetImage = true,
    includeAnswerKeyPage = false,
    arabicNumeralStyle = ArabicNumeralStyle.WESTERN,
  } = params;

  const school = (quiz.schoolName || fallbackSchoolName).trim();
  const subject = (quiz.subject || fallbackSubject).trim();
  const curriculum = (quiz.curriculum || fallbackCurriculum).trim();
  const examTime = (quiz.examTime || fallbackExamTime).trim();
  const effQuiz: QuizTemplate = {
    ...quiz,
    schoolName: school,
    subject,
    curriculum,
    examTime,
  };
  const qCount = Math.min(60, Math.max(1, effQuiz.questionCount));
  const placements = sanitizeLabelPlacements(effQuiz.labelPlacements);
  const cfg = effQuiz.omrFieldConfig;

  let hasArabic = [
    school,
    subject,
    curriculum,
    examTime,
    effQuiz.title,
    cfg.customTitleLabel,
    cfg.customNameLabel,
    cfg.customIdLabel,
    cfg.customScoreLabel,
  ].some(hasArabicChars);
  if (!hasArabic) {
    for (let q = 1; q <= qCount; q++) {
      const c = effQuiz.questionContents[String(q)];
      if (c && (hasArabicChars(c.prompt) || Object.values(c.optionTexts).some(hasArabicChars))) {
        hasArabic = true;
        break;
      }
    }
  }
  const arNum = (raw: string) =>
    hasArabic ? formatArabicNumerals(raw, arabicNumeralStyle) : raw;

  let omrPngBytes: Uint8Array | null = null;
  let omrEmuW = 0;
  let omrEmuH = 0;
  if (includeOmrSheetImage) {
    const omrCanvas = renderSheetPngCanvas(effQuiz, {
      widthPx: 1100,
      arabicNumeralStyle,
    });
    const pngBlob = await new Promise<Blob>((resolve) =>
      omrCanvas.toBlob((b) => resolve(b!), 'image/png')
    );
    omrPngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    const dims = buildSheetSpecFromQuiz(effQuiz, { arabicNumeralStyle }).stripDimensionsCm;
    const targetWidthCm = Math.min(16.5, Math.max(7.5, dims.totalWidthCm));
    const aspectHOverW = omrCanvas.height / Math.max(1, omrCanvas.width);
    const rawH = targetWidthCm * aspectHOverW;
    const fitScale = rawH > 13.5 ? 13.5 / rawH : 1;
    const EMU_PER_CM = 360000;
    omrEmuW = Math.max(1800000, Math.round(targetWidthCm * fitScale * EMU_PER_CM));
    omrEmuH = Math.max(1800000, Math.round(rawH * fitScale * EMU_PER_CM));
  }

  const bidiTag = hasArabic ? '<w:bidi/>' : '';
  const displayExamTime = mapArabicTime(examTime, hasArabic);
  const customScoreLabel = (
    cfg.customScoreLabel.trim() || (hasArabic ? 'الدرجة' : 'Score')
  ).replace(/[:：]+$/, '');
  const customNameLabel = (
    cfg.customNameLabel.trim() || (hasArabic ? 'اسم الطالب' : 'Student Name')
  ).replace(/[:：]+$/, '');
  const customIdLabel = (
    cfg.customIdLabel.trim() || (hasArabic ? 'الرقم' : 'ID')
  ).replace(/[:：]+$/, '');

  const isVisible = (id: ExamLabelId) => {
    if (placements[id] === ExamLabelZone.HIDDEN) return false;
    switch (id) {
      case ExamLabelId.SCHOOL_NAME:
        return cfg.showSchoolName;
      case ExamLabelId.EXAM_TITLE:
        return cfg.showTitle;
      case ExamLabelId.SUBJECT:
        return cfg.showSubject;
      case ExamLabelId.EXAM_TIME:
        return cfg.showExamTime;
      case ExamLabelId.TEMPLATE_CODE:
        return cfg.showCode;
      case ExamLabelId.STUDENT_NAME:
        return cfg.showStudentName;
      case ExamLabelId.STUDENT_ID:
        return cfg.showStudentId;
      case ExamLabelId.SCORE_BOX:
        return cfg.showScoreBox;
      case ExamLabelId.PAGE_NUMBER:
        return true;
    }
  };

  const headerTextFor = (id: ExamLabelId): string => {
    switch (id) {
      case ExamLabelId.SCHOOL_NAME:
        return (
          school ||
          (hasArabic ? 'المدرسة: ______________________' : 'School: ______________________')
        );
      case ExamLabelId.EXAM_TITLE:
        return (
          cfg.customTitleLabel.trim() ||
          effQuiz.title.trim() ||
          (hasArabic ? 'نموذج اختبار' : 'Examination Paper')
        );
      case ExamLabelId.SUBJECT:
        return subject
          ? hasArabic
            ? `المادة: ${subject}`
            : `Subject: ${subject}`
          : hasArabic
          ? 'المادة: ________________'
          : 'Subject: ________________';
      case ExamLabelId.EXAM_TIME:
        return displayExamTime
          ? hasArabic
            ? `المدة: ${arNum(displayExamTime)}`
            : `Time: ${displayExamTime}`
          : hasArabic
          ? 'المدة: ____________'
          : 'Time: ____________';
      case ExamLabelId.TEMPLATE_CODE:
        return effQuiz.templateCode;
      case ExamLabelId.STUDENT_NAME:
        return `${customNameLabel}: _______________________`;
      case ExamLabelId.STUDENT_ID:
        return `${customIdLabel}: ______________`;
      case ExamLabelId.SCORE_BOX:
        return arNum(`${customScoreLabel}: ____ / ${computeQuizMaxScore(effQuiz)}`);
      case ExamLabelId.PAGE_NUMBER:
        return '';
    }
  };

  let bodyXml = '';
  const headerZoneRows = [
    [
      ExamLabelZone.HEADER_TOP_LEFT,
      ExamLabelZone.HEADER_TOP_CENTER,
      ExamLabelZone.HEADER_TOP_RIGHT,
    ],
    [
      ExamLabelZone.HEADER_MID_LEFT,
      ExamLabelZone.HEADER_MID_CENTER,
      ExamLabelZone.HEADER_MID_RIGHT,
    ],
    [
      ExamLabelZone.HEADER_BOT_LEFT,
      ExamLabelZone.HEADER_BOT_CENTER,
      ExamLabelZone.HEADER_BOT_RIGHT,
    ],
  ];
  const colAligns: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
  const colWidths = [3212, 3214, 3212];

  const resolvedRows = headerZoneRows.map((rowZones) =>
    rowZones.map((zone) => {
      const items: { text: string; bold: boolean; sizeHalfPt: number; colorHex: string }[] = [];
      for (const id of Object.values(ExamLabelId)) {
        if (id === ExamLabelId.PAGE_NUMBER || placements[id] !== zone || !isVisible(id)) continue;
        const txt = headerTextFor(id);
        if (!txt) continue;
        const [bold, sizeHalfPt, colorHex] =
          id === ExamLabelId.SCHOOL_NAME
            ? [true, 22, '0D9488']
            : id === ExamLabelId.EXAM_TITLE
            ? [true, 28, '0F172A']
            : id === ExamLabelId.TEMPLATE_CODE
            ? [true, 21, '0D9488']
            : id === ExamLabelId.SCORE_BOX
            ? [true, 21, '0F172A']
            : [false, 21, '334155'];
        items.push({ text: txt, bold, sizeHalfPt, colorHex });
      }
      return items;
    })
  );

  const nonEmptyRows = resolvedRows
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => r.some((c) => c.length > 0));

  if (nonEmptyRows.length > 0) {
    bodyXml +=
      `<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblLayout w:type="fixed"/>` +
      `<w:tblBorders><w:top w:val="single" w:sz="8" w:space="0" w:color="0D9488"/>` +
      `<w:bottom w:val="single" w:sz="12" w:space="0" w:color="0D9488"/>` +
      `<w:left w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>` +
      `<w:right w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>` +
      `<w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders></w:tblPr>` +
      `<w:tblGrid><w:gridCol w:w="3212"/><w:gridCol w:w="3214"/><w:gridCol w:w="3212"/></w:tblGrid>`;
    nonEmptyRows.forEach(({ r, idx }) => {
      const fillHex = idx === 2 ? 'F1F5F9' : 'F8FAFC';
      bodyXml += '<w:tr>';
      r.forEach((items, cIdx) => {
        bodyXml += `<w:tc><w:tcPr><w:tcW w:w="${colWidths[cIdx]}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${fillHex}"/></w:tcPr>`;
        if (items.length === 0) {
          bodyXml += `<w:p><w:pPr>${bidiTag}<w:spacing w:before="0" w:after="0"/></w:pPr></w:p>`;
        } else {
          items.forEach((it) => {
            bodyXml += paragraphXml({
              text: it.text,
              bold: it.bold,
              sizeHalfPt: it.sizeHalfPt,
              colorHex: it.colorHex,
              hasArabic,
              align: colAligns[cIdx],
              spaceBefore: 25,
              spaceAfter: 35,
            });
          });
        }
        bodyXml += '</w:tc>';
      });
      bodyXml += '</w:tr>';
    });
    bodyXml += `</w:tbl><w:p><w:pPr>${bidiTag}<w:spacing w:before="0" w:after="60"/></w:pPr></w:p>`;
  }

  if (omrPngBytes) {
    const caption = hasArabic
      ? arNum(`ورقة الإجابة الآلية (${effQuiz.templateCode}) — ظلّل الدائرة بالكامل داخل هذا الإطار`)
      : `OMR Answer Sheet (${effQuiz.templateCode}) — Fill bubbles darkly inside the 4 corner markers`;
    bodyXml += paragraphXml({
      text: caption,
      bold: true,
      sizeHalfPt: 19,
      colorHex: '0D9488',
      hasArabic,
      align: 'center',
      spaceBefore: 80,
      spaceAfter: 60,
      keepNext: true,
    });
    bodyXml +=
      `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="40" w:after="140"/></w:pPr><w:r><w:drawing>` +
      `<wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${omrEmuW}" cy="${omrEmuH}"/>` +
      `<wp:docPr id="1" name="OptiGrade OMR Sheet"/>` +
      `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
      `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
      `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
      `<pic:nvPicPr><pic:cNvPr id="1" name="omr_sheet.png"/><pic:cNvPicPr/></pic:nvPicPr>` +
      `<pic:blipFill><a:blip r:embed="rIdOmr"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
      `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${omrEmuW}" cy="${omrEmuH}"/></a:xfrm>` +
      `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>` +
      `</wp:inline></w:drawing></w:r></w:p>`;
  }

  bodyXml += paragraphXml({
    text: hasArabic ? arNum(`الأسئلة (${qCount} سؤال)`) : `Questions (${qCount} Questions)`,
    bold: true,
    sizeHalfPt: 26,
    colorHex: '0F172A',
    hasArabic,
    align: hasArabic ? 'right' : 'left',
    spaceBefore: 180,
    spaceAfter: 100,
    keepNext: true,
  });

  for (let q = 1; q <= qCount; q++) {
    const qType = getQuizTypeFor(effQuiz, q);
    const opts = getQuizValidOptionsFor(effQuiz, q);
    const content = effQuiz.questionContents[String(q)];
    const promptBody =
      content?.prompt?.trim() || (hasArabic ? arNum(`سؤال ${q}`) : `Question ${q}`);
    bodyXml += paragraphXml({
      text: `${arNum(String(q))}. ${promptBody}`,
      bold: true,
      sizeHalfPt: 23,
      colorHex: '0F172A',
      hasArabic,
      align: hasArabic ? 'right' : 'left',
      spaceBefore: 120,
      spaceAfter: 40,
      keepNext: true,
    });

    if (qType === QuestionType.TEXT_ANSWER) {
      bodyXml += paragraphXml({
        text: hasArabic
          ? 'الإجابة: ________________________________________________'
          : 'Answer: ________________________________________________',
        sizeHalfPt: 21,
        colorHex: '475569',
        hasArabic,
        align: hasArabic ? 'right' : 'left',
        spaceBefore: 20,
        spaceAfter: 80,
        indentDxa: 360,
      });
    } else if (qType === QuestionType.YES_NO) {
      bodyXml += paragraphXml({
        text: hasArabic ? '(Y) نعم      (N) لا' : '( Y ) Yes      ( N ) No',
        sizeHalfPt: 21,
        colorHex: '334155',
        hasArabic,
        align: hasArabic ? 'right' : 'left',
        spaceBefore: 20,
        spaceAfter: 60,
        indentDxa: 360,
      });
    } else {
      for (const opt of opts) {
        const optTxt =
          content?.optionTexts[opt]?.trim() ||
          (hasArabic ? `خيار ${opt}` : `Option ${opt}`);
        bodyXml += paragraphXml({
          text: `${opt}. ${optTxt}`,
          sizeHalfPt: 21,
          colorHex: '334155',
          hasArabic,
          align: hasArabic ? 'right' : 'left',
          spaceBefore: 10,
          spaceAfter: 25,
          indentDxa: 540,
        });
      }
    }
  }

  if (includeAnswerKeyPage) {
    bodyXml += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    bodyXml += paragraphXml({
      text: hasArabic
        ? `مفتاح إجابات المعلم — ${effQuiz.title} (${effQuiz.templateCode})`
        : `Teacher Answer Key — ${effQuiz.title} (${effQuiz.templateCode})`,
      bold: true,
      sizeHalfPt: 28,
      colorHex: '0D9488',
      hasArabic,
      align: hasArabic ? 'right' : 'left',
      spaceBefore: 80,
      spaceAfter: 140,
      keepNext: true,
    });
    for (let q = 1; q <= qCount; q++) {
      const qType = getQuizTypeFor(effQuiz, q);
      const ans =
        qType === QuestionType.TEXT_ANSWER
          ? effQuiz.textAnswerKeys[String(q)] || '-'
          : (effQuiz.answerKey[String(q)] ?? []).join(', ') || '-';
      bodyXml += paragraphXml({
        text: `${arNum(String(q))}. ${ans}`,
        sizeHalfPt: 22,
        colorHex: '0F172A',
        hasArabic,
        align: hasArabic ? 'right' : 'left',
        spaceBefore: 20,
        spaceAfter: 40,
      });
    }
  }

  const documentXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ` +
    `xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ` +
    `xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ` +
    `xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>` +
    bodyXml +
    `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>` +
    `<w:pgMar w:top="1020" w:right="1020" w:bottom="1020" w:left="1020" w:header="450" w:footer="450" w:gutter="0"/>` +
    `${bidiTag}</w:sectPr></w:body></w:document>`;

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    (omrPngBytes ? `<Default Extension="png" ContentType="image/png"/>` : '') +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
    `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>` +
    `</Types>`;

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
    `</Relationships>`;

  const docRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    (omrPngBytes
      ? `<Relationship Id="rIdOmr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/omr_sheet.png"/>`
      : '') +
    `</Relationships>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    `<w:docDefaults><w:rPrDefault><w:rPr>` +
    `<w:rFonts w:ascii="${hasArabic ? 'Arial' : 'Calibri'}" w:hAnsi="${hasArabic ? 'Arial' : 'Calibri'}" w:cs="${hasArabic ? 'Arial' : 'Calibri'}"/>` +
    `<w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`;

  const zip = new JSZip();
  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('_rels/.rels', rootRelsXml);
  zip.file('word/styles.xml', stylesXml);
  zip.file('word/_rels/document.xml.rels', docRelsXml);
  if (omrPngBytes) zip.file('word/media/omr_sheet.png', omrPngBytes);
  zip.file('word/document.xml', documentXml);
  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
