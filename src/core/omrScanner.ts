import {
  OmrScanOutput,
  QuestionBubbleScore,
  ScanStatus,
  SheetCorners,
} from '../types/models';
import {
  BubbleTarget,
  SheetSpec,
  computeBubblePositions,
  computeTextBoxTargets,
} from './omrGeometry';

export interface Point2f {
  x: number;
  y: number;
}

interface MarkerCandidate {
  cx: number;
  cy: number;
  size: number;
  score: number;
}

interface QuadMatch {
  corners: SheetCorners;
  homography: number[];
  quality: number;
}

export interface StabilityUpdate {
  readyToCapture: boolean;
  stableFrames: number;
  requiredFrames: number;
  hasFourCorners: boolean;
  isSteady: boolean;
}

function dist(a: Point2f, b: Point2f): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function largestMarkerShift(current: SheetCorners, previous: SheetCorners): number {
  const now = [current.topLeft, current.topRight, current.bottomRight, current.bottomLeft];
  const before = [
    previous.topLeft,
    previous.topRight,
    previous.bottomRight,
    previous.bottomLeft,
  ];
  let bestTurn = Infinity;
  for (let turn = 0; turn < 4; turn++) {
    let maxD = 0;
    for (let i = 0; i < 4; i++) {
      const a = now[i];
      const b = before[(i + turn) % 4];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > maxD) maxD = d;
    }
    if (maxD < bestTurn) bestTurn = maxD;
  }
  return bestTurn;
}

export function solveHomography(src: Point2f[], dst: Point2f[]): number[] | null {
  if (src.length !== 4 || dst.length !== 4) return null;
  const a: number[][] = Array.from({ length: 8 }, () => new Array(9).fill(0));
  for (let i = 0; i < 4; i++) {
    const u = src[i].x;
    const v = src[i].y;
    const x = dst[i].x;
    const y = dst[i].y;

    a[2 * i][0] = u;
    a[2 * i][1] = v;
    a[2 * i][2] = 1;
    a[2 * i][6] = -u * x;
    a[2 * i][7] = -v * x;
    a[2 * i][8] = x;

    a[2 * i + 1][3] = u;
    a[2 * i + 1][4] = v;
    a[2 * i + 1][5] = 1;
    a[2 * i + 1][6] = -u * y;
    a[2 * i + 1][7] = -v * y;
    a[2 * i + 1][8] = y;
  }

  for (let col = 0; col < 8; col++) {
    let pivot = col;
    let maxVal = Math.abs(a[col][col]);
    for (let r = col + 1; r < 8; r++) {
      const val = Math.abs(a[r][col]);
      if (val > maxVal) {
        maxVal = val;
        pivot = r;
      }
    }
    if (maxVal < 1e-9) return null;
    if (pivot !== col) {
      const tmp = a[col];
      a[col] = a[pivot];
      a[pivot] = tmp;
    }
    const div = a[col][col];
    for (let c = col; c <= 8; c++) a[col][c] /= div;
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const factor = a[r][col];
      if (factor !== 0) {
        for (let c = col; c <= 8; c++) a[r][c] -= factor * a[col][c];
      }
    }
  }

  return [
    a[0][8],
    a[1][8],
    a[2][8],
    a[3][8],
    a[4][8],
    a[5][8],
    a[6][8],
    a[7][8],
    1,
  ];
}

export function applyHomography(h: number[], u: number, v: number): Point2f {
  const denom = h[6] * u + h[7] * v + h[8];
  if (Math.abs(denom) < 1e-9) return { x: 0, y: 0 };
  return {
    x: (h[0] * u + h[1] * v + h[2]) / denom,
    y: (h[3] * u + h[4] * v + h[5]) / denom,
  };
}

function hasSufficientSheetContrast(lum: Float32Array, w: number, h: number): boolean {
  const hist = new Int32Array(256);
  const step = w * h > 160000 ? 2 : 1;
  let total = 0;
  for (let y = 0; y < h; y += step) {
    const rowOff = y * w;
    for (let x = 0; x < w; x += step) {
      const v = Math.min(255, Math.max(0, Math.round(lum[rowOff + x])));
      hist[v]++;
      total++;
    }
  }
  if (total === 0) return false;
  const p5Target = Math.floor(total * 0.05);
  const p95Target = Math.floor(total * 0.95);
  let acc = 0;
  let p5 = 0;
  let p95 = 255;
  let foundP5 = false;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (!foundP5 && acc >= p5Target) {
      p5 = i;
      foundP5 = true;
    }
    if (acc >= p95Target) {
      p95 = i;
      break;
    }
  }
  return p95 >= 75 && p95 - p5 >= 38;
}

