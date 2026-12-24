import { useState } from 'react';
import { Download, Share, Smartphone, MonitorDown, X, ExternalLink } from 'lucide-react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';

const appBase = import.meta.env.BASE_URL;

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const openChrome = () => {
    const cleanUrl = window.location.href.split('#')[0];
    const intent = `intent://${window.location.host}${window.location.pathname}${window.location.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(cleanUrl)};end`;
    window.location.href = intent;
  };

  const handleTrigger = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) setShowGuide(true);
      return;
    }
    if (/Android/i.test(navigator.userAgent) && !/; wv\)/i.test(navigator.userAgent)) {
      setShowGuide(true);
      return;
    }
    setShowGuide(true);
  };

  const handleDirectInstall = async () => {
    const accepted = await install();
    if (!accepted) setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        aria-label="نصب برنامه صدرا روی صفحه اصلی"
        className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-teal-700 text-white text-sm font-black shadow-md hover:bg-teal-800 transition"
      >
        <Download className="w-5 h-5 shrink-0" />
        <span>نصب اپ روی صفحه اصلی</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[110] bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setShowGuide(false); }}
        >
          <section className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4" dir="rtl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src={`${appBase}pwa-192x192.png`} alt="آیکون صدرا همسفر" className="w-11 h-11 rounded-xl" />
                <div>
                  <h3 className="text-sm font-black">نصب همیار سفر صدرا</h3>
                  <p className="text-[11px] text-slate-500">افزودن آیکون برنامه به صفحهٔ اصلی گوشی</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowGuide(false)} aria-label="بستن" className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 grid place-items-center"><X className="w-4 h-4" /></button>
            </div>

            {isInstallable && (
              <button type="button" onClick={handleDirectInstall} className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-black text-white">
                <Download className="w-4 h-4" /> نصب مستقیم برنامه
              </button>
            )}

            {isIOS ? (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs leading-6">
                <div className="font-black mb-1"><Share className="inline w-4 h-4 ml-1" /> آیفون و آیپد</div>
                در Safari دکمهٔ اشتراک‌گذاری را بزنید، «Add to Home Screen / افزودن به صفحهٔ اصلی» و سپس «Add / افزودن» را انتخاب کنید.
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs leading-6">
                <div className="font-black mb-1"><Smartphone className="inline w-4 h-4 ml-1" /> اندروید (از جمله سامسونگ)</div>
                اگر نصب مستقیم نمایش داده نشد، صفحه را در Chrome یا Samsung Internet باز کنید. در Chrome: منوی سه‌نقطه ← «Install app / نصب برنامه» یا «Add to Home screen / افزودن به صفحهٔ اصلی». در Samsung Internet: منو ← «Add page to» ← «Home screen».
              </div>
            )}

            {/Android/i.test(navigator.userAgent) && (
              <button type="button" onClick={openChrome} className="w-full flex items-center justify-center gap-2 rounded-xl border border-teal-700 py-3 text-xs font-black text-teal-800 dark:text-teal-200">
                <ExternalLink className="w-4 h-4" /> باز کردن همین صفحه در Chrome
              </button>
            )}

            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 p-3 text-[11px] leading-5 text-amber-800 dark:text-amber-200">
              مرورگرها اجازهٔ نصب اجباری و بی‌اجازه نمی‌دهند؛ با زدن دکمهٔ نصب، پنجرهٔ رسمی خود گوشی/مرورگر باز می‌شود. پس از تأیید، آیکون صدرا روی صفحهٔ اصلی قرار می‌گیرد.
            </div>
            <button type="button" onClick={() => setShowGuide(false)} className="w-full py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-black">بستن راهنما</button>
          </section>
        </div>
      )}
    </>
  );
}
