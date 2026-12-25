import { useState } from 'react';
import { Download, LoaderCircle, Share2, X, Smartphone, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'banner';
  appName?: string;
}

export function PWAInstallButton({ variant = 'compact', appName = 'همیار سفر صدرا گشت گیتی' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isInstalling, isIOS, install } = usePWAInstall();
  const [showLanding, setShowLanding] = useState(() => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('install') === '1');
  const [message, setMessage] = useState('');
  const inviteUrl = typeof window !== 'undefined' ? (() => {
    const url = new URL(window.location.href);
    url.searchParams.set('install', '1');
    url.hash = '';
    return url.toString();
  })() : '';

  const shareInvite = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: appName, text: 'برای نصب همیار سفر صدرا گشت گیتی از این لینک وارد شو:', url: inviteUrl });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(inviteUrl);
        setMessage('لینک دعوت کپی شد؛ آن را برای زائر بفرستید.');
      } else {
        setMessage(inviteUrl);
      }
    } catch {
      // The share sheet may be dismissed by the user; no error is needed.
    }
  };

  const handleInstall = async () => {
    if (isInstalling) return;
    if (isInstallable) {
      const accepted = await install();
      if (accepted) setMessage('درخواست نصب ارسال شد. تأیید نصب را در پنجره گوشی انجام دهید.');
      return;
    }
    const ua = navigator.userAgent;
    if (/Android/i.test(ua) && /; wv\\)|ChatGPT|FBAN|FBAV|Instagram|Bale/i.test(ua)) {
      const cleanUrl = window.location.href.split('#')[0];
      const intent = `intent://${window.location.host}${window.location.pathname}${window.location.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(cleanUrl)};end`;
      window.location.href = intent;
      return;
    }
    setMessage(isIOS
      ? 'در آیفون، در Safari گزینه Share و سپس Add to Home Screen را انتخاب کنید.'
      : 'اگر پنجره نصب نمایش داده نشد، از منوی مرورگر گزینه Install app یا Add to Home screen را انتخاب کنید.');
  };

  if (isInstalled && showLanding) {
    return (
      <div className="fixed inset-0 z-[200] grid place-items-center bg-gradient-to-br from-teal-950 via-teal-800 to-cyan-950 p-5 text-white" dir="rtl">
        <div className="w-full max-w-sm rounded-[2rem] border border-white/15 bg-white/10 p-6 text-center shadow-2xl backdrop-blur-xl">
          <img src={`${import.meta.env.BASE_URL}pwa-512x512.png`} alt={appName} className="mx-auto mb-4 h-24 w-24 rounded-3xl shadow-xl" />
          <CheckCircle2 className="mx-auto mb-3 h-9 w-9 text-emerald-300" />
          <h2 className="text-xl font-black">همیار سفر نصب شده است</h2>
          <p className="mt-2 text-sm leading-7 text-teal-50">برنامه را از آیکون همیار سفر در صفحه اصلی گوشی باز کنید تا بدون نوار مرورگر اجرا شود.</p>
          <button type="button" onClick={() => setShowLanding(false)} className="mt-5 w-full rounded-2xl bg-white px-4 py-3 font-black text-teal-900">ورود به همیار سفر</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-1.5">
        {!isInstalled && (
          <button type="button" onClick={() => setShowLanding(true)} className={variant === 'compact'
            ? 'inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-2 text-[11px] font-black text-teal-800 transition hover:bg-teal-100'
            : 'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-black text-white'}>
            <Download className="h-4 w-4" />
            <span>نصب اپ</span>
          </button>
        )}
        <button type="button" onClick={shareInvite} aria-label="ارسال لینک دعوت همیار سفر" className={variant === 'compact'
          ? 'inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-2.5 py-2 text-[11px] font-black text-white shadow-sm transition hover:bg-teal-800'
          : 'inline-flex w-full items-center justify-center gap-2 rounded-xl border border-teal-200 px-5 py-3.5 text-sm font-black text-teal-800'}>
          <Share2 className="h-4 w-4" />
          <span>دعوت</span>
        </button>
      </div>

      {showLanding && (
        <div className="no-print fixed inset-0 z-[200] grid place-items-center overflow-y-auto bg-gradient-to-br from-teal-950 via-teal-800 to-cyan-950 p-5 text-white" dir="rtl">
          <div className="relative w-full max-w-sm rounded-[2rem] border border-white/15 bg-white/10 p-6 text-center shadow-2xl backdrop-blur-xl">
            <button type="button" onClick={() => setShowLanding(false)} aria-label="بستن" className="absolute left-4 top-4 grid h-9 w-9 place-items-center rounded-xl bg-white/10"><X className="h-4 w-4" /></button>
            <img src={`${import.meta.env.BASE_URL}pwa-512x512.png`} alt={appName} className="mx-auto mb-4 h-24 w-24 rounded-3xl shadow-xl" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-teal-50"><Smartphone className="h-3.5 w-3.5" /> نسخه همراه زائر</span>
            <h2 className="mt-4 text-2xl font-black">{appName}</h2>
            <p className="mt-2 text-sm leading-7 text-teal-50">برای دسترسی سریع، برنامه را روی گوشی نصب کنید. پس از نصب، همیار سفر به‌صورت تمام‌صفحه و بدون نوار مرورگر باز می‌شود.</p>
            <button type="button" onClick={handleInstall} disabled={isInstalling} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-4 text-sm font-black text-teal-900 shadow-xl disabled:opacity-70">
              {isInstalling ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
              {isInstalling ? 'در حال آماده‌سازی نصب…' : 'نصب همیار سفر'}
            </button>
            {message && <p className="mt-3 rounded-xl bg-black/15 p-3 text-xs leading-6 text-white">{message}</p>}
            <button type="button" onClick={shareInvite} className="mt-3 w-full rounded-xl border border-white/25 px-4 py-3 text-xs font-bold text-white">ارسال لینک برای دیگران</button>
            <p className="mt-4 text-[10px] leading-5 text-teal-100/80">نصب نهایی با تأیید شما انجام می‌شود. در آیفون، نصب از منوی اشتراک‌گذاری Safari انجام می‌شود.</p>
          </div>
        </div>
      )}
    </>
  );
}