function rectSum(
  integral: Float64Array,
  w: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): number {
  const br = integral[y1 * w + x1];
  const top = y0 > 0 ? integral[(y0 - 1) * w + x1] : 0;
  const left = x0 > 0 ? integral[y1 * w + (x0 - 1)] : 0;
  const tl = x0 > 0 && y0 > 0 ? integral[(y0 - 1) * w + (x0 - 1)] : 0;
  return br - top - left + tl;
}

function scoreConcentricMarker(
  lum: Float32Array,
  bin: Uint8Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  bw: number,
  bh: number
): number {
  let coreDark = 0;
  let coreTotal = 0;
  let coreLumSum = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const px = Math.min(w - 1, Math.max(0, Math.round(cx + dx * bw * 0.055)));
      const py = Math.min(h - 1, Math.max(0, Math.round(cy + dy * bh * 0.055)));
      const idx = py * w + px;
      coreTotal++;
      coreLumSum += lum[idx];
      if (bin[idx] === 1) coreDark++;
    }
  }
  const coreScore = coreDark / coreTotal;
  const meanCoreLum = coreLumSum / coreTotal;

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  let whiteRingLight = 0;
  let whiteLumSum = 0;
  let outerRingDark = 0;
  let outerLumSum = 0;
  for (const [dx, dy] of dirs) {
    const wx = Math.min(w - 1, Math.max(0, Math.round(cx + dx * bw * 0.235)));
    const wy = Math.min(h - 1, Math.max(0, Math.round(cy + dy * bh * 0.235)));
    const wIdx = wy * w + wx;
    whiteLumSum += lum[wIdx];
    if (bin[wIdx] === 0) whiteRingLight++;

    const ox = Math.min(w - 1, Math.max(0, Math.round(cx + dx * bw * 0.415)));
    const oy = Math.min(h - 1, Math.max(0, Math.round(cy + dy * bh * 0.415)));
    const oIdx = oy * w + ox;
    outerLumSum += lum[oIdx];
    if (bin[oIdx] === 1) outerRingDark++;
  }

  const whiteScore = whiteRingLight / 8;
  const outerScore = outerRingDark / 8;
  const meanWhiteLum = whiteLumSum / 8;
  const meanOuterLum = outerLumSum / 8;

  if (coreScore < 0.62 || whiteScore < 0.62 || outerScore < 0.62) return 0;
  if (meanWhiteLum < 82) return 0;
  if (meanWhiteLum - meanCoreLum < 32 || meanWhiteLum - meanOuterLum < 28) return 0;

  const contrastBonus = Math.min(
    1,
    Math.max(0, (meanWhiteLum - Math.max(meanCoreLum, meanOuterLum) - 28) / 120)
  );
  return coreScore * 0.25 + whiteScore * 0.3 + outerScore * 0.3 + contrastBonus * 0.15;
}

