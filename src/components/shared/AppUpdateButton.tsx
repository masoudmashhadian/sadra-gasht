import { useRegisterSW } from 'virtual:pwa-register/react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';

export function AppUpdateButton() {
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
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
      // Check once after registration, then whenever the app returns to the foreground.
      checkForUpdate();
    },
  });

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
          <p className="mt-1 text-[11px] leading-5 text-slate-600 dark:text-slate-300">برای دریافت اصلاحات، برنامه را به‌روزرسانی کنید.</p>
        </div>
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className="shrink-0 rounded-xl bg-teal-700 px-3 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-teal-800"
          aria-label="به‌روزرسانی برنامه"
        >
          به‌روزرسانی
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
