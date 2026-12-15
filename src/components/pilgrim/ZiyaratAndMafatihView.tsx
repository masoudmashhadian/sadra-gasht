import { useState } from 'react';
import { BookOpen, Check, Search, Star, Scale, Sparkles } from 'lucide-react';
import { IRAQ_CITIES } from '@/src/data/pilgrimageData';
import { MAFATIH_DATA } from '@/src/data/mafatihData';
import { MafatihItem } from '@/src/types/app';
import { normalizeText, toFaDigits } from '@/src/utils/jalali';
import { calcShiaPrayerTimes } from '@/src/utils/prayerTimes';
import { safeReadStorage, safeWriteStorage } from '@/src/utils/cryptoAndStorage';

interface ZiyaratAndMafatihViewProps {
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onOpenMafatih: (item: MafatihItem) => void;
}

export function ZiyaratAndMafatihView({
  favorites,
  onToggleFavorite,
  onOpenMafatih,
}: ZiyaratAndMafatihViewProps) {
  const [cityId, setCityId] = useState<'najaf' | 'karbala' | 'kazemain' | 'samarra'>('karbala');
  const [doneActions, setDoneActions] = useState<string[]>(() =>
    safeReadStorage<string[]>('sadra_city_actions_v1', [])
  );
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | 'ziyarat' | 'dua' | 'travel' | 'fav'>('all');

  const city = IRAQ_CITIES[cityId];
  const pt = calcShiaPrayerTimes(city.lat, city.lon);

  const toggleAction = (id: string) => {
    const next = doneActions.includes(id)
      ? doneActions.filter((x) => x !== id)
      : [...doneActions, id];
    setDoneActions(next);
    safeWriteStorage('sadra_city_actions_v1', next);
  };

  const openById = (id: string) => {
    const found = MAFATIH_DATA.find((m) => m.id === id);
    if (found) onOpenMafatih(found);
  };

  const q = normalizeText(search);
  const filteredMafatih = MAFATIH_DATA.filter((item) => {
    if (category === 'fav' && !favorites.includes(item.id)) return false;
    if (category !== 'all' && category !== 'fav' && item.category !== category) return false;
    if (!q) return true;
    return normalizeText(`${item.title} ${item.subtitle}`).includes(q);
  });

  return (
    <div className="space-y-6">
      {/* City Selector */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black">اعمال، مراسم بعثه و احکام شهرهای عراق</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              انتخاب شهر برای مشاهده برنامه بعثه، احکام نماز مسافر و چک‌لیست اعمال
            </p>
          </div>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(['najaf', 'karbala', 'kazemain', 'samarra'] as const).map((cid) => (
              <button
                key={cid}
                type="button"
                onClick={() => setCityId(cid)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  cityId === cid
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {IRAQ_CITIES[cid].shortName.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-3">
            {/* Prayer rule + compact times */}
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-black text-amber-900 dark:text-amber-200">
                <Scale className="w-4 h-4 shrink-0" />
                حکم نماز مسافر در {city.shortName}
              </div>
              <p className="text-xs leading-6 text-slate-700 dark:text-slate-300">
                {city.prayerRule}
              </p>
              <div className="pt-1 flex flex-wrap gap-3 text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                <span>صبح: {toFaDigits(pt.fajr)}</span>
                <span>·</span>
                <span>ظهر: {toFaDigits(pt.dhuhr)}</span>
                <span>·</span>
                <span>مغرب: {toFaDigits(pt.maghrib)}</span>
              </div>
            </div>

            {/* Besat Schedule */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-black text-teal-700 dark:text-teal-300">
                <Sparkles className="w-4 h-4 shrink-0" />
                برنامه‌های بعثه در {city.shortName}
              </div>
              <ul className="space-y-1.5">
                {city.besat.map((line) => (
                  <li key={line} className="text-xs leading-6 text-slate-700 dark:text-slate-300 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-600 mt-2 shrink-0" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <div className="text-xs font-black">چک‌لیست اعمال {city.shortName}</div>
            <div className="space-y-2">
              {city.actions.map((act) => {
                const done = doneActions.includes(act.id);
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => toggleAction(act.id)}
                    className={`w-full flex items-start gap-2.5 p-2.5 rounded-xl border text-right text-xs font-bold transition ${
                      done
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-md grid place-items-center shrink-0 mt-0.5 ${
                        done ? 'bg-emerald-600 text-white' : 'border border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {done && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <span className={`leading-5 ${done ? 'line-through opacity-75' : ''}`}>
                      {act.text}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {city.prayers.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => openById(pr.id)}
                  className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold transition"
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Complete Mafatih Section */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black">مفاتیح‌الجنان کامل زائر</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              متن کامل عربی با ترجمه فارسی، تنظیم اندازه خط و شمارنده زیارت عاشورا
            </p>
          </div>
          <div className="relative sm:w-72">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی زیارت یا دعا..."
              className="w-full p-2.5 pe-9 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-teal-600"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'همه موارد'],
              ['ziyarat', 'زیارات کامل'],
              ['dua', 'ادعیه کامل'],
              ['travel', 'آداب سفر'],
              ['fav', `علاقه‌مندی‌ها (${toFaDigits(favorites.length)})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCategory(id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                category === id
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredMafatih.map((item) => {
            const isFav = favorites.includes(item.id);
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-black truncate">{item.title}</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                      {item.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.id)}
                    aria-label="نشان‌کردن"
                    className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-400"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        isFav ? 'fill-amber-500 text-amber-500' : ''
                      }`}
                    />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenMafatih(item)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-600 text-xs font-extrabold transition"
                >
                  <BookOpen className="w-3.5 h-3.5 text-teal-600" />
                  مطالعه متن کامل
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