function detectFiducialCandidates(
  lum: Float32Array,
  bin: Uint8Array,
  w: number,
  h: number
): MarkerCandidate[] {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  const minDim = Math.min(w, h);
  const minSize = Math.max(6, Math.round(minDim * 0.011));
  const maxSize = Math.max(24, Math.round(minDim * 0.18));

  const candidates: MarkerCandidate[] = [];

  for (let y = 2; y < h - 2; y++) {
    const rowOff = y * w;
    for (let x = 2; x < w - 2; x++) {
      const startIdx = rowOff + x;
      if (bin[startIdx] !== 1 || visited[startIdx]) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = startIdx;
      visited[startIdx] = 1;

      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let count = 0;
      let sumX = 0;
      let sumY = 0;

      while (head < tail) {
        const curr = queue[head++];
        const cy = Math.floor(curr / w);
        const cx = curr % w;
        count++;
        sumX += cx;
        sumY += cy;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        if (count > maxSize * maxSize) continue;

        if (cx > 0) {
          const n = curr - 1;
          if (bin[n] === 1 && !visited[n]) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cx < w - 1) {
          const n = curr + 1;
          if (bin[n] === 1 && !visited[n]) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy > 0) {
          const n = curr - w;
          if (bin[n] === 1 && !visited[n]) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy < h - 1) {
          const n = curr + w;
          if (bin[n] === 1 && !visited[n]) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      if (bw < minSize || bw > maxSize || bh < minSize || bh > maxSize) continue;

      const aspect = bw / bh;
      if (aspect < 0.62 || aspect > 1.62) continue;

      const fillRatio = count / (bw * bh);
      if (fillRatio < 0.3 || fillRatio > 0.9) continue;

      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const estSize = Math.min(
        Math.max(bw, bh),
        Math.max(Math.min(bw, bh) * 0.72, Math.sqrt(count / 0.64))
      );

      const concentricScore = scoreConcentricMarker(lum, bin, w, h, cx, cy, estSize, estSize);
      if (concentricScore >= 0.64) {
        const coreHalf = Math.max(1, Math.round(estSize * 0.18));
        let coreSumX = 0;
        let coreSumY = 0;
        let coreN = 0;
        const cMinX = Math.max(0, Math.round(cx) - coreHalf);
        const cMaxX = Math.min(w - 1, Math.round(cx) + coreHalf);
        const cMinY = Math.max(0, Math.round(cy) - coreHalf);
        const cMaxY = Math.min(h - 1, Math.round(cy) + coreHalf);
        for (let py = cMinY; py <= cMaxY; py++) {
          const pOff = py * w;
          for (let px = cMinX; px <= cMaxX; px++) {
            if (bin[pOff + px] === 1) {
              coreSumX += px;
              coreSumY += py;
              coreN++;
            }
          }
        }
        const refinedCx = sumX / count;
        const refinedCy = sumY / count;
        const finalCx =
          coreN >= 2
            ? (coreSumX / coreN) * 0.5 + cx * 0.3 + refinedCx * 0.2
            : cx * 0.65 + refinedCx * 0.35;
        const finalCy =
          coreN >= 2
            ? (coreSumY / coreN) * 0.5 + cy * 0.3 + refinedCy * 0.2
            : cy * 0.65 + refinedCy * 0.35;
        const sizeScore = 1 - Math.abs(aspect - 1) * 0.5;
        candidates.push({
          cx: finalCx,
          cy: finalCy,
          size: estSize,
          score: concentricScore * 0.8 + sizeScore * 0.2,
        });
      }
    }
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, 14);
}

function isConvexQuad(p0: Point2f, p1: Point2f, p2: Point2f, p3: Point2f): boolean {
  const pts = [p0, p1, p2, p3];
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    const c = pts[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-3) return false;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return false;
  }
  return true;
}

function quadArea(p0: Point2f, p1: Point2f, p2: Point2f, p3: Point2f): number {
  const s1 = p0.x * p1.y + p1.x * p2.y + p2.x * p3.y + p3.x * p0.y;
  const s2 = p0.y * p1.x + p1.y * p2.x + p2.y * p3.x + p3.y * p0.x;
  return Math.abs(s1 - s2) * 0.5;
}

function hasLightPaperInterior(
  lum: Float32Array,
  w: number,
  h: number,
  homography: number[]
): boolean {
  const grid = [0.16, 0.33, 0.5, 0.67, 0.84];
  const samples: number[] = [];
  let brightCount = 0;
  for (const v of grid) {
    for (const u of grid) {
      const pt = applyHomography(homography, u, v);
      const px = Math.round(pt.x);
      const py = Math.round(pt.y);
      if (px < 0 || px >= w || py < 0 || py >= h) return false;
      const l = lum[py * w + px];
      samples.push(l);
      if (l >= 80) brightCount++;
    }
  }
  samples.sort((a, b) => a - b);
  return brightCount >= 14 && samples[18] >= 95;
}

function ringCoverage(
  lum: Float32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  r: number
): number {
  const paperReach = r * 1.45;
  if (cx - paperReach < 0 || cy - paperReach < 0 || cx + paperReach > w - 1 || cy + paperReach > h - 1) {
    return 0;
  }
  const directions = 16;
  const paper = new Float32Array(directions);
  const darkest = new Float32Array(directions);

  for (let i = 0; i < directions; i++) {
    const angle = i * ((2 * Math.PI) / directions);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const px = Math.min(w - 1, Math.max(0, Math.round(cx + dx * paperReach)));
    const py = Math.min(h - 1, Math.max(0, Math.round(cy + dy * paperReach)));
    paper[i] = lum[py * w + px];
    let d = 255;
    for (let step = 0; step <= 6; step++) {
      const s = r * (0.78 + step * 0.07);
      const sx = Math.min(w - 1, Math.max(0, Math.round(cx + dx * s)));
      const sy = Math.min(h - 1, Math.max(0, Math.round(cy + dy * s)));
      const v = lum[sy * w + sx];
      if (v < d) d = v;
    }
    darkest[i] = d;
  }
  paper.sort();
  const paperLum = paper[Math.floor((directions * 3) / 4)];
  const minDrop = Math.max(18, paperLum * 0.14);
  let covered = 0;
  for (let i = 0; i < directions; i++) {
    if (paperLum - darkest[i] >= minDrop) covered++;
  }
  return covered / directions;
}

function bubbleRingFit(
  homography: number[],
  targets: BubbleTarget[],
  lum: Float32Array,
  w: number,
  h: number
): number {
  let sum = 0;
  for (const t of targets) {
    const center = applyHomography(homography, t.u, t.v);
    const rightEdge = applyHomography(homography, t.u + t.radiusU, t.v);
    const bottomEdge = applyHomography(homography, t.u, t.v + t.radiusV);
    const rx = Math.hypot(rightEdge.x - center.x, rightEdge.y - center.y);
    const ry = Math.hypot(bottomEdge.x - center.x, bottomEdge.y - center.y);
    const radiusPx = Math.min(Math.min(w, h) * 0.08, Math.max(3, (rx + ry) * 0.5));
    sum += ringCoverage(lum, w, h, center.x, center.y, radiusPx);
  }
  return sum / targets.length;
}

function orientToPrintedBubbles(
  match: QuadMatch,
  lum: Float32Array,
  w: number,
  h: number,
  spec: SheetSpec
): QuadMatch {
  const targets = computeBubblePositions(spec);
  if (targets.length < 8) return match;
  const c = match.corners;
  const clockwise = [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft];
  const expectedAspect = Math.min(1.95, Math.max(0.28, spec.stripDimensionsCm.frameAspect));
  const currentFit = bubbleRingFit(match.homography, targets, lum, w, h);

  let best: QuadMatch | null = null;
  let bestFit = currentFit;
  for (let turn = 1; turn <= 3; turn++) {
    const tl = clockwise[turn];
    const tr = clockwise[(turn + 1) % 4];
    const br = clockwise[(turn + 2) % 4];
    const bl = clockwise[(turn + 3) % 4];
    const width = (dist(tl, tr) + dist(bl, br)) * 0.5;
    const height = Math.max(1, (dist(tl, bl) + dist(tr, br)) * 0.5);
    const aspect = width / height;
    if (Math.max(aspect / expectedAspect, expectedAspect / aspect) > 1.75) continue;
    const homography = solveHomography(
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 0, y: 1 },
        { x: 1, y: 1 },
      ],
      [tl, tr, bl, br]
    );
    if (!homography) continue;
    const fit = bubbleRingFit(homography, targets, lum, w, h);
    if (fit > bestFit) {
      bestFit = fit;
      best = {
        corners: { topLeft: tl, topRight: tr, bottomLeft: bl, bottomRight: br },
        homography,
        quality: match.quality,
      };
    }
  }
  const clearlyBetter =
    bestFit >= 0.25 && bestFit - currentFit >= 0.08 && bestFit >= currentFit * 1.25;
  return best && clearlyBetter ? best : match;
}

