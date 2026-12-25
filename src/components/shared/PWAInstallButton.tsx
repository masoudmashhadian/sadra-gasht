import { useState } from 'react';
import { Download, LoaderCircle, Share2 } from 'lucide-react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'banner';
  appName?: string;
}

export function PWAInstallButton({ variant = 'compact', appName = 'همیار سفر با صدرا گشت' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isInstalling, isIOS, install } = usePWAInstall();
  const [notice, setNotice] = useState('');

  const shareApp = async () => {
    const url = window.location.origin + import.meta.env.BASE_URL;
    try {
      if (navigator.share) {
        await navigator.share({
          title: appName,
          text: 'همیار سفر با صدرا گشت؛ نسخه همراه زائر',
          url,
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setNotice('لینک همیار سفر کپی شد.');
      } else {
        setNotice(url);
      }
    } catch {
      // The native share sheet was dismissed.
    }
  };

  const handleInstall = async () => {
    if (isInstalling) return;

    if (isInstallable) {
      await install();
      return;
    }

    const ua = navigator.userAgent;
    if (/Android/i.test(ua) && /; wv\)|ChatGPT|FBAN|FBAV|Instagram|Bale/i.test(ua)) {
      const url = window.location.origin + import.meta.env.BASE_URL;
      const intent = `intent://${window.location.host}${import.meta.env.BASE_URL}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
      window.location.href = intent;
      return;
    }

    if (isIOS) {
      setNotice('در آیفون، نصب وب‌اپ باید از طریق Safari و با تأیید خودتان انجام شود.');
    } else {
      setNotice('برای نمایش گزینه نصب، همین لینک را در Chrome باز کنید.');
    }
  };

  const buttonClass = variant === 'compact'
    ? 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-2 text-[11px] font-black text-teal-800 transition hover:bg-teal-100 disabled:opacity-70'
    : 'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-black text-white shadow-md transition disabled:opacity-70';

  return (
    <div className="flex items-center gap-1.5">
      {!isInstalled && (
        <button
          type="button"
          onClick={handleInstall}
          disabled={isInstalling}
          aria-label={`نصب اپلیکیشن ${appName}`}
          className={buttonClass}
        >
          {isInstalling ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          <span>{isInstalling ? 'در حال نصب…' : 'نصب اپ'}</span>
        </button>
      )}
      <button
        type="button"
        onClick={shareApp}
        aria-label="ارسال لینک همیار سفر"
        className={variant === 'compact'
          ? 'inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-2.5 py-2 text-[11px] font-black text-white shadow-sm transition hover:bg-teal-800'
          : 'inline-flex w-full items-center justify-center gap-2 rounded-xl border border-teal-200 px-5 py-3.5 text-sm font-black text-teal-800'}
      >
        <Share2 className="h-4 w-4" />
        <span>ارسال لینک</span>
      </button>
      {notice && (
        <div role="status" aria-live="polite" className="fixed bottom-24 left-4 right-4 z-[180] rounded-xl bg-slate-900 px-4 py-3 text-center text-xs font-bold leading-6 text-white shadow-xl">{notice}</div>
      )}
    </div>
  );
}
