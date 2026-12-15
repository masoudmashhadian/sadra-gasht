import { useState, useEffect } from 'react';
import { X, Star, RotateCcw, Plus, Minus, BookOpen } from 'lucide-react';
import { MafatihItem } from '@/src/types/app';
import { toFaDigits } from '@/src/utils/jalali';
import { safeReadStorage, safeWriteStorage } from '@/src/utils/cryptoAndStorage';

interface MafatihReaderModalProps {
  item: MafatihItem | null;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
}

export function MafatihReaderModal({
  item,
  isFavorite,
  onToggleFavorite,
  onClose,
}: MafatihReaderModalProps) {
  const [fontSize, setFontSize] = useState<number>(() =>
    safeReadStorage<number>('sadra_mafatih_font', 22)
  );
  const [showPersian, setShowPersian] = useState(true);
  const [ashuraLaan, setAshuraLaan] = useState<number>(() =>
    safeReadStorage<number>('sadra_ashura_laan', 0)
  );
  const [ashuraSalam, setAshuraSalam] = useState<number>(() =>
    safeReadStorage<number>('sadra_ashura_salam', 0)
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (item) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  const updateFont = (delta: number) => {
    const next = Math.min(34, Math.max(16, fontSize + delta));
    setFontSize(next);
    safeWriteStorage('sadra_mafatih_font', next);
  };

  const bumpLaan = () => {
    const next = Math.min(100, ashuraLaan + 1);
    setAshuraLaan(next);
    safeWriteStorage('sadra_ashura_laan', next);
    navigator.vibrate?.(12);
  };

  const bumpSalam = () => {
    const next = Math.min(100, ashuraSalam + 1);
    setAshuraSalam(next);
    safeWriteStorage('sadra_ashura_salam', next);
    navigator.vibrate?.(12);
  };

  const resetCounters = () => {
    setAshuraLaan(0);
    setAshuraSalam(0);
    safeWriteStorage('sadra_ashura_laan', 0);
    safeWriteStorage('sadra_ashura_salam', 0);
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <header className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 grid place-items-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black truncate">{item.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{item.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => updateFont(-2)}
              aria-label="کاهش اندازه متن"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 grid place-items-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => updateFont(2)}
              aria-label="افزایش اندازه متن"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 grid place-items-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(item.id)}
              aria-label="افزودن به علاقه‌مندی"
              className={`w-9 h-9 rounded-lg border grid place-items-center transition ${
                isFavorite
                  ? 'bg-amber-50 border-amber-300 text-amber-600 dark:bg-amber-950/50 dark:border-amber-800'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Star className={`w-4 h-4 ${isFavorite ? 'fill-amber-500' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 grid place-items-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            اندازه خط: <strong className="tabular-nums text-slate-800 dark:text-slate-200">{toFaDigits(fontSize)}</strong>
          </span>
          <button
            type="button"
            onClick={() => setShowPersian((v) => !v)}
            className="text-xs font-bold text-teal-700 dark:text-teal-300 hover:underline"
          >
            {showPersian ? 'مخفی‌کردن ترجمه فارسی' : 'نمایش ترجمه فارسی'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {item.id === 'ashura' && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
                  شمارنده ۱۰۰ مرتبه لعن و سلام زیارت عاشورا
                </span>
                <button
                  type="button"
                  onClick={resetCounters}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  صفر کردن
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={bumpLaan}
                  className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-right hover:border-amber-400 transition active:scale-[0.98]"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-600 dark:text-slate-300">لعن ۱۰۰ مرتبه</div>
                    <div className="text-sm font-black tabular-nums text-amber-700 dark:text-amber-300">
                      {toFaDigits(ashuraLaan)} / ۱۰۰
                    </div>
                  </div>
                  <span className="w-7 h-7 rounded-lg bg-amber-600 text-white grid place-items-center font-black">+</span>
                </button>
                <button
                  type="button"
                  onClick={bumpSalam}
                  className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-right hover:border-teal-400 transition active:scale-[0.98]"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-600 dark:text-slate-300">سلام ۱۰۰ مرتبه</div>
                    <div className="text-sm font-black tabular-nums text-teal-700 dark:text-teal-300">
                      {toFaDigits(ashuraSalam)} / ۱۰۰
                    </div>
                  </div>
                  <span className="w-7 h-7 rounded-lg bg-teal-600 text-white grid place-items-center font-black">+</span>
                </button>
              </div>
            </div>
          )}

          <div className="space-y-4">
            {item.verses.map((v, idx) => {
              const isLaan = v.counterKey === 'ashura_laan';
              const isSalam = v.counterKey === 'ashura_salam';
              const counterVal = isLaan ? ashuraLaan : isSalam ? ashuraSalam : 0;

              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-3.5 space-y-2.5 ${
                    isLaan
                      ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/15'
                      : isSalam
                        ? 'border-teal-200 dark:border-teal-900/60 bg-teal-50/40 dark:bg-teal-950/15'
                        : 'border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/30'
                  }`}
                >
                  <p
                    className="font-arabic text-slate-900 dark:text-slate-100 text-justify"
                    style={{ fontSize: `${fontSize}px` }}
                  >
                    {v.ar}
                  </p>
                  {showPersian && v.fa && (
                    <p className="text-xs sm:text-sm leading-7 text-slate-600 dark:text-slate-300 border-t border-slate-200/60 dark:border-slate-800/60 pt-2">
                      {v.fa}
                    </p>
                  )}
                  {(isLaan || isSalam) && (
                    <div className="pt-1 flex items-center justify-between gap-2 border-t border-slate-200/60 dark:border-slate-800/60">
                      <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300 tabular-nums">
                        شمارش انجام‌شده: {toFaDigits(counterVal)} از ۱۰۰
                      </span>
                      <button
                        type="button"
                        onClick={isLaan ? bumpLaan : bumpSalam}
                        disabled={counterVal >= 100}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black text-white transition active:scale-95 disabled:opacity-60 ${
                          isLaan
                            ? 'bg-amber-600 hover:bg-amber-700'
                            : 'bg-teal-700 hover:bg-teal-800'
                        }`}
                      >
                        {counterVal >= 100 ? '۱۰۰ مرتبه کامل شد ✓' : 'تکرار +۱'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