function selectBestFiducialQuad(
  candidates: MarkerCandidate[],
  lum: Float32Array,
  w: number,
  h: number,
  spec: SheetSpec
): QuadMatch | null {
  if (candidates.length < 4) return null;
  const frameArea = w * h;
  const expectedAspect = Math.min(1.95, Math.max(0.28, spec.stripDimensionsCm.frameAspect));
  let bestMatch: QuadMatch | null = null;
  let bestScore = -Infinity;

  const n = candidates.length;
  for (let i = 0; i < n - 3; i++) {
    for (let j = i + 1; j < n - 2; j++) {
      for (let k = j + 1; k < n - 1; k++) {
        for (let l = k + 1; l < n; l++) {
          const pts = [candidates[i], candidates[j], candidates[k], candidates[l]];
          const tl = pts.reduce((a, b) => (b.cx + b.cy < a.cx + a.cy ? b : a));
          const br = pts.reduce((a, b) => (b.cx + b.cy > a.cx + a.cy ? b : a));
          const tr = pts.reduce((a, b) => (b.cx - b.cy > a.cx - a.cy ? b : a));
          const bl = pts.reduce((a, b) => (b.cx - b.cy < a.cx - a.cy ? b : a));
          if (new Set([tl, tr, br, bl]).size !== 4) continue;

          const pTL: Point2f = { x: tl.cx, y: tl.cy };
          const pTR: Point2f = { x: tr.cx, y: tr.cy };
          const pBR: Point2f = { x: br.cx, y: br.cy };
          const pBL: Point2f = { x: bl.cx, y: bl.cy };

          if (!isConvexQuad(pTL, pTR, pBR, pBL)) continue;
          const area = quadArea(pTL, pTR, pBR, pBL);
          if (area < frameArea * 0.03) continue;

          const topLen = dist(pTL, pTR);
          const botLen = dist(pBL, pBR);
          const leftLen = dist(pTL, pBL);
          const rightLen = dist(pTR, pBR);
          if (Math.min(topLen, botLen, leftLen, rightLen) < Math.min(w, h) * 0.11) continue;

          const hRatio = Math.min(topLen, botLen) / Math.max(topLen, botLen);
          const vRatio = Math.min(leftLen, rightLen) / Math.max(leftLen, rightLen);
          if (hRatio < 0.56 || vRatio < 0.56) continue;

          const avgW = (topLen + botLen) * 0.5;
          const avgH = (leftLen + rightLen) * 0.5;
          const sheetAspect = avgW / avgH;
          if (sheetAspect < 0.25 || sheetAspect > 1.95) continue;

          const aspectMismatch = Math.max(sheetAspect / expectedAspect, expectedAspect / sheetAspect);
          if (aspectMismatch > 1.75) continue;

          if (tl.score < 0.64 || tr.score < 0.64 || bl.score < 0.64 || br.score < 0.64) continue;
          const diag1 = dist(pTL, pBR);
          const diag2 = dist(pTR, pBL);
          if (diag1 < 1 || diag2 < 1) continue;
          const diagRatio = Math.min(diag1, diag2) / Math.max(diag1, diag2);
          if (diagRatio < 0.6) continue;

          const sizeConsistency =
            Math.min(tl.size, tr.size, bl.size, br.size) /
            Math.max(tl.size, tr.size, bl.size, br.size);
          if (sizeConsistency < 0.48) continue;

          const homography = solveHomography(
            [
              { x: 0, y: 0 },
              { x: 1, y: 0 },
              { x: 0, y: 1 },
              { x: 1, y: 1 },
            ],
            [pTL, pTR, pBL, pBR]
          );
          if (!homography) continue;
          if (!hasLightPaperInterior(lum, w, h, homography)) continue;

          const markerQuality = (tl.score + tr.score + bl.score + br.score) / 4;
          const aspectScore = Math.min(1, Math.max(0, 1 - (aspectMismatch - 1) * 0.6));
          const geomQuality = Math.min(
            1,
            Math.max(0, (hRatio + vRatio + diagRatio + aspectScore) / 4)
          );
          const areaBonus = Math.min(1, Math.max(0, area / frameArea));
          const totalScore = markerQuality * 2 + geomQuality * 1.6 + areaBonus * 0.5;

          if (totalScore > bestScore) {
            bestScore = totalScore;
            bestMatch = {
              corners: { topLeft: pTL, topRight: pTR, bottomLeft: pBL, bottomRight: pBR },
              homography,
              quality: Math.min(1, Math.max(0, markerQuality * 0.6 + geomQuality * 0.4)),
            };
          }
        }
      }
    }
  }

  return bestMatch ? orientToPrintedBubbles(bestMatch, lum, w, h, spec) : null;
}

