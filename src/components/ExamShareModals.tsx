import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileUp,
  KeyRound,
  QrCode,
  Upload,
} from 'lucide-react';
import {
  ExamImportChoice,
  encodeExamQrPayload,
  encodeSharedExamFile,
  generateQrCodeDataUrl,
  sharedExamFileName,
  versionsForQuiz,
} from '../core/examShareCodec';
import { triggerFileDownload } from '../core/exporters';
import { getVersionLetter } from '../core/gradingSafeguards';
import { useOptiGrade } from '../data/OptiGradeContext';
import { QuizTemplate, getUnkeyedQuestions } from '../types/models';
import { ModalShell } from './Common';

export const ShareExamModal: React.FC<{
  quiz: QuizTemplate | null;
  onClose: () => void;
  onOpenQrViewer: (versions: QuizTemplate[]) => void;
}> = ({ quiz, onClose, onOpenQrViewer }) => {
  const { quizzes, strings, setStatusMessage, prefs } = useOptiGrade();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const siblings = quiz ? versionsForQuiz(quiz, quizzes) : [];

  useEffect(() => {
    if (quiz) {
      setSelectedIds(new Set([quiz.id]));
    }
  }, [quiz]);

  if (!quiz) return null;

  const chosen = siblings.filter((s) => selectedIds.has(s.id));
  const activeList = chosen.length > 0 ? chosen : [quiz];
  const unkeyed = getUnkeyedQuestions(quiz);
  const firstQrPayload = encodeExamQrPayload(activeList[0]);
  const allFitQr = activeList.every((q) => encodeExamQrPayload(q) !== null);

  const toggleVersion = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        if (next.size > 1) next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleDownloadFile = () => {
    const content = encodeSharedExamFile(activeList);
    const fname = sharedExamFileName(activeList[0]);
    triggerFileDownload(content, fname, 'application/json');
    setStatusMessage(
      prefs.isArabic ? `تم تحميل ${fname}` : `Downloaded ${fname}`
    );
    onClose();
  };

  return (
    <ModalShell
      open={Boolean(quiz)}
      onClose={onClose}
      title={strings.shareExamTitle}
      subtitle={`${quiz.title} (${quiz.templateCode})`}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        {siblings.length > 1 && (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              {strings.shareVersionsLabel}
            </div>
            <div className="flex flex-wrap gap-2">
              {siblings.map((ver) => {
                const letter = getVersionLetter(ver) ?? ver.templateCode;
                const active = selectedIds.has(ver.id);
                return (
                  <button
                    key={ver.id}
                    type="button"
                    onClick={() => toggleVersion(ver.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {strings.versionLabelText(letter)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {unkeyed.length > 0 && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-800 dark:text-amber-300 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {strings.unkeyedQuestionText(
                unkeyed.slice(0, 6).map((n) => strings.localizedNumber(n)).join(strings.listSeparator) +
                  (unkeyed.length > 6 ? '...' : ''),
                unkeyed.length === 1
              )}
            </span>
          </div>
        )}

        {!allFitQr && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <span>{strings.qrTooBigMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleDownloadFile}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>{strings.sendAsFileBtn}</span>
          </button>

          <button
            type="button"
            disabled={!firstQrPayload && !allFitQr}
            onClick={() => {
              onOpenQrViewer(activeList);
              onClose();
            }}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-semibold disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
          >
            <QrCode className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>{strings.showQrCodeBtn}</span>
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 text-center pt-1">
          {strings.shareAnswersWarning}
        </p>
      </div>
    </ModalShell>
  );
};

export const QrCodeViewerModal: React.FC<{
  versions: QuizTemplate[] | null;
  onClose: () => void;
}> = ({ versions, onClose }) => {
  const { strings, setStatusMessage, prefs } = useOptiGrade();
  const [index, setIndex] = useState(0);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setIndex(0);
  }, [versions]);

  const active = versions && versions[index] ? versions[index] : null;
  const payload = active ? encodeExamQrPayload(active) : null;

  useEffect(() => {
    let alive = true;
    if (!payload) {
      setQrUrl('');
      return;
    }
    generateQrCodeDataUrl(payload, 560).then((url) => {
      if (alive) setQrUrl(url);
    });
    return () => {
      alive = false;
    };
  }, [payload]);

  if (!versions || !active) return null;

  const letter = getVersionLetter(active) ?? 'A';

  const handleCopyPayload = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setStatusMessage(prefs.isArabic ? 'تم نسخ رمز الاختبار' : 'Exam QR code copied');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <ModalShell
      open={Boolean(versions)}
      onClose={onClose}
      title={active.title}
      subtitle={
        versions.length > 1
          ? strings.versionOfText(letter, index + 1, versions.length)
          : active.templateCode
      }
      maxWidth="max-w-md"
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          {versions.length > 1 ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={index >= versions.length - 1}
                onClick={() => setIndex((i) => Math.min(versions.length - 1, i + 1))}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            {payload && (
              <button
                type="button"
                onClick={handleCopyPayload}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-teal-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>OG1</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-sm font-semibold"
            >
              {strings.close}
            </button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col items-center justify-center gap-3 py-2">
        {payload && qrUrl ? (
          <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <img
              src={qrUrl}
              alt={strings.qrCodeImageDesc}
              className="w-64 h-64 sm:w-72 sm:h-72 object-contain"
            />
          </div>
        ) : (
          <div className="p-6 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 text-sm text-center">
            {strings.qrTooBigMessage}
          </div>
        )}
        <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
          {strings.shareAnswersWarning}
        </p>
      </div>
    </ModalShell>
  );
};

export const ImportExamModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { strings, importOptigradeFile, importExamQrText } = useOptiGrade();
  const [scanMode, setScanMode] = useState(false);
  const [qrTextInput, setQrTextInput] = useState('');
  const [qrError, setQrError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qrImgInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!open || !scanMode) {
      stopCamera();
      return;
    }
    let active = true;
    setCameraError(null);

    const startCam = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        const tick = () => {
          if (!active) return;
          const v = videoRef.current;
          if (v && v.readyState >= 2 && ctx) {
            const w = Math.min(720, v.videoWidth || 640);
            const h = Math.min(720, v.videoHeight || 480);
            canvas.width = w;
            canvas.height = h;
            ctx.drawImage(v, 0, 0, w, h);
            const imgData = ctx.getImageData(0, 0, w, h);
            const code = jsQR(imgData.data, w, h);
            if (code && code.data) {
              const res = importExamQrText(code.data);
              if (res.ok) {
                stopCamera();
                onClose();
                return;
              } else {
                setQrError(res.error ?? strings.notAnExamCodeMessage);
              }
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        setCameraError(strings.cameraPermissionTitle);
      }
    };

    startCam();
    return () => {
      active = false;
      stopCamera();
    };
  }, [open, scanMode, importExamQrText, onClose, strings.cameraPermissionTitle, strings.notAnExamCodeMessage]);

  useEffect(() => {
    if (!open) {
      setScanMode(false);
      setQrError(null);
      setCameraError(null);
      setQrTextInput('');
    }
  }, [open]);

  if (!open) return null;

  const handleQrImageFile = async (file: File) => {
    setQrError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        const code = jsQR(data.data, c.width, c.height);
        if (!code || !code.data) {
          setQrError(strings.notAnExamCodeMessage);
          return;
        }
        const res = importExamQrText(code.data);
        if (res.ok) onClose();
        else setQrError(res.error ?? strings.notAnExamCodeMessage);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={strings.importExamTitle}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".optigrade,.json,application/json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) {
              await importOptigradeFile(f);
              onClose();
            }
          }}
        />
        <input
          ref={qrImgInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) handleQrImageFile(f);
          }}
        />

        {!scanMode ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-teal-500 transition-colors"
            >
              <FileUp className="w-7 h-7 text-teal-600 dark:text-teal-400" />
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {strings.importFromFileBtn}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setScanMode(true)}
              className="flex flex-col items-center justify-center gap-2 p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-teal-500 transition-colors"
            >
              <QrCode className="w-7 h-7 text-teal-600 dark:text-teal-400" />
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {strings.scanExamCodeBtn}
              </span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center">
              {!cameraError ? (
                <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
              ) : (
                <div className="text-center p-4 text-slate-300 text-xs flex flex-col items-center gap-2">
                  <Camera className="w-7 h-7 text-slate-400" />
                  <span>{strings.scanExamCodeHint}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => qrImgInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{strings.importPhoto}</span>
              </button>
              <button
                type="button"
                onClick={() => setScanMode(false)}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                {strings.cancel}
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={qrTextInput}
                onChange={(e) => setQrTextInput(e.target.value)}
                placeholder="OG1:..."
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  const res = importExamQrText(qrTextInput);
                  if (res.ok) onClose();
                  else setQrError(res.error ?? strings.notAnExamCodeMessage);
                }}
                className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold"
              >
                {strings.importBtn}
              </button>
            </div>

            {qrError && (
              <div className="text-xs text-rose-600 dark:text-rose-400 font-medium">{qrError}</div>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
};

export const ImportConflictModal: React.FC = () => {
  const { pendingExamImport, resolvePendingExamImport, strings } = useOptiGrade();
  if (!pendingExamImport) return null;

  const { exams, alreadyHere } = pendingExamImport;
  const first = exams[0];
  const hasConflict = alreadyHere.length > 0;

  return (
    <ModalShell
      open={Boolean(pendingExamImport)}
      onClose={() => resolvePendingExamImport('CANCEL')}
      title={strings.importExamTitle}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={() => resolvePendingExamImport('CANCEL')}
            className="px-3.5 py-2 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {strings.cancel}
          </button>
          {hasConflict ? (
            <>
              <button
                type="button"
                onClick={() => resolvePendingExamImport(ExamImportChoice.KEEP_BOTH)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {strings.keepBothBtn}
              </button>
              <button
                type="button"
                onClick={() => resolvePendingExamImport(ExamImportChoice.REPLACE)}
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
              >
                {strings.replaceMyCopyBtn}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => resolvePendingExamImport(ExamImportChoice.KEEP_BOTH)}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
            >
              {strings.importBtn}
            </button>
          )}
        </>
      }
    >
      <div className="space-y-3">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
          <div className="font-bold text-sm text-slate-900 dark:text-slate-100">{first.title}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
            <span>{first.templateCode}</span>
            <span>•</span>
            <span>
              {strings.localizedNumber(first.questionCount)} {strings.questionsShort}
            </span>
            {exams.length > 1 && (
              <>
                <span>•</span>
                <span>
                  {strings.includesVersionsText(
                    exams.map((x) => getVersionLetter(x) ?? x.templateCode).join(strings.listSeparator)
                  )}
                </span>
              </>
            )}
          </div>
          <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
            <KeyRound className="w-3.5 h-3.5" />
            <span>{strings.answerKeyIncluded}</span>
          </div>
        </div>

        {hasConflict && (
          <div className="space-y-1.5 text-xs text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl p-3">
            <div className="font-semibold">
              {exams.length > 1
                ? strings.versionsAlreadyHereMessage(alreadyHere.length, exams.length)
                : strings.examAlreadyHereMessage}
            </div>
            <div>{strings.gradedSheetsKeepScoresWarning}</div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
