import { useState, useEffect } from 'react';
import { X, Briefcase } from 'lucide-react';
import { TRAVEL_KIT } from '@/src/data/pilgrimageData';

interface TravelKitModalProps {
  open: boolean;
  initialCountry?: 'iraq' | 'iran';
  onClose: () => void;
}

export function TravelKitModal({ open, initialCountry = 'iraq', onClose }: TravelKitModalProps) {
  const [country, setCountry] = useState<'iraq' | 'iran'>(initialCountry);

  useEffect(() => {
    setCountry(initialCountry);
  }, [initialCountry, open]);

  if (!open) return null;

  const data = TRAVEL_KIT[country];

  return (
    <div
      className="fixed inset-0 z-[95] bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <header className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 grid place-items-center">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black">نیازها و چک‌لیست سفر</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">اقلام و توصیه‌های ضروری کاروان</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 grid place-items-center text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 max-w-xs">
            <button
              type="button"
              onClick={() => setCountry('iraq')}
              className={`py-1.5 rounded-lg text-xs font-extrabold transition ${
                country === 'iraq'
                  ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              سفر عراق
            </button>
            <button
              type="button"
              onClick={() => setCountry('iran')}
              className={`py-1.5 rounded-lg text-xs font-extrabold transition ${
                country === 'iran'
                  ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              سفر ایران
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {data.cards.map((card) => (
            <div
              key={card.title}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-2"
            >
              <h4 className="text-xs font-black text-slate-900 dark:text-slate-100">{card.title}</h4>
              <ul className="space-y-1.5">
                {card.items.map((item) => (
                  <li key={item} className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-600 mt-1.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
