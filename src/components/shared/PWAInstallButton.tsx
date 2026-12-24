import { useState } from 'react';
import { Download, X, Share, MoreVertical, Smartphone, LoaderCircle } from 'lucide-react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';

interface PWAInstallButtonProps { variant?: 'compact' | 'banner'; appName?: string }

export function PWAInstallButton({ variant = 'compact', appName = 'همیار سفر صدرا' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isInstalling, install, isIOS } = usePWAInstall();
  const [showHelp, setShowHelp] = useState(false);
  const isAndroid = /Android/i.test(navigator.userAgent);

  const handleInstall = async () => {
    if (isInstalling) return;
    if (isInstalled) {
      setShowHelp(true);
      return;
    }
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) setShowHelp(true);
      return;
    }
    setShowHelp(true);
  };

  const buttonClass = variant === 'compact'
    ? 'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 text-white text-[11px] sm:text-xs font-black shadow-sm hover:bg-teal-800 active:scale-[.99] transition whitespace-nowrap disabled:opacity-90'
    : 'w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-teal-700 text-white text-sm font-black shadow-md hover:bg-teal-800 active:scale-[.99] transition disabled:opacity-90';

  return (
    <>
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
        <span>{isInstalling ? 'در حال نصب…' : `نصب ${appName}`}</span>
      </button>

      {showHelp && (
        <div className="fixed inset-0 z-[300] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl" role="dialog" aria-modal="true" aria-labelledby="install-help-title">
          <section className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 grid place-items-center"><Smartphone className="w-5 h-5" /></span>
                <h2 id="install-help-title" className="font-black text-base">نصب {appName}</h2>
              </div>
              <button type="button" onClick={() => setShowHelp(false)} aria-label="بستن" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"><X className="w-5 h-5" /></button>
            </div>

            {isInstalled ? (
              <div className="text-sm leading-7">
                <p className="font-bold text-teal-700 dark:text-teal-300">این برنامه روی دستگاه شما نصب شده است.</p>
                <p>برای استفاده، آیکون «{appName}» را از صفحه اصلی گوشی باز کنید.</p>
              </div>
            ) : isIOS ? (
              <div className="space-y-3 text-sm leading-7">
                <p className="font-bold text-teal-700 dark:text-teal-300">نصب روی آیفون و آیپد</p>
                <ol className="list-decimal pr-5 space-y-2">
                  <li>این صفحه را در مرورگر <b>Safari</b> باز کنید.</li>
                  <li>دکمه <b>Share</b> یا «اشتراک‌گذاری» را بزنید.</li>
                  <li><b>Add to Home Screen</b> یا «افزودن به صفحهٔ اصلی» را انتخاب کنید.</li>
                  <li>بالا روی <b>Add</b> یا «افزودن» بزنید.</li>
                </ol>
              </div>
            ) : isAndroid ? (
              <div className="space-y-3 text-sm leading-7">
                <p className="font-bold text-teal-700 dark:text-teal-300">نصب روی اندروید</p>
                <ol className="list-decimal pr-5 space-y-2">
                  <li>صفحه را در <b>Google Chrome</b> باز کنید.</li>
                  <li>منوی سه‌نقطه <MoreVertical className="inline w-4 h-4 align-middle" /> را بزنید.</li>
                  <li><b>Install app</b> یا «نصب برنامه» را انتخاب کنید؛ اگر نبود «Add to Home screen» را بزنید.</li>
                  <li>در پیام مرورگر، «Install» یا «نصب» را تأیید کنید.</li>
                </ol>
                <p className="text-xs text-slate-500 dark:text-slate-400">اگر صفحه داخل بله یا برنامه دیگری باز شده، نشانی را در Chrome باز کنید.</p>
              </div>
            ) : (
              <div className="text-sm leading-7 space-y-2">
                <p>صفحه را در مرورگر اصلی دستگاه باز کنید و از منوی مرورگر گزینه «نصب برنامه» یا «افزودن به صفحه اصلی» را انتخاب کنید.</p>
              </div>
            )}

            <button type="button" onClick={() => setShowHelp(false)} className="w-full rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-black py-3">متوجه شدم</button>
          </section>
        </div>
      )}
    </>
  );
}
