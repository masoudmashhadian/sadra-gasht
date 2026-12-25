import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, LoaderCircle, Share2, X, Smartphone, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'banner';
  appName?: string;
}

export function PWAInstallButton({ variant = 'compact', appName = 'همیار سفر با صدرا گشت' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isInstalling, isIOS, install } = usePWAInstall();
  const [showInstallDialog, setShowInstallDialog] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!showInstallDialog) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowInstallDialog(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showInstallDialog]);

  const appUrl = typeof window !== 'undefined'
    ? window.location.origin + import.meta.env.BASE_URL
    : '';

  const shareApp = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: appName,
          text: 'همیار سفر با صدرا گشت؛ نسخه همراه زائر',
          url: appUrl,
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(appUrl);
        setNotice('لینک همیار سفر کپی شد.');
      } else {
        setNotice(appUrl);
      }
    } catch {
      // The native share sheet was dismissed.
    }
  };

  const handleInstall = async () => {
    if (isInstalling) return;
    if (isInstalled) {
      setNotice('همیار سفر قبلاً روی این دستگاه نصب شده است. آن را از آیکون برنامه باز کنید.');
      return;
    }
    if (isInstallable) {
      await install();
      return;
    }

    const ua = navigator.userAgent;
    if (/Android/i.test(ua) && /; wv\)|ChatGPT|FBAN|FBAV|Instagram|Bale/i.test(ua)) {
      const intent = `intent://${window.location.host}${import.meta.env.BASE_URL}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(appUrl)};end`;
      window.location.href = intent;
      return;
    }

    setNotice(isIOS
      ? 'برای نصب در آیفون، صفحه را در Safari باز کنید؛ سپس Share و Add to Home Screen را بزنید.'
      : 'گزینه نصب در دسترس نیست. صفحه را در Chrome باز کنید و از منوی مرورگر Install app را انتخاب کنید.');
  };

  const buttonClass = variant === 'compact'
    ? 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-2 text-[11px] font-black text-teal-800 transition hover:bg-teal-100'
    : 'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-black text-white shadow-md transition';

  const dialog = showInstallDialog && typeof document !== 'undefined'
    ? createPortal(
        <div
          className="no-print fixed inset-0 z-[99999] flex items-start justify-center overflow-y-auto overscroll-contain bg-slate-950/75 p-4 pt-[max(1rem,env(safe-area-inset-top))] text-white sm:items-center"
          dir="rtl"
          role="presentation"
          onClick={() => setShowInstallDialog(false)}
          style={{ isolation: 'isolate', WebkitOverflowScrolling: 'touch' }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="sadra-install-title"
            className="relative my-auto max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto overscroll-contain rounded-[2rem] border border-white/15 bg-gradient-to-br from-teal-950 via-teal-800 to-cyan-950 p-6 text-center shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowInstallDialog(false)}
              aria-label="بستن پنجره نصب"
              className="absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={`${import.meta.env.BASE_URL}pwa-512x512.png`}
              alt={appName}
              className="mx-auto mb-4 h-24 w-24 rounded-3xl shadow-xl"
            />
            {isInstalled ? (
              <CheckCircle2 className="mx-auto mb-3 h-9 w-9 text-emerald-300" />
            ) : (
              <span className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-teal-50">
                <Smartphone className="h-4 w-4" /> نسخه همراه زائر
              </span>
            )}
            <h2 id="sadra-install-title" className="mt-2 text-xl font-black">
              {isInstalled ? 'همیار سفر نصب شده است' : appName}
            </h2>
            <p className="mt-3 text-sm leading-7 text-teal-50">
              {isInstalled
                ? 'برای اجرای تمام‌صفحه و بدون نوار مرورگر، همیار سفر را از آیکون آن در صفحه اصلی گوشی باز کنید.'
                : 'با انتخاب دکمه زیر، درخواست نصب در پنجره خود گوشی نمایش داده می‌شود. نصب نهایی با تأیید شما انجام می‌شود.'}
            </p>
            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstall}
                disabled={isInstalling}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-4 text-sm font-black text-teal-900 shadow-xl disabled:opacity-70"
              >
                {isInstalling ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
                {isInstalling ? 'در حال آماده‌سازی نصب…' : 'نصب همیار سفر'}
              </button>
            )}
            {notice && (
              <p role="status" className="mt-4 rounded-xl bg-black/20 p-3 text-xs leading-6 text-white">
                {notice}
              </p>
            )}
            <button
              type="button"
              onClick={shareApp}
              className="mt-3 w-full rounded-xl border border-white/25 px-4 py-3 text-xs font-bold text-white"
            >
              ارسال لینک برای دیگران
            </button>
          </section>
        </div>,
        document.body,
      )
    : null;

  return (
    <>
      <div className="flex items-center gap-1.5">
        {!isInstalled && (
          <button
            type="button"
            onClick={() => {
              setNotice('');
              // On supported Android browsers, request installation immediately.
              // The browser/OS adds the app icon after the user accepts its native prompt.
              if (isInstallable) {
                void install();
                return;
              }
              setShowInstallDialog(true);
            }}
            aria-label={`نمایش پنجره نصب ${appName}`}
            className={buttonClass}
          >
            <Download className="h-4 w-4" />
            <span>نصب اپ</span>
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
      </div>
      {dialog}
    </>
  );
}
