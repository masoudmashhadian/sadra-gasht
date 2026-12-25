import { useState, type FormEvent } from 'react';
import { addDaysToJalali, getTodayJalali, jalaaliMonthLength, jalaliDaysBetween, normalizeJalaliDate, parseJalaliInput, toFaDigits, toGregorian } from '@/src/utils/jalali';
import { CalendarDays, MapPin, Plane, Search, ShieldCheck } from 'lucide-react';

const SHRINE_IMAGE = 'https://commons.wikimedia.org/wiki/Special:FilePath/Imam_Husayn_Shrine_(karbala).jpg';
const PROVINCES = ['آذربایجان شرقی','آذربایجان غربی','اردبیل','اصفهان','البرز','ایلام','بوشهر','تهران','چهارمحال و بختیاری','خراسان جنوبی','خراسان رضوی','خراسان شمالی','خوزستان','زنجان','سمنان','سیستان و بلوچستان','فارس','قزوین','قم','کردستان','کرمان','کرمانشاه','کهگیلویه و بویراحمد','گلستان','گیلان','لرستان','مازندران','مرکزی','هرمزگان','همدان','یزد'];

function jalaliToIso(value: string): string {
  const p = parseJalaliInput(value);
  if (!p || p.jd > jalaaliMonthLength(p.jy, p.jm)) return '';
  const g = toGregorian(p.jy, p.jm, p.jd);
  return `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
}

export function RegistrationView() {
  const [province, setProvince] = useState('تهران');
  const [fromDate, setFromDate] = useState(() => getTodayJalali().formatted);
  const [toDate, setToDate] = useState(() => addDaysToJalali(getTodayJalali().formatted, 3));
  const [mode, setMode] = useState<'air' | 'ground'>('air');
  const [dateError, setDateError] = useState('');

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const from = normalizeJalaliDate(fromDate);
    const to = normalizeJalaliDate(toDate);
    const fromIso = jalaliToIso(from);
    const toIso = jalaliToIso(to);
    if (!province || !fromIso || !toIso) {
      setDateError('تاریخ شروع و پایان را به‌صورت شمسی معتبر وارد کنید؛ نمونه: ۱۴۰۵/۱۰/۰۵');
      return;
    }
    const diff = jalaliDaysBetween(from, to);
    if (diff === null || diff < 0) {
      setDateError('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.');
      return;
    }
    setDateError('');
    const params = new URLSearchParams({
      origin: province,
      from: fromIso,
      to: toIso,
      mode,
      go: '1',
    });
    // The sample URL supplied by the user confirms these public search parameter names.
    window.open(`https://sadra724.ir/atabat/?${params.toString()}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div dir="rtl" className="mx-auto w-full max-w-3xl space-y-5">
      <section className="overflow-hidden rounded-3xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 shadow-sm">
        <div className="relative">
          <img src={SHRINE_IMAGE} alt="حرم مطهر امام حسین علیه‌السلام" className="w-full aspect-[16/8] object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/10 to-transparent" />
          <div className="absolute right-4 bottom-4 left-4 text-white">
            <div className="text-xs font-bold text-emerald-100">صدرا گشت گیتی</div>
            <h2 className="mt-1 text-xl sm:text-2xl font-black">ثبت‌نام سفر عتبات</h2>
            <p className="mt-1 text-xs text-white/85">جستجوی سفرهای سایت صدرا با مشخصات انتخابی شما</p>
          </div>
        </div>
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-black">
            <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 grid place-items-center"><Plane className="w-5 h-5" /></span>
            مشخصات جستجوی سفر
          </div>
          <form onSubmit={search} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5 text-xs font-bold sm:col-span-2">
              استان مبدأ
              <span className="relative block">
                <MapPin className="absolute right-3 top-3.5 w-4 h-4 text-slate-400" />
                <select required value={province} onChange={(e) => setProvince(e.target.value)} className="w-full h-11 pr-9 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                  {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </span>
            </label>
            <label className="block space-y-1.5 text-xs font-bold">
              از تاریخ (شمسی)
              <span className="relative block">
                <CalendarDays className="absolute right-3 top-3.5 w-4 h-4 text-slate-400" />
                <input required inputMode="numeric" dir="ltr" value={fromDate} onChange={(e) => setFromDate(e.target.value)} placeholder="۱۴۰۵/۱۰/۰۵" className="w-full h-11 pr-9 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-center" />
              </span>
            </label>
            <label className="block space-y-1.5 text-xs font-bold">
              تا تاریخ (شمسی)
              <span className="relative block">
                <CalendarDays className="absolute right-3 top-3.5 w-4 h-4 text-slate-400" />
                <input required inputMode="numeric" dir="ltr" value={toDate} onChange={(e) => setToDate(e.target.value)} placeholder="۱۴۰۵/۱۰/۰۸" className="w-full h-11 pr-9 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-center" />
              </span>
            </label>
            <label className="block space-y-1.5 text-xs font-bold sm:col-span-2">
              شیوه سفر
              <select required value={mode} onChange={(e) => setMode(e.target.value as 'air' | 'ground')} className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                <option value="air">هوایی</option>
                <option value="ground">زمینی</option>
              </select>
            </label>
            {dateError && <p className="sm:col-span-2 text-[11px] text-rose-600">{dateError}</p>}
            <button type="submit" className="sm:col-span-2 w-full h-12 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-sm flex items-center justify-center gap-2">
              <Search className="w-4 h-4" /> جستجوی سفر در سایت صدرا
            </button>
          </form>
          <p className="text-[11px] leading-5 text-slate-500">پس از جستجو، فهرست سفرهای موجود و گزینه ثبت‌نام را در سایت رسمی صدرا مشاهده و ادامه می‌دهید.</p>
        </div>
      </section>
      <div className="flex items-start gap-2 rounded-xl bg-slate-100 dark:bg-slate-900 p-3 text-[11px] leading-6 text-slate-500 dark:text-slate-400">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-1 text-emerald-700" />
        تاریخ‌ها در برنامه شمسی انتخاب می‌شوند و هنگام ارسال جستجو به قالب میلادی مورد انتظار سایت تبدیل می‌شوند. ثبت نهایی در سامانه رسمی صدرا انجام می‌شود.
      </div>
    </div>
  );
}
