import { useEffect, useState } from 'react';
import { RefreshCw, Download, CheckCircle2 } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export function AppUpdateButton() {
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const timer = window.setInterval(() => {
        void registration.update().catch(() => undefined);
      }, 60_000);
      window.addEventListener('pagehide', () => window.clearInterval(timer), { once: true });
    },
  });

  useEffect(() => {
    if (needRefresh) setMessage('نسخه جدید آماده نصب است.');
  }, [needRefresh]);

  const handleUpdate = async () => {
    setMessage('');
    if (needRefresh) {
      await updateServiceWorker(true);
      return;
    }
    if (!('serviceWorker' in navigator)) {
      setMessage('به‌روزرسانی خودکار در این مرورگر پشتیبانی نمی‌شود.');
      return;
    }
    setChecking(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        setMessage('سرویس به‌روزرسانی هنوز فعال نشده است؛ صفحه را یک‌بار تازه‌سازی کنید.');
        return;
      }
      await registration.update();
      await new Promise((resolve) => window.setTimeout(resolve, 2200));
      if (!needRefresh && !registration.waiting && !registration.installing) {
        setMessage('اپ در آخرین نسخه موجود است.');
      }
    } catch {
      setMessage('بررسی نسخه جدید انجام نشد؛ اتصال اینترنت را بررسی کنید.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="relative flex items-center">
      <button
        type="button"
        onClick={() => void handleUpdate()}
        disabled={checking}
        aria-label={needRefresh ? 'نصب به‌روزرسانی جدید' : 'بررسی به‌روزرسانی اپ'}
        title={needRefresh ? 'نسخه جدید آماده نصب است' : 'بررسی به‌روزرسانی'}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[10px] sm:text-xs font-extrabold transition disabled:opacity-60 ${needRefresh ? 'border-teal-600 bg-teal-700 text-white' : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
      >
        {needRefresh ? <Download className="h-3.5 w-3.5" /> : <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />}
        <span>{checking ? 'در حال بررسی' : needRefresh ? 'به‌روزرسانی' : 'بررسی نسخه'}</span>
      </button>
      {message && (
        <div role="status" aria-live="polite" className="absolute top-full left-0 z-50 mt-2 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 shadow-lg">
          <div className="flex items-start gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
            <span>{message}</span>
          </div>
          <button type="button" onClick={() => setMessage('')} className="mt-2 text-teal-700 dark:text-teal-300">بستن</button>
        </div>
      )}
    </div>
  );
}