function sampleBubble(
  lum: Float32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radiusPx: number
): { fillScore: number; contrastDelta: number } {
  const innerR = Math.max(2, radiusPx * 0.74);
  const outerInnerR = radiusPx * 1.15;
  const outerOuterR = radiusPx * 1.48;

  const minX = Math.max(0, Math.round(cx - outerOuterR));
  const maxX = Math.min(w - 1, Math.round(cx + outerOuterR));
  const minY = Math.max(0, Math.round(cy - outerOuterR));
  const maxY = Math.min(h - 1, Math.round(cy + outerOuterR));

  const innerR2 = innerR * innerR;
  const outerMin2 = outerInnerR * outerInnerR;
  const outerMax2 = outerOuterR * outerOuterR;

  const innerLums: number[] = [];
  const outerLums: number[] = [];
  let innerLumSum = 0;

  for (let py = minY; py <= maxY; py++) {
    const dy = py - cy;
    const dy2 = dy * dy;
    const rowOff = py * w;
    for (let px = minX; px <= maxX; px++) {
      const dx = px - cx;
      const d2 = dx * dx + dy2;
      const v = lum[rowOff + px];
      if (d2 <= innerR2) {
        innerLums.push(v);
        innerLumSum += v;
      } else if (d2 >= outerMin2 && d2 <= outerMax2) {
        outerLums.push(v);
      }
    }
  }

  let paperLum = 235;
  if (outerLums.length > 0) {
    outerLums.sort((a, b) => a - b);
    paperLum = outerLums[Math.min(outerLums.length - 1, Math.floor(outerLums.length * 0.7))];
  }
  if (innerLums.length === 0) return { fillScore: 0, contrastDelta: 0 };

  let relDarkCount = 0;
  const darkCutoff = paperLum * 0.78;
  for (let i = 0; i < innerLums.length; i++) {
    const v = innerLums[i];
    if (v < darkCutoff && paperLum - v >= 16) relDarkCount++;
  }

  innerLums.sort((a, b) => a - b);
  const medianCoreLum = innerLums[Math.floor(innerLums.length / 2)];
  const meanCoreLum = innerLumSum / innerLums.length;

  const relDarkRatio = relDarkCount / innerLums.length;
  const paperDenom = Math.max(1, paperLum);
  const meanDropRatio = Math.min(1, Math.max(0, (paperLum - meanCoreLum) / paperDenom));
  const medianDropRatio = Math.min(1, Math.max(0, (paperLum - medianCoreLum) / paperDenom));
  const contrastDelta = Math.max(0, paperLum - meanCoreLum);

  const fillScore = Math.min(
    1,
    Math.max(0, relDarkRatio * 0.45 + medianDropRatio * 0.32 + meanDropRatio * 0.23)
  );
  return { fillScore, contrastDelta };
}

