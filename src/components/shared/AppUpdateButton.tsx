import { useRegisterSW } from 'virtual:pwa-register/react';
import { createPortal } from 'react-dom';
import { useRef, useState } from 'react';
import { Download, X } from 'lucide-react';

export function AppUpdateButton() {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');

  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      registrationRef.current = registration;
      const checkForUpdate = () => {
        if (document.visibilityState === 'visible') {
          void registration.update().catch(() => undefined);
        }
      };
      const timer = window.setInterval(checkForUpdate, 60_000);
      window.addEventListener('focus', checkForUpdate);
      document.addEventListener('visibilitychange', checkForUpdate);
      window.addEventListener('pagehide', () => {
        window.clearInterval(timer);
        window.removeEventListener('focus', checkForUpdate);
        document.removeEventListener('visibilitychange', checkForUpdate);
      }, { once: true });
      checkForUpdate();
    },
  });

  const handleUpdate = async () => {
    if (updating) return;
    setUpdating(true);
    setUpdateError('');
    try {
      const registration = registrationRef.current
        ?? await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL);
      if (registration) {
        registrationRef.current = registration;
        await registration.update().catch(() => undefined);
        const waitingWorker = registration.waiting;
        if (waitingWorker) {
          const reload = () => window.location.reload();
          navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
          waitingWorker.postMessage({ type: 'SKIP_WAITING' });
          window.setTimeout(() => {
            if (registration.waiting === null && registration.active?.state === 'activated') {
              window.location.reload();
            } else {
              navigator.serviceWorker.removeEventListener('controllerchange', reload);
              setUpdating(false);
              setUpdateError('به‌روزرسانی هنوز آماده فعال‌شدن نیست؛ اتصال را بررسی و دوباره تلاش کنید.');
            }
          }, 5000);
          return;
        }
      }
      // Keep the plugin's own activation/reload flow as a fallback.
      await updateServiceWorker(true);
      window.setTimeout(() => {
        setUpdating(false);
        setUpdateError('نسخه جدید دریافت نشد. برنامه را یک‌بار ببندید و دوباره باز کنید.');
      }, 5000);
    } catch {
      setUpdating(false);
      setUpdateError('به‌روزرسانی انجام نشد؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.');
    }
  };

  if (!needRefresh || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="no-print fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom)+0.75rem)] z-[70] mx-auto max-w-xl sm:bottom-5"
      dir="rtl"
      role="region"
      aria-label="به‌روزرسانی همیار سفر"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 rounded-2xl border border-teal-200 bg-white/95 p-3 shadow-[0_12px_36px_rgba(15,118,110,0.22)] backdrop-blur-xl dark:border-teal-800 dark:bg-slate-900/95">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-700 text-white">
          <Download className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1 text-right">
          <p className="text-sm font-black text-slate-900 dark:text-white">نسخه تازه همیار سفر آماده است</p>
          <p className="mt-1 text-[11px] leading-5 text-slate-600 dark:text-slate-300">
            {updating ? 'در حال دریافت و فعال‌سازی نسخه جدید…' : updateError || 'برای دریافت اصلاحات، برنامه را به‌روزرسانی کنید.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleUpdate}
          disabled={updating}
          className="shrink-0 rounded-xl bg-teal-700 px-3 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-wait disabled:opacity-70"
          aria-label="به‌روزرسانی برنامه"
        >
          {updating ? 'در حال انجام…' : 'به‌روزرسانی'}
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="بعداً"
          title="بعداً"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>,
    document.body,
  );
}
