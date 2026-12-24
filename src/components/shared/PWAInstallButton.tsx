import { useState } from 'react';
import { Download, Share, PlusSquare, X, Smartphone, Chrome, Globe } from 'lucide-react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';

const appBase = import.meta.env.BASE_URL;

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleTrigger = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) setShowGuide(true);
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        aria-label="نصب برنامه صدرا روی گوشی یا رایانه"
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 text-[11px] font-extrabold hover:bg-teal-100 dark:hover:bg-teal-900/60 transition"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>نصب برنامه</span>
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
                  <p className="text-[11px] text-slate-500">راهنمای نصب برای همهٔ گوشی‌ها و مرورگرها</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowGuide(false)} aria-label="بستن" className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 grid place-items-center">
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInstallable && (
              <button type="button" onClick={handleTrigger} className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-black text-white">
                <Download className="w-4 h-4" /> نصب مستقیم برنامه
              </button>
            )}

            <div className="space-y-2.5 text-xs leading-6 text-slate-700 dark:text-slate-300 max-h-[55vh] overflow-y-auto">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="flex items-center gap-2 font-black mb-1"><Smartphone className="w-4 h-4 text-teal-600" /> اندروید: سامسونگ، شیائومی، نوکیا، هواوی و سایر برندها</div>
                <p>در Chrome: منوی سه‌نقطه ← «Install app / نصب برنامه» یا «Add to Home screen / افزودن به صفحهٔ اصلی».</p>
                <p>در Samsung Internet: منو ← «Add page to» ← «Home screen».</p>
                <p>در مرورگر شیائومی یا هواوی: منو یا گزینهٔ ابزارها ← «Add to Home screen / افزودن به صفحهٔ اصلی». در صورت نبودن گزینه، همین نشانی را در Chrome باز کنید.</p>
                <p>در Firefox اندروید: منوی سه‌نقطه ← «Install» یا «Add to Home screen».</p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="flex items-center gap-2 font-black mb-1"><Share className="w-4 h-4 text-sky-600" /> آیفون و آیپد</div>
                <p>صفحه را در Safari باز کنید ← دکمهٔ اشتراک‌گذاری ← «Add to Home Screen / افزودن به صفحهٔ اصلی» ← «Add / افزودن».</p>
                <p>در iOS نصب از منوی اشتراک‌گذاری انجام می‌شود؛ دکمهٔ نصب مستقیم ممکن است در دسترس نباشد.</p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="flex items-center gap-2 font-black mb-1"><Globe className="w-4 h-4 text-indigo-600" /> رایانه: ویندوز، مک و لینوکس</div>
                <p>در Chrome یا Edge، نماد نصب کنار نوار نشانی یا منوی مرورگر ← «Install this site as an app / نصب این سایت به‌عنوان برنامه».</p>
              </div>
              <p className="text-[11px] text-slate-500">پس از نصب، آیکون «صدرا همسفر» روی صفحهٔ اصلی یا فهرست برنامه‌ها قرار می‌گیرد. اگر برنامه را حذف کردید، دوباره سایت را باز کنید و همین مراحل را انجام دهید.</p>
            </div>

            <button type="button" onClick={() => setShowGuide(false)} className="w-full py-2.5 rounded-xl bg-teal-700 text-white text-xs font-black">متوجه شدم</button>
          </section>
        </div>
      )}
    </>
  );
}
