import { Download } from 'lucide-react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  if (isInstalled) return null;

  const openChrome = () => {
    const cleanUrl = window.location.href.split('#')[0];
    const intent = `intent://${window.location.host}${window.location.pathname}${window.location.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(cleanUrl)};end`;
    window.location.href = intent;
  };

  const handleInstall = async () => {
    if (isInstallable) {
      await install();
      return;
    }

    // A native install prompt is only available when the browser has decided
    // the PWA is eligible. Embedded browsers cannot display that prompt.
    if (/Android/i.test(navigator.userAgent)) {
      openChrome();
    }
  };

  return (
    <button
      type="button"
      onClick={handleInstall}
      aria-label="نصب اپلیکیشن"
      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-700 text-white text-sm font-black shadow-md hover:bg-teal-800 transition"
    >
      <Download className="w-5 h-5 shrink-0" />
      <span>نصب اپلیکیشن</span>
    </button>
  );
}
