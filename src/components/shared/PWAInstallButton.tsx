import { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';

const appBase = import.meta.env.BASE_URL;

interface PWAInstallButtonProps {
  variant?: 'compact' | 'banner';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'banner' ? (
        <div className="rounded-2xl border border-teal-200 dark:border-teal-900/70 bg-gradient-to-l from-teal-50 via-white to-amber-50/40 dark:from-teal-950/40 dark:via-slate-900 dark:to-slate-900 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={`${appBase}pwa-192x192.png`}
              alt="نشان همیار سفر صدرا"
              className="w-11 h-11 rounded-xl shrink-0 border border-slate-200 dark:border-slate-700"
            />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black truncate">
                نصب نسخه موبایل صدرا همسفر
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                دسترسی آفلاین در حرم، اوقات شرعی و کارت گمشدگان بدون نیاز به اینترنت
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleTrigger}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black transition"
          >
            <Download className="w-4 h-4" />
            <span>نصب روی گوشی</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleTrigger}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 text-[11px] font-extrabold hover:bg-teal-100 dark:hover:bg-teal-900/60 transition"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>نصب برنامه</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-[110] bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="صدرا همسفر"
                  className="w-10 h-10 rounded-xl"
                />
                <div>
                  <h3 className="text-sm font-black">نصب اپلیکیشن روی موبایل</h3>
                  <p className="text-[11px] text-slate-500">
                    {isIOS ? 'راهنمای نصب در آیفون (Safari)' : 'راهنمای نصب در اندروید و مرورگر'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 grid place-items-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs leading-6 text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <Share className="w-4 h-4 text-sky-600 mt-1 shrink-0" />
                  <span>
                    ۱. در نوار پایین مرورگر <strong>Safari</strong> روی دکمه <strong>اشتراک‌گذاری (Share)</strong> بزنید.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <PlusSquare className="w-4 h-4 text-teal-600 mt-1 shrink-0" />
                  <span>
                    ۲. صفحه را بالا بکشید و گزینه <strong>Add to Home Screen</strong> را انتخاب و تأیید کنید.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs leading-6 text-slate-700 dark:text-slate-300">
                <li className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  ۱. منوی سه‌نقطه بالای مرورگر (Chrome یا Edge) را باز کنید.
                </li>
                <li className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  ۲. گزینه <strong>نصب اپلیکیشن (Install App)</strong> یا <strong>Add to Home Screen</strong> را بزنید تا آیکون برنامه روی گوشی شما قرار بگیرد.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-teal-700 text-white text-xs font-black"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
}