export function scanLuminance(
  lum: Float32Array,
  w: number,
  h: number,
  spec: SheetSpec
): OmrScanOutput {
  if (!hasSufficientSheetContrast(lum, w, h)) {
    return {
      status: ScanStatus.NO_MARKERS,
      imageWidth: w,
      imageHeight: h,
      corners: null,
      candidateMarkers: [],
      bubbleEvaluations: [],
      detectedAnswers: {},
      ambiguousQuestions: [],
      confidence: 0,
    };
  }

  const integral = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      rowSum += lum[rowOff + x];
      const above = y > 0 ? integral[(y - 1) * w + x] : 0;
      integral[rowOff + x] = rowSum + above;
    }
  }

  const bin = new Uint8Array(w * h);
  const halfWin = Math.max(10, Math.floor(Math.min(w, h) / 28));
  const tFactor = 0.84;
  const minLocalDrop = 14.0;
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - halfWin);
    const y1 = Math.min(h - 1, y + halfWin);
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - halfWin);
      const x1 = Math.min(w - 1, x + halfWin);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum = rectSum(integral, w, x0, y0, x1, y1);
      const localMean = sum / area;
      const px = lum[rowOff + x];
      if (px < localMean * tFactor && localMean - px >= minLocalDrop) {
        bin[rowOff + x] = 1;
      }
    }
  }

  const candidates = detectFiducialCandidates(lum, bin, w, h);
  const quadMatch = selectBestFiducialQuad(candidates, lum, w, h, spec);
  if (!quadMatch) {
    return {
      status: candidates.length >= 2 ? ScanStatus.PARTIAL_MARKERS : ScanStatus.NO_MARKERS,
      imageWidth: w,
      imageHeight: h,
      corners: null,
      candidateMarkers: candidates.map((c) => ({ x: c.cx, y: c.cy })),
      bubbleEvaluations: [],
      detectedAnswers: {},
      ambiguousQuestions: [],
      confidence: 0,
    };
  }

  const bestQuad = quadMatch.corners;
  const homography = quadMatch.homography;
  const targets = computeBubblePositions(spec);

  interface RawSample {
    target: BubbleTarget;
    centerImg: Point2f;
    radiusPx: number;
    fillScore: number;
    contrastDelta: number;
  }

  const rawSamples: RawSample[] = targets.map((target) => {
    const center = applyHomography(homography, target.u, target.v);
    const rightEdge = applyHomography(homography, target.u + target.radiusU, target.v);
    const bottomEdge = applyHomography(homography, target.u, target.v + target.radiusV);
    const rx = Math.hypot(rightEdge.x - center.x, rightEdge.y - center.y);
    const ry = Math.hypot(bottomEdge.x - center.x, bottomEdge.y - center.y);
    const radiusPx = Math.min(Math.min(w, h) * 0.08, Math.max(3, (rx + ry) * 0.5));
    const sample = sampleBubble(lum, w, h, center.x, center.y, radiusPx);
    return {
      target,
      centerImg: center,
      radiusPx,
      fillScore: sample.fillScore,
      contrastDelta: sample.contrastDelta,
    };
  });

  const sortedScores = rawSamples.map((s) => s.fillScore).sort((a, b) => a - b);
  const blankBaseline =
    sortedScores.length > 0
      ? sortedScores[Math.min(sortedScores.length - 1, Math.floor(sortedScores.length * 0.25))]
      : 0;

  const threshold = Math.min(0.58, Math.max(0.3, blankBaseline + 0.19));
  const ambiguousLow = Math.max(0.18, threshold - 0.08);
  const ambiguousHigh = Math.min(0.64, threshold + 0.04);

  const evaluations: QuestionBubbleScore[] = [];
  const answersMap: Record<number, Set<string>> = {};
  const ambiguousSet = new Set<number>();
  let separationAccum = 0;

  for (const s of rawSamples) {
    const isMarked = s.fillScore >= threshold && s.contrastDelta >= 22;
    const isAmbiguous =
      !isMarked &&
      s.fillScore >= ambiguousLow &&
      s.fillScore <= ambiguousHigh &&
      s.contrastDelta >= 15;
    if (isAmbiguous) ambiguousSet.add(s.target.questionNumber);
    if (isMarked) {
      if (!answersMap[s.target.questionNumber]) {
        answersMap[s.target.questionNumber] = new Set();
      }
      answersMap[s.target.questionNumber].add(s.target.optionLetter);
    }
    separationAccum += Math.min(0.36, Math.abs(s.fillScore - threshold));
    evaluations.push({
      questionNumber: s.target.questionNumber,
      optionIndex: s.target.choiceIndex,
      letter: s.target.optionLetter,
      fillScore: s.fillScore,
      isMarked,
      isAmbiguous,
      centerImg: s.centerImg,
      radiusPx: s.radiusPx,
    });
  }

  const avgSeparation = evaluations.length > 0 ? separationAccum / evaluations.length : 0;
  const sepConfidence = Math.min(1, Math.max(0, (avgSeparation / 0.22) * 0.75 + 0.25));
  const ambiguityPenalty = (ambiguousSet.size / Math.max(1, spec.questionCount)) * 0.45;
  const confidence = Math.min(
    0.99,
    Math.max(0.15, quadMatch.quality * 0.35 + sepConfidence * 0.65 - ambiguityPenalty)
  );

  const finalAnswers: Record<number, string[]> = {};
  for (let q = 1; q <= spec.questionCount; q++) {
    finalAnswers[q] = answersMap[q] ? Array.from(answersMap[q]).sort() : [];
  }

  return {
    status: ScanStatus.LOCKED_AND_GRADED,
    imageWidth: w,
    imageHeight: h,
    corners: bestQuad,
    candidateMarkers: candidates.map((c) => ({ x: c.cx, y: c.cy })),
    bubbleEvaluations: evaluations,
    detectedAnswers: finalAnswers,
    ambiguousQuestions: Array.from(ambiguousSet).sort((a, b) => a - b),
    confidence,
  };
}

