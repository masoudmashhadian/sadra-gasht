import { Download, LoaderCircle } from 'lucide-react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'banner';
  appName?: string;
}

export function PWAInstallButton({ variant = 'compact', appName = 'همیار سفر' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isInstalling, install } = usePWAInstall();

  if (isInstalled) return null;

  const openChrome = () => {
    const cleanUrl = window.location.href.split('#')[0];
    const intent = `intent://${window.location.host}${window.location.pathname}${window.location.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(cleanUrl)};end`;
    window.location.href = intent;
  };

  const handleInstall = async () => {
    if (isInstalling) return;

    // Invoke the browser's native install prompt directly from this tap.
    if (isInstallable) {
      await install();
      return;
    }

    // Embedded Android browsers cannot present the native PWA install prompt.
    // Open this same app entry in Chrome; do not show an "Add to Home screen" guide.
    const ua = navigator.userAgent;
    if (/Android/i.test(ua) && /; wv\)|ChatGPT|FBAN|FBAV|Instagram|Bale/i.test(ua)) {
      openChrome();
    }
  };

  const buttonClass = variant === 'compact'
    ? 'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 text-white text-[11px] sm:text-xs font-black shadow-sm hover:bg-teal-800 active:scale-[.99] transition whitespace-nowrap disabled:opacity-90'
    : 'w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-teal-700 text-white text-sm font-black shadow-md hover:bg-teal-800 active:scale-[.99] transition disabled:opacity-90';

  return (
    <button
      type="button"
      onClick={handleInstall}
      disabled={isInstalling}
      aria-label={`نصب اپلیکیشن ${appName}`}
      aria-live="polite"
      className={buttonClass}
    >
      {isInstalling
        ? <LoaderCircle className="w-5 h-5 shrink-0 animate-spin" />
        : <Download className="w-5 h-5 shrink-0" />}
      <span>{isInstalling ? 'در حال نصب…' : 'نصب اپ'}</span>
    </button>
  );
}
