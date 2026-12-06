import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  FlipHorizontal2,
  Layers,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import { findDuplicateResult } from '../core/gradingSafeguards';
import { buildSheetSpecFromQuiz } from '../core/omrGeometry';
import { QuestionGradeStatus, gradeQuiz } from '../core/omrGrader';
import { OmrStabilityTracker, scanCanvas } from '../core/omrScanner';
import { useOptiGrade } from '../data/OptiGradeContext';
import {
  BatchItemStatus,
  OmrScanOutput,
  QuestionType,
  ScanStatus,
  getQuizValidOptionsFor,
} from '../types/models';
import {
  ClassStudentPickerModal,
  EmptyState,
  ModalShell,
  QuizSelectorBar,
  ScorePill,
  ZoomableSheetModal,
} from '../components/Common';

export const ScanScreen: React.FC = () => {
  const {
    quizzes,
    classes,
    students,
    results,
    selectedQuiz,
    selectedQuizId,
    selectedClassId,
    selectedRosterStudent,
    prefs,
    strings,
    selectQuiz,
    selectClass,
    selectRosterStudent,
    setActiveTab,
    pendingReview,
    isBatchMode,
    isBatchPaused,
    batchAutoAssignRoster,
    batchQueue,
    readyBatchCount,
    lastBatchCapturedSeq,
    setBatchMode,
    toggleBatchPaused,
    setBatchAutoAssignRoster,
    gradeImageFile,
    gradeCanvasCapture,
    runSampleScan,
    togglePendingAnswer,
    updatePendingTextAnswer,
    updatePendingStudentInfo,
    selectPendingRosterStudent,
    selectPendingClass,
    commitPendingReview,
    dismissPendingReview,
    enqueueLiveCaptureInBatch,
    enqueuePhotoFilesInBatch,
    inspectBatchItem,
    retryBatchItem,
    removeBatchItem,
    clearFailedBatchItems,
    clearBatchQueue,
    syncBatchToAnalytics,
    setStatusMessage,
  } = useOptiGrade();

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [autoLock, setAutoLock] = useState(true);
  const [mirrorPreview, setMirrorPreview] = useState(false);
  const [liveScanOut, setLiveScanOut] = useState<OmrScanOutput | null>(null);
  const [preStudentPickerOpen, setPreStudentPickerOpen] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const trackerRef = useRef<OmrStabilityTracker>(new OmrStabilityTracker(2, 0.025, 0.7));
  const lastCaptureAtRef = useRef<number>(0);

  const singlePhotoInputRef = useRef<HTMLInputElement | null>(null);
  const batchPhotosInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setLiveScanOut(null);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        prefs.isArabic
          ? 'الكاميرا غير متاحة في هذا المتصفح أو تتطلب رابط HTTPS آمن. استخدم استيراد الصور أو تجربة المسح.'
          : 'Camera requires HTTPS and WebRTC mediaDevices support. Use Import Photo or Test Sheet CV.'
      );
      setCameraActive(false);
      return;
    }

    const attempts: MediaStreamConstraints[] = [
      {
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      },
      { video: { facingMode: 'environment' }, audio: false },
      { video: true, audio: false },
    ];

    let stream: MediaStream | null = null;
    for (const constraints of attempts) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch {
        // Try next relaxed constraint
      }
    }

    if (!stream) {
      setCameraError(
        prefs.isArabic
          ? 'تعذّر الوصول إلى الكاميرا أو تم رفض الإذن. استخدم استيراد الصور أو تجربة المسح.'
          : 'Camera unavailable or permission denied. Use Import Photo or Test Sheet CV.'
      );
      setCameraActive(false);
      return;
    }

    streamRef.current = stream;
    setCameraActive(true);
    requestAnimationFrame(() => {
      const video = videoRef.current;
      if (video) {
        video.setAttribute('playsinline', 'true');
        video.setAttribute('webkit-playsinline', 'true');
        video.muted = true;
        video.srcObject = stream;
        video.play().catch(() => {});
      }
    });
  };

  // Real-time OMR frame detection loop while cameraActive
  useEffect(() => {
    if (!cameraActive || !selectedQuiz) return;
    let cancelled = false;
    let timerId = 0;

    const spec = buildSheetSpecFromQuiz(selectedQuiz, {
      fallbackSchoolName: prefs.defaultSchoolName,
      fallbackSubject: prefs.defaultSubject,
      fallbackExamTime: prefs.defaultExamTime,
      arabicNumeralStyle: prefs.arabicNumeralStyle,
    });

    const step = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const overlay = overlayCanvasRef.current;

      if (video && video.readyState >= 2 && video.videoWidth > 0 && (!isBatchMode || !isBatchPaused) && !pendingReview) {
        const { output, sourceCanvas } = scanCanvas(video, spec, 960);
        setLiveScanOut(output);

        // Draw corner AR reticle on overlay canvas
        if (overlay) {
          overlay.width = output.imageWidth;
          overlay.height = output.imageHeight;
          const ctx = overlay.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, overlay.width, overlay.height);
            if (output.corners) {
              const q = output.corners;
              ctx.strokeStyle =
                output.status === ScanStatus.LOCKED_AND_GRADED ? '#10B981' : '#F59E0B';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(q.topLeft.x, q.topLeft.y);
              ctx.lineTo(q.topRight.x, q.topRight.y);
              ctx.lineTo(q.bottomRight.x, q.bottomRight.y);
              ctx.lineTo(q.bottomLeft.x, q.bottomLeft.y);
              ctx.closePath();
              ctx.stroke();
            } else {
              ctx.fillStyle = '#F59E0B';
              for (const pt of output.candidateMarkers) {
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }

        if (autoLock) {
          const stability = trackerRef.current.update(output);
          const now = Date.now();
          if (stability.readyToCapture && now - lastCaptureAtRef.current > 1100) {
            lastCaptureAtRef.current = now;
            if (isBatchMode) {
              enqueueLiveCaptureInBatch(sourceCanvas, output, selectedQuiz);
            } else {
              gradeCanvasCapture(sourceCanvas, output, selectedQuiz);
            }
          }
        }
      }

      timerId = window.setTimeout(step, 180);
    };

    timerId = window.setTimeout(step, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [
    autoLock,
    cameraActive,
    enqueueLiveCaptureInBatch,
    gradeCanvasCapture,
    isBatchMode,
    isBatchPaused,
    pendingReview,
    prefs.arabicNumeralStyle,
    prefs.defaultExamTime,
    prefs.defaultSchoolName,
    prefs.defaultSubject,
    selectedQuiz,
  ]);

  const handleManualGrade = () => {
    if (!videoRef.current || !selectedQuiz || videoRef.current.readyState < 2) return;
    const spec = buildSheetSpecFromQuiz(selectedQuiz, {
      fallbackSchoolName: prefs.defaultSchoolName,
      fallbackSubject: prefs.defaultSubject,
      fallbackExamTime: prefs.defaultExamTime,
      arabicNumeralStyle: prefs.arabicNumeralStyle,
    });
    const { output, sourceCanvas } = scanCanvas(videoRef.current, spec, 1200);
    if (output.status !== ScanStatus.LOCKED_AND_GRADED) {
      setStatusMessage(strings.alignFourCorners);
      return;
    }
    if (isBatchMode) {
      enqueueLiveCaptureInBatch(sourceCanvas, output, selectedQuiz);
    } else {
      gradeCanvasCapture(sourceCanvas, output, selectedQuiz);
    }
  };

  const alreadyGradedRosterIds = useMemo(() => {
    const s = new Set<string>();
    if (!selectedQuiz) return s;
    for (const r of results) {
      if (r.quizId === selectedQuiz.id && r.studentRosterId) s.add(r.studentRosterId);
    }
    return s;
  }, [results, selectedQuiz]);

  if (!selectedQuiz) {
    return (
      <EmptyState
        icon={<Camera className="w-7 h-7" />}
        title={strings.createQuizFirstTitle}
        subtitle={strings.createQuizFirstSubtitle}
        action={
          <button
            type="button"
            onClick={() => setActiveTab('quizzes')}
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
          >
            {strings.goToQuizzes}
          </button>
        }
      />
    );
  }

  const fourLocked = liveScanOut?.status === ScanStatus.LOCKED_AND_GRADED;

  return (
    <div className="space-y-4">
      <input
        ref={singlePhotoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) await gradeImageFile(f, selectedQuiz);
        }}
      />
      <input
        ref={batchPhotosInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={async (e) => {
          const list = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (list.length > 0) await enqueuePhotoFilesInBatch(list, selectedQuiz);
        }}
      />

      {/* Top Controls Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <QuizSelectorBar
            quizzes={quizzes}
            selectedQuizId={selectedQuizId}
            onSelect={selectQuiz}
            label={strings.selectQuizLabel}
          />

          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setBatchMode(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                !isBatchMode
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {strings.singleReviewModeLabel}
            </button>
            <button
              type="button"
              onClick={() => setBatchMode(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                isBatchMode
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{strings.batchModeLabel}</span>
            </button>
          </div>
        </div>

        {/* Class & Pre-selected Student / Batch Roster Auto-Assign */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <select
            value={selectedClassId ?? ''}
            onChange={(e) => selectClass(e.target.value || null)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            <option value="">{strings.noClassSelected}</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({strings.localizedNumber(students.filter((s) => s.classId === c.id).length)})
              </option>
            ))}
          </select>

          {!isBatchMode ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreStudentPickerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500"
              >
                <UserCheck className="w-3.5 h-3.5 text-teal-600" />
                <span>
                  {selectedRosterStudent ? selectedRosterStudent.fullName : strings.nextStudentLabel}
                </span>
              </button>
              {selectedRosterStudent && (
                <button
                  type="button"
                  onClick={() => selectRosterStudent(null)}
                  className="px-2 py-1.5 rounded-lg text-xs text-slate-500 hover:text-rose-600"
                >
                  {strings.clearStudentSelection}
                </button>
              )}
            </div>
          ) : (
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={batchAutoAssignRoster}
                onChange={(e) => setBatchAutoAssignRoster(e.target.checked)}
                className="accent-teal-600 rounded"
              />
              <span>{strings.autoAssignRosterLabel}</span>
            </label>
          )}
        </div>
      </div>

      {/* Main Split View: Camera / Import Viewport + Batch Queue */}
      <div className={`grid gap-4 ${isBatchMode ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
        <div className={isBatchMode ? 'lg:col-span-7' : ''}>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 overflow-hidden shadow-md">
            {/* Viewport */}
            <div className="relative aspect-[4/3] sm:aspect-video flex items-center justify-center bg-slate-950">
              {cameraActive ? (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className={`w-full h-full object-contain ${mirrorPreview ? '-scale-x-100' : ''}`}
                  />
                  <canvas
                    ref={overlayCanvasRef}
                    className={`absolute inset-0 w-full h-full object-contain pointer-events-none ${
                      mirrorPreview ? '-scale-x-100' : ''
                    }`}
                  />
                </>
              ) : (
                <div className="text-center px-6 py-10 max-w-md space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-500/15 text-teal-400 flex items-center justify-center">
                    <Camera className="w-7 h-7" />
                  </div>
                  <h3 className="text-base font-bold text-white">{strings.cameraPermissionTitle}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {cameraError || strings.cameraPermissionRationale}
                  </p>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{strings.enableCamera}</span>
                  </button>
                </div>
              )}

              {/* Live HUD Pill */}
              {cameraActive && (
                <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
                  <div
                    className={`px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-md ${
                      isBatchMode && isBatchPaused
                        ? 'bg-amber-500/90 text-slate-950'
                        : fourLocked
                        ? 'bg-emerald-500/90 text-slate-950'
                        : 'bg-slate-900/75 text-slate-200 border border-slate-700'
                    }`}
                  >
                    {isBatchMode && isBatchPaused
                      ? strings.batchPausedPill
                      : fourLocked
                      ? strings.fourCornersLocked
                      : liveScanOut
                      ? strings.alignFourCorners
                      : strings.pointCameraPrompt}
                  </div>

                  {isBatchMode && lastBatchCapturedSeq !== null && (
                    <div className="px-3 py-1 rounded-full bg-teal-600 text-white text-xs font-bold shadow">
                      {strings.batchCapturedFlash(lastBatchCapturedSeq)}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Camera & Scan Action Controls */}
            <div className="p-3.5 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                {cameraActive && (
                  <>
                    <button
                      type="button"
                      onClick={() => setAutoLock((v) => !v)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        autoLock
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-800 text-slate-300 border border-slate-700'
                      }`}
                    >
                      {autoLock ? strings.autoLockOn : strings.manualMode}
                    </button>

                    <button
                      type="button"
                      onClick={handleManualGrade}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{strings.gradeNow}</span>
                    </button>

                    {isBatchMode && (
                      <button
                        type="button"
                        onClick={toggleBatchPaused}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold"
                      >
                        {isBatchPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                        <span>{isBatchPaused ? strings.resumeBatchBtn : strings.pauseBatchBtn}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setMirrorPreview((v) => !v)}
                      title="Mirror"
                      className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
                    >
                      <FlipHorizontal2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-3 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold"
                    >
                      {strings.close}
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() =>
                    isBatchMode
                      ? batchPhotosInputRef.current?.click()
                      : singlePhotoInputRef.current?.click()
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold border border-slate-700"
                >
                  <Upload className="w-3.5 h-3.5 text-teal-400" />
                  <span>{isBatchMode ? strings.importBatchPhotosLabel : strings.importPhoto}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (isBatchMode) {
                      const simAnswers: Record<number, string[]> = {};
                      for (let q = 1; q <= selectedQuiz.questionCount; q++) {
                        simAnswers[q] = selectedQuiz.answerKey[String(q)] ?? ['A'];
                      }
                      runSampleScan(selectedQuiz);
                    } else {
                      runSampleScan(selectedQuiz);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{strings.testSheetCv}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Batch Queue Tray */}
        {isBatchMode && (
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {strings.batchQueueTitle} ({strings.localizedNumber(batchQueue.length)})
                </h2>
                <div className="flex items-center gap-1.5">
                  {batchQueue.some((x) => x.status === BatchItemStatus.FAILED) && (
                    <button
                      type="button"
                      onClick={clearFailedBatchItems}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/12"
                    >
                      {strings.clearFailedBtn}
                    </button>
                  )}
                  {batchQueue.length > 0 && (
                    <button
                      type="button"
                      onClick={clearBatchQueue}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      {strings.clearBatchQueueBtn}
                    </button>
                  )}
                </div>
              </div>

              {batchQueue.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl px-4">
                  {strings.batchEmptyHint}
                </div>
              ) : (
                <div className="max-h-[420px] overflow-y-auto space-y-2 pe-1">
                  {batchQueue.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center gap-3"
                    >
                      {item.thumbnailDataUrl && (
                        <img
                          src={item.thumbnailDataUrl}
                          alt={item.studentName}
                          className="w-12 h-14 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-slate-500">
                            #{item.sequenceNumber}
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {item.studentName}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          {item.status === BatchItemStatus.FAILED ? (
                            <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
                              {strings.batchFailedStatus}
                            </span>
                          ) : (
                            <ScorePill percentage={item.percentage} />
                          )}
                          {item.duplicateStudent && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                              {strings.batchDuplicateWarning}
                            </span>
                          )}
                          {item.assignedByScanOrder && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-semibold">
                              {strings.batchScanOrderWarning}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {item.status === BatchItemStatus.FAILED ? (
                          <button
                            type="button"
                            onClick={() => retryBatchItem(item.id)}
                            title={strings.retrySheetBtn}
                            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => inspectBatchItem(item.id)}
                            title={strings.inspectSheetAction}
                            className="p-1.5 rounded-lg text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/30"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeBatchItem(item.id)}
                          title={strings.removeFromQueueDesc}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {readyBatchCount > 0 && (
              <button
                type="button"
                onClick={async () => {
                  const synced = await syncBatchToAnalytics(selectedQuiz);
                  if (synced > 0) setActiveTab('reports');
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-xs"
              >
                <BarChart3 className="w-4 h-4" />
                <span>{strings.sendBatchToAnalytics(readyBatchCount)}</span>
              </button>
            )}
          </div>
        )}
      </div>

      <ClassStudentPickerModal
        open={preStudentPickerOpen}
        onClose={() => setPreStudentPickerOpen(false)}
        classes={classes}
        students={students}
        selectedClassId={selectedClassId}
        alreadyGradedRosterIds={alreadyGradedRosterIds}
        onSelectStudent={(st) => {
          selectClass(st.classId);
          selectRosterStudent(st.id);
        }}
      />

      {pendingReview && (
        <InstantGradeReviewModal
          onToggleBubble={togglePendingAnswer}
          onChangeText={updatePendingTextAnswer}
          onChangeStudent={updatePendingStudentInfo}
          onSelectStudent={selectPendingRosterStudent}
          onSelectClass={selectPendingClass}
          onCommit={commitPendingReview}
          onDiscard={dismissPendingReview}
        />
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Instant Grade Review Dialog
// ---------------------------------------------------------------------------
const InstantGradeReviewModal: React.FC<{
  onToggleBubble: (qNum: number, letter: string) => void;
  onChangeText: (qNum: number, val: string) => void;
  onChangeStudent: (name: string, code: string) => void;
  onSelectStudent: (st: any) => void;
  onSelectClass: (cid: string | null) => void;
  onCommit: () => Promise<void>;
  onDiscard: () => void;
}> = ({
  onToggleBubble,
  onChangeText,
  onChangeStudent,
  onSelectStudent,
  onSelectClass,
  onCommit,
  onDiscard,
}) => {
  const { pendingReview, classes, students, results, strings } = useOptiGrade();
  const [showOverlay, setShowOverlay] = useState(true);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  if (!pendingReview) return null;

  const { quiz, scanOutput, editableAnswers, editableTextAnswers, croppedTextBoxes } = pendingReview;
  const evalRes = gradeQuiz(quiz, editableAnswers, editableTextAnswers);
  const duplicate = findDuplicateResult(
    quiz.id,
    pendingReview.studentRosterId,
    pendingReview.studentName,
    results
  );

  const displayedPhoto = showOverlay
    ? pendingReview.annotatedImageDataUrl || pendingReview.previewImageDataUrl
    : pendingReview.previewImageDataUrl || pendingReview.annotatedImageDataUrl;

  const alreadyGradedRosterIds = new Set<string>(
    results.filter((r) => r.quizId === quiz.id && r.studentRosterId).map((r) => r.studentRosterId)
  );

  return (
    <>
      <ModalShell
        open
        onClose={onDiscard}
        title={strings.instantGradeReview}
        subtitle={`${quiz.title} • ${Math.round(scanOutput.confidence * 100)}% confidence`}
        maxWidth="max-w-4xl"
        footer={
          <>
            <button
              type="button"
              onClick={onDiscard}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {strings.discard}
            </button>
            <button
              type="button"
              onClick={onCommit}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {pendingReview.batchItemId
                  ? strings.updateQueuedSheetBtn
                  : strings.saveResultLocally}
              </span>
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {/* Score Hero Strip */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="text-2xl font-mono font-bold text-teal-600 dark:text-teal-400">
                {strings.localizedNumber(evalRes.score)} / {strings.localizedNumber(evalRes.maxScore)}
              </div>
              <ScorePill percentage={evalRes.percentage} />
            </div>

            <div className="flex items-center gap-3 text-xs font-semibold">
              <span className="text-emerald-600 dark:text-emerald-400">
                {strings.correctWord}: {strings.localizedNumber(evalRes.correctCount)}
              </span>
              <span className="text-rose-600 dark:text-rose-400">
                {strings.wrongWord}: {strings.localizedNumber(evalRes.wrongCount)}
              </span>
              <span className="text-slate-500">
                {strings.blankWord}: {strings.localizedNumber(evalRes.blankCount)}
              </span>
            </div>
          </div>

          {scanOutput.ambiguousQuestions.length > 0 && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {strings.verifyLightMarksPrefix}{' '}
                {scanOutput.ambiguousQuestions.map((q) => `Q${q}`).join(', ')}
              </span>
            </div>
          )}

          {duplicate && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{strings.duplicateStudentWarning}</span>
            </div>
          )}

          {/* Student Info + Class Picker */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.studentNameRequired}
              </label>
              <input
                type="text"
                value={pendingReview.studentName}
                onChange={(e) => onChangeStudent(e.target.value, pendingReview.studentCode)}
                placeholder="Student Name"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.studentIdLabel}
              </label>
              <input
                type="text"
                value={pendingReview.studentCode}
                onChange={(e) => onChangeStudent(pendingReview.studentName, e.target.value)}
                placeholder="ID"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div className="sm:col-span-4 flex gap-2">
              <select
                value={pendingReview.classId}
                onChange={(e) => onSelectClass(e.target.value || null)}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold"
              >
                <option value="">{strings.noClassSelected}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="px-3 py-2 rounded-xl border border-teal-600/40 bg-teal-500/10 text-teal-700 dark:text-teal-300 text-xs font-semibold shrink-0"
              >
                {strings.pickSavedStudent}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Captured Photo */}
            {displayedPhoto && (
              <div className="lg:col-span-5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    {strings.capturedSheetPhoto}
                  </span>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-400">
                    <input
                      type="checkbox"
                      checked={showOverlay}
                      onChange={(e) => setShowOverlay(e.target.checked)}
                      className="accent-teal-600"
                    />
                    <span>{strings.showGradingOverlay}</span>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  className="relative group w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950"
                >
                  <img
                    src={displayedPhoto}
                    alt={strings.capturedSheetPhoto}
                    className="w-full max-h-80 object-contain"
                  />
                  <div className="absolute bottom-2 end-2 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-[11px] font-semibold flex items-center gap-1">
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>{strings.tapToEnlargeSheet}</span>
                  </div>
                </button>
              </div>
            )}

            {/* Answer Adjustment Grid */}
            <div className={`${displayedPhoto ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-2`}>
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {strings.tapBubblesToAdjust}
              </div>
              <div className="max-h-96 overflow-y-auto space-y-2 pe-1">
                {evalRes.breakdowns.map((b) => {
                  const isAmbiguous = scanOutput.ambiguousQuestions.includes(b.questionNumber);
                  const cropImg = croppedTextBoxes[b.questionNumber];
                  const statusColor =
                    b.status === QuestionGradeStatus.CORRECT
                      ? 'border-emerald-500/35 bg-emerald-500/5'
                      : b.status === QuestionGradeStatus.PARTIAL
                      ? 'border-amber-500/40 bg-amber-500/5'
                      : b.status === QuestionGradeStatus.WRONG
                      ? 'border-rose-500/35 bg-rose-500/5'
                      : 'border-slate-200 dark:border-slate-800';

                  return (
                    <div key={b.questionNumber} className={`p-2.5 rounded-xl border ${statusColor}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                            Q{String(b.questionNumber).padStart(2, '0')}
                          </span>
                          {isAmbiguous && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                              ?
                            </span>
                          )}
                          <span className="text-[11px] font-mono text-slate-500">
                            {strings.expectedKeyPrefix}{' '}
                            {b.questionType === QuestionType.TEXT_ANSWER
                              ? b.expectedText || '—'
                              : b.correctAnswers.join(',') || '—'}
                          </span>
                        </div>

                        {b.questionType !== QuestionType.TEXT_ANSWER && (
                          <div className="flex items-center gap-1 flex-wrap">
                            {getQuizValidOptionsFor(quiz, b.questionNumber).map((letter) => {
                              const selected = (editableAnswers[b.questionNumber] ?? []).includes(
                                letter
                              );
                              const isKey = b.correctAnswers.includes(letter);
                              return (
                                <button
                                  key={letter}
                                  type="button"
                                  onClick={() => onToggleBubble(b.questionNumber, letter)}
                                  className={`w-7 h-7 rounded-full font-mono text-[11px] font-bold border transition-colors ${
                                    selected && isKey
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : selected && !isKey
                                      ? 'bg-rose-600 border-rose-600 text-white'
                                      : !selected && isKey
                                      ? 'bg-white dark:bg-slate-900 border-amber-500 text-amber-600'
                                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  {letter}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {b.questionType === QuestionType.TEXT_ANSWER && (
                        <div className="mt-2 space-y-1.5">
                          {cropImg && (
                            <div>
                              <div className="text-[10px] text-slate-500 mb-1">
                                {strings.writtenAnswerSnapshot}
                              </div>
                              <img
                                src={cropImg}
                                alt={`Q${b.questionNumber}`}
                                className="h-10 rounded border border-slate-300 dark:border-slate-700 bg-white"
                              />
                            </div>
                          )}
                          <input
                            type="text"
                            value={editableTextAnswers[b.questionNumber] ?? ''}
                            onChange={(e) => onChangeText(b.questionNumber, e.target.value)}
                            placeholder={strings.typeStudentTextAnswer}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </ModalShell>

      <ZoomableSheetModal
        open={zoomOpen}
        imageUrl={displayedPhoto || null}
        title={strings.capturedSheetPhoto}
        onClose={() => setZoomOpen(false)}
      />

      <ClassStudentPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        classes={classes}
        students={students}
        selectedClassId={pendingReview.classId || null}
        alreadyGradedRosterIds={alreadyGradedRosterIds}
        onSelectStudent={onSelectStudent}
      />
    </>
  );
};
