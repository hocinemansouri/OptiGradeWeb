import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  PlusSquare,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ isArabic?: boolean }> = ({ isArabic = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs transition-colors"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{isArabic ? 'تثبيت التطبيق' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-teal-500/40 bg-teal-500/10 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-500/20 transition-colors"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>{isArabic ? 'تثبيت على iOS' : 'Install on iOS'}</span>
        </button>

        {showIOSGuide && (
          <IOSInstallGuideModal isArabic={isArabic} onClose={() => setShowIOSGuide(false)} />
        )}
      </>
    );
  }

  return null;
};

export const IOSInstallGuideModal: React.FC<{ isArabic: boolean; onClose: () => void }> = ({
  isArabic,
  onClose,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
    <div
      dir={isArabic ? 'rtl' : 'ltr'}
      className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <img
            src="/apple-touch-icon.png"
            alt="OptiGrade"
            className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700"
          />
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {isArabic ? 'التثبيت على iPhone / iPad' : 'Install on iPhone / iPad'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isArabic ? 'يعمل دون إنترنت مع الكاميرا وIndexedDB' : 'Works offline with camera & IndexedDB'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <ol className="space-y-3 text-xs text-slate-700 dark:text-slate-300">
        <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
          <Share className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
          <span>
            {isArabic
              ? '١. افتح هذه الصفحة في Safari واضغط على زر المشاركة (Share) في شريط الأدوات.'
              : '1. Open this link in Safari and tap the Share icon in the toolbar.'}
          </span>
        </li>
        <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
          <PlusSquare className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
          <span>
            {isArabic
              ? '٢. مرّر للأسفل واختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'
              : '2. Scroll down and tap "Add to Home Screen", then tap Add.'}
          </span>
        </li>
      </ol>

      <button
        type="button"
        onClick={onClose}
        className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors"
      >
        {isArabic ? 'حسناً' : 'Got it'}
      </button>
    </div>
  </div>
);

export const OfflineIndicator: React.FC<{ isArabic?: boolean }> = ({ isArabic = false }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 start-4 z-40 flex items-center gap-2 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {isArabic
          ? 'وضع عدم الاتصال — يتم استخدام النسخة المخبأة وIndexedDB'
          : 'Offline Mode — Cached app shell & IndexedDB active'}
      </span>
    </div>
  );
};

export const OfflinePwaSettingsCard: React.FC<{ isArabic: boolean }> = ({ isArabic }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [swReady, setSwReady] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [storageMb, setStorageMb] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (active) setSwReady(Boolean(reg?.active || reg?.waiting || reg?.installing));
        })
        .catch(() => {});
    }
    if (navigator.storage) {
      navigator.storage
        .persisted?.()
        .then((p) => {
          if (active) setPersisted(p);
        })
        .catch(() => {});
      navigator.storage
        .estimate?.()
        .then((est) => {
          if (active && typeof est.usage === 'number') {
            setStorageMb((est.usage / (1024 * 1024)).toFixed(2));
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, []);

  const handleRequestPersist = async () => {
    if (!navigator.storage?.persist) return;
    try {
      const granted = await navigator.storage.persist();
      setPersisted(granted);
    } catch {
      // ignore
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/12 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {isArabic ? 'التطبيق دون اتصال والتثبيت (PWA)' : 'Offline App & IndexedDB Storage'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isArabic
                ? 'تُحفظ جميع الاختبارات والنتائج محلياً في IndexedDB مع دعم Safari وAndroid.'
                : 'All exams, classes, and OMR scans are stored locally in IndexedDB with Service Worker caching.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isInstalled ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isArabic ? 'مثبّت كتطبيق مستقل' : 'Installed Standalone'}</span>
            </span>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={install}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isArabic ? 'تثبيت على الجهاز' : 'Install App'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Smartphone className="w-3.5 h-3.5 text-teal-600" />
              <span>
                {isIOS
                  ? isArabic
                    ? 'دليل التثبيت على Safari'
                    : 'iOS Safari Install Guide'
                  : isArabic
                  ? 'التثبيت من المتصفح'
                  : 'Home Screen Guide'}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400">
            {isArabic ? 'عامل الخدمة (Offline)' : 'Service Worker'}
          </div>
          <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {swReady
              ? isArabic
                ? 'نشط وجاهز دون إنترنت'
                : 'Active & Offline Ready'
              : isArabic
              ? 'قيد التهيئة'
              : 'Registering'}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400">
            {isArabic ? 'حالة الاتصال' : 'Network State'}
          </div>
          <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {isOnline
              ? isArabic
                ? 'متصل (المحرك محلي 100%)'
                : 'Online (100% Local Engine)'
              : isArabic
              ? 'وضع عدم الاتصال'
              : 'Offline Mode'}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <div className="text-slate-500 dark:text-slate-400">
              {isArabic ? 'حفظ IndexedDB' : 'IndexedDB Storage'}
            </div>
            <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {persisted
                ? isArabic
                  ? 'دائم'
                  : 'Persistent'
                : isArabic
                ? 'محلي'
                : 'Local'}{' '}
              {storageMb !== null ? `(${storageMb} MB)` : ''}
            </div>
          </div>
          {persisted === false &&
            typeof navigator !== 'undefined' &&
            typeof navigator.storage?.persist === 'function' && (
            <button
              type="button"
              onClick={handleRequestPersist}
              className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-[11px] font-semibold shrink-0"
            >
              {isArabic ? 'تثبيت الحفظ' : 'Lock'}
            </button>
          )}
        </div>
      </div>

      {showIOSGuide && (
        <IOSInstallGuideModal isArabic={isArabic} onClose={() => setShowIOSGuide(false)} />
      )}
    </div>
  );
};