export function scanCanvas(
  source: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement,
  spec: SheetSpec,
  maxDim: number = 1150
): { output: OmrScanOutput; sourceCanvas: HTMLCanvasElement } {
  const rawW =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
      ? source.naturalWidth
      : source.width;
  const rawH =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
      ? source.naturalHeight
      : source.height;

  const scale = Math.max(rawW, rawH) > maxDim ? maxDim / Math.max(rawW, rawH) : 1;
  const w = Math.max(16, Math.round(rawW * scale));
  const h = Math.max(16, Math.round(rawH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const lum = new Float32Array(w * h);
  for (let i = 0, p = 0; i < lum.length; i++, p += 4) {
    lum[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }
  return { output: scanLuminance(lum, w, h, spec), sourceCanvas: canvas };
}

export function extractAlignedSheetCanvas(
  sourceCanvas: HTMLCanvasElement,
  scanOutput: OmrScanOutput,
  spec: SheetSpec,
  targetWidthPx: number = 960
): HTMLCanvasElement | null {
  const corners = scanOutput.corners;
  if (!corners || scanOutput.imageWidth <= 0 || scanOutput.imageHeight <= 0) return null;

  const scaleX = sourceCanvas.width / scanOutput.imageWidth;
  const scaleY = sourceCanvas.height / scanOutput.imageHeight;

  const homography = solveHomography(
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    [
      { x: corners.topLeft.x * scaleX, y: corners.topLeft.y * scaleY },
      { x: corners.topRight.x * scaleX, y: corners.topRight.y * scaleY },
      { x: corners.bottomLeft.x * scaleX, y: corners.bottomLeft.y * scaleY },
      { x: corners.bottomRight.x * scaleX, y: corners.bottomRight.y * scaleY },
    ]
  );
  if (!homography) return null;

  const dims = spec.stripDimensionsCm;
  const outW = Math.min(1400, Math.max(480, targetWidthPx));
  const outH = Math.min(2200, Math.max(320, Math.round(outW * (dims.totalHeightCm / dims.totalWidthCm))));

  const padU = Math.min(0.14, Math.max(0.02, dims.marginCm / dims.frameWidthCm));
  const padV = Math.min(0.14, Math.max(0.02, dims.marginCm / dims.frameHeightCm));
  const uSpan = 1 + 2 * padU;
  const vSpan = 1 + 2 * padV;

  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true })!;
  const srcData = srcCtx.getImageData(0, 0, srcW, srcH).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(outW, outH);
  const dstData = outImg.data;

  const denomW = Math.max(1, outW - 1);
  const denomH = Math.max(1, outH - 1);

  for (let py = 0; py < outH; py++) {
    const v = -padV + (py / denomH) * vSpan;
    const rowOff = py * outW * 4;
    for (let px = 0; px < outW; px++) {
      const u = -padU + (px / denomW) * uSpan;
      const pt = applyHomography(homography, u, v);
      const sx = Math.min(srcW - 1, Math.max(0, pt.x));
      const sy = Math.min(srcH - 1, Math.max(0, pt.y));
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(srcW - 1, x0 + 1);
      const y1 = Math.min(srcH - 1, y0 + 1);
      const fx = sx - x0;
      const fy = sy - y0;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;

      const dIdx = rowOff + px * 4;
      dstData[dIdx] = Math.round(
        srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11
      );
      dstData[dIdx + 1] = Math.round(
        srcData[i00 + 1] * w00 +
          srcData[i10 + 1] * w10 +
          srcData[i01 + 1] * w01 +
          srcData[i11 + 1] * w11
      );
      dstData[dIdx + 2] = Math.round(
        srcData[i00 + 2] * w00 +
          srcData[i10 + 2] * w10 +
          srcData[i01 + 2] * w01 +
          srcData[i11 + 2] * w11
      );
      dstData[dIdx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

export function cropTextBoxSnapshots(
  sourceCanvas: HTMLCanvasElement,
  scanOutput: OmrScanOutput,
  spec: SheetSpec
): Record<number, string> {
  const corners = scanOutput.corners;
  const textBoxes = computeTextBoxTargets(spec);
  if (!corners || textBoxes.length === 0 || scanOutput.imageWidth <= 0 || scanOutput.imageHeight <= 0) {
    return {};
  }

  const scaleX = sourceCanvas.width / scanOutput.imageWidth;
  const scaleY = sourceCanvas.height / scanOutput.imageHeight;
  const homography = solveHomography(
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    [
      { x: corners.topLeft.x * scaleX, y: corners.topLeft.y * scaleY },
      { x: corners.topRight.x * scaleX, y: corners.topRight.y * scaleY },
      { x: corners.bottomLeft.x * scaleX, y: corners.bottomLeft.y * scaleY },
      { x: corners.bottomRight.x * scaleX, y: corners.bottomRight.y * scaleY },
    ]
  );
  if (!homography) return {};

  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  const srcData = sourceCanvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, srcW, srcH).data;
  const outW = 340;
  const outH = 74;
  const res: Record<number, string> = {};

  for (const box of textBoxes) {
    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = outW;
    cropCanvas.height = outH;
    const ctx = cropCanvas.getContext('2d')!;
    const img = ctx.createImageData(outW, outH);
    const dst = img.data;

    for (let py = 0; py < outH; py++) {
      const v = box.vTop + (py / (outH - 1)) * (box.vBottom - box.vTop);
      for (let px = 0; px < outW; px++) {
        const u = box.uLeft + (px / (outW - 1)) * (box.uRight - box.uLeft);
        const pt = applyHomography(homography, u, v);
        const sx = Math.min(srcW - 1, Math.max(0, Math.round(pt.x)));
        const sy = Math.min(srcH - 1, Math.max(0, Math.round(pt.y)));
        const sIdx = (sy * srcW + sx) * 4;
        const dIdx = (py * outW + px) * 4;
        dst[dIdx] = srcData[sIdx];
        dst[dIdx + 1] = srcData[sIdx + 1];
        dst[dIdx + 2] = srcData[sIdx + 2];
        dst[dIdx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    res[box.questionNumber] = cropCanvas.toDataURL('image/jpeg', 0.88);
  }
  return res;
}

export class OmrStabilityTracker {
  private prevCorners: SheetCorners | null = null;
  private stableCount = 0;
  readonly requiredFrames: number;
  private readonly maxCornerShiftRatio: number;
  private readonly minConfidence: number;

  constructor(requiredFrames = 2, maxCornerShiftRatio = 0.025, minConfidence = 0.7) {
    this.requiredFrames = requiredFrames;
    this.maxCornerShiftRatio = maxCornerShiftRatio;
    this.minConfidence = minConfidence;
  }

  reset(): void {
    this.prevCorners = null;
    this.stableCount = 0;
  }

  update(output: OmrScanOutput): StabilityUpdate {
    const corners = output.corners;
    if (
      output.status !== ScanStatus.LOCKED_AND_GRADED ||
      !corners ||
      output.confidence < this.minConfidence
    ) {
      this.reset();
      return {
        readyToCapture: false,
        stableFrames: 0,
        requiredFrames: this.requiredFrames,
        hasFourCorners: false,
        isSteady: false,
      };
    }

    const minDim = Math.max(1, Math.min(output.imageWidth, output.imageHeight));
    const withinCornerJitter = this.prevCorners
      ? Math.max(
          Math.hypot(corners.topLeft.x - this.prevCorners.topLeft.x, corners.topLeft.y - this.prevCorners.topLeft.y),
          Math.hypot(corners.topRight.x - this.prevCorners.topRight.x, corners.topRight.y - this.prevCorners.topRight.y),
          Math.hypot(corners.bottomLeft.x - this.prevCorners.bottomLeft.x, corners.bottomLeft.y - this.prevCorners.bottomLeft.y),
          Math.hypot(corners.bottomRight.x - this.prevCorners.bottomRight.x, corners.bottomRight.y - this.prevCorners.bottomRight.y)
        ) / minDim <= this.maxCornerShiftRatio
      : false;

    this.stableCount = withinCornerJitter ? this.stableCount + 1 : 1;
    this.prevCorners = corners;

    const ready = this.stableCount >= this.requiredFrames;
    if (ready) this.reset();

    return {
      readyToCapture: ready,
      stableFrames: ready ? this.requiredFrames : this.stableCount,
      requiredFrames: this.requiredFrames,
      hasFourCorners: true,
      isSteady: withinCornerJitter || this.stableCount === 1,
    };
  }
}
