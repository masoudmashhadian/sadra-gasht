import { useRegisterSW } from 'virtual:pwa-register/react';
import { Download } from 'lucide-react';

export function AppUpdateButton() {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const timer = window.setInterval(() => {
        void registration.update().catch(() => undefined);
      }, 60_000);
      window.addEventListener('pagehide', () => window.clearInterval(timer), { once: true });
    },
  });

  if (!needRefresh) return null;

  return (
    <button
      type="button"
      onClick={() => void updateServiceWorker(true)}
      aria-label="نصب نسخه جدید برنامه"
      className="inline-flex items-center gap-1.5 rounded-xl border border-teal-600 bg-teal-700 px-2.5 py-2 text-[10px] font-extrabold text-white shadow-sm transition hover:bg-teal-800 sm:text-xs"
    >
      <Download className="h-3.5 w-3.5" />
      <span>به‌روزرسانی</span>
    </button>
  );
}
