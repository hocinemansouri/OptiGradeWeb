import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Search,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { renderSheetPngCanvas } from '../core/exporters';
import { ScoreThresholds } from '../core/config';
import { useOptiGrade } from '../data/OptiGradeContext';
import { QuizTemplate, RosterStudent, SchoolClass } from '../types/models';

export const ToastBanner: React.FC<{
  message: string | null;
  onDismiss: () => void;
}> = ({ message, onDismiss }) => {
  if (!message) return null;
  return (
    <div className="fixed bottom-20 md:bottom-6 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-900 dark:bg-slate-800 text-white shadow-xl border border-slate-700/80 max-w-md w-full animate-in fade-in slide-in-from-bottom-2">
        <CheckCircle2 className="w-5 h-5 text-teal-400 shrink-0" />
        <span className="text-sm font-medium flex-1">{message}</span>
        <button
          type="button"
          onClick={onDismiss}
          className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
          aria-label="Close notification"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}> = ({ icon, title, subtitle, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-14 px-6 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50">
    <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-4">
      {icon}
    </div>
    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-1.5">{title}</h3>
    <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mb-5 leading-relaxed">{subtitle}</p>
    {action}
  </div>
);

export const ScorePill: React.FC<{ percentage: number; text?: string }> = ({ percentage, text }) => {
  const { strings } = useOptiGrade();
  const cls =
    percentage >= 80
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
      : percentage >= ScoreThresholds.Pass
      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25'
      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-mono font-bold border ${cls}`}
    >
      {text ?? `${strings.localizedNumber(percentage)}%`}
    </span>
  );
};

export const ModalShell: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-2xl', children, footer }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-end gap-2.5 flex-wrap">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, body, confirmLabel, cancelLabel, destructive = false, onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <ModalShell
      open={open}
      onClose={onCancel}
      title={title}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-lg text-sm font-semibold text-white transition-colors ${
              destructive
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-teal-600 hover:bg-teal-700'
            }`}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        {destructive && (
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        )}
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-1">{body}</p>
      </div>
    </ModalShell>
  );
};

export const ZoomableSheetModal: React.FC<{
  open: boolean;
  imageUrl: string | null;
  title: string;
  onClose: () => void;
}> = ({ open, imageUrl, title, onClose }) => {
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (open) setZoom(1);
  }, [open]);

  if (!open || !imageUrl) return null;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={title}
      maxWidth="max-w-4xl"
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
              className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-mono text-xs font-semibold px-2 text-slate-700 dark:text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
              className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-sm font-semibold"
          >
            OK
          </button>
        </div>
      }
    >
      <div className="overflow-auto max-h-[68vh] bg-slate-950/90 rounded-xl p-3 flex items-center justify-center">
        <img
          src={imageUrl}
          alt={title}
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          className="max-w-full rounded-lg shadow-lg transition-transform duration-150"
        />
      </div>
    </ModalShell>
  );
};

export const OmrCanvasPreview: React.FC<{
  quiz: QuizTemplate;
  maxHeightClass?: string;
}> = ({ quiz, maxHeightClass = 'max-h-[420px]' }) => {
  const { prefs } = useOptiGrade();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const rendered = renderSheetPngCanvas(quiz, {
      widthPx: 920,
      fallbackSchoolName: prefs.defaultSchoolName,
      fallbackSubject: prefs.defaultSubject,
      fallbackExamTime: prefs.defaultExamTime,
      arabicNumeralStyle: prefs.arabicNumeralStyle,
    });
    const dst = canvasRef.current;
    if (!dst) return;
    dst.width = rendered.width;
    dst.height = rendered.height;
    const ctx = dst.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, dst.width, dst.height);
      ctx.drawImage(rendered, 0, 0);
    }
  }, [
    quiz,
    prefs.defaultSchoolName,
    prefs.defaultSubject,
    prefs.defaultExamTime,
    prefs.arabicNumeralStyle,
  ]);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-2 flex items-center justify-center overflow-hidden shadow-xs">
      <canvas ref={canvasRef} className={`w-auto max-w-full ${maxHeightClass} h-auto object-contain`} />
    </div>
  );
};

export const QuizSelectorBar: React.FC<{
  quizzes: QuizTemplate[];
  selectedQuizId: string | null;
  onSelect: (id: string) => void;
  label?: string;
}> = ({ quizzes, selectedQuizId, onSelect, label }) => {
  const { strings } = useOptiGrade();
  if (quizzes.length === 0) return null;
  return (
    <div className="flex items-center gap-2.5 flex-wrap">
      {label && (
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
      )}
      <div className="relative min-w-[220px] flex-1 max-w-md">
        <select
          value={selectedQuizId ?? quizzes[0].id}
          onChange={(e) => onSelect(e.target.value)}
          className="w-full appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 pe-9 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
        >
          {quizzes.map((q) => (
            <option key={q.id} value={q.id}>
              {q.title} ({q.templateCode}) — {strings.localizedNumber(q.questionCount)}{' '}
              {strings.questionsShort}
            </option>
          ))}
        </select>
        <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute end-3 top-1/2 -translate-y-1/2" />
      </div>
    </div>
  );
};

export const ClassStudentPickerModal: React.FC<{
  open: boolean;
  onClose: () => void;
  classes: SchoolClass[];
  students: RosterStudent[];
  selectedClassId: string | null;
  alreadyGradedRosterIds: Set<string>;
  onSelectStudent: (student: RosterStudent) => void;
}> = ({
  open,
  onClose,
  classes,
  students,
  selectedClassId,
  alreadyGradedRosterIds,
  onSelectStudent,
}) => {
  const { strings } = useOptiGrade();
  const [filterClassId, setFilterClassId] = useState<string>(selectedClassId ?? 'ALL');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) {
      setFilterClassId(selectedClassId ?? 'ALL');
      setQuery('');
    }
  }, [open, selectedClassId]);

  const filtered = students.filter((s) => {
    if (filterClassId !== 'ALL' && s.classId !== filterClassId) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.fullName.toLowerCase().includes(q) ||
      s.studentCode.toLowerCase().includes(q) ||
      s.className.toLowerCase().includes(q)
    );
  });

  return (
    <ModalShell open={open} onClose={onClose} title={strings.pickSavedStudent} maxWidth="max-w-lg">
      <div className="space-y-3">
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setFilterClassId('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              filterClassId === 'ALL'
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            {strings.allClassesFilter}
          </button>
          {classes.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilterClassId(c.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                filterClassId === c.id
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={strings.searchStudentPickerHint}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 ps-9 pe-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
              <Users className="w-6 h-6 text-slate-400" />
              <span>{strings.noStudentsInClass}</span>
            </div>
          ) : (
            filtered.map((st) => {
              const graded = alreadyGradedRosterIds.has(st.id);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    onSelectStudent(st);
                    onClose();
                  }}
                  className="w-full text-start px-3.5 py-2.5 hover:bg-teal-50/70 dark:hover:bg-teal-950/30 flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                      {st.fullName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {st.className}
                      {st.studentCode ? ` • ${st.studentCode}` : ''}
                    </div>
                  </div>
                  {graded && (
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                      {strings.alreadyGradedTag}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </ModalShell>
  );
};
