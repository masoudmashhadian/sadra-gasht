import { useState, type FormEvent } from 'react';
import { addDaysToJalali, getTodayJalali, jalaaliMonthLength, jalaliDaysBetween, normalizeJalaliDate, parseJalaliInput, toFaDigits, toGregorian, JALALI_MONTHS } from '@/src/utils/jalali';
import { CalendarDays, MapPin, Plane, Search, ShieldCheck, ChevronLeft, ChevronRight } from 'lucide-react';

const PROVINCES = ['آذربایجان شرقی','آذربایجان غربی','اردبیل','اصفهان','البرز','ایلام','بوشهر','تهران','چهارمحال و بختیاری','خراسان جنوبی','خراسان رضوی','خراسان شمالی','خوزستان','زنجان','سمنان','سیستان و بلوچستان','فارس','قزوین','قم','کردستان','کرمان','کرمانشاه','کهگیلویه و بویراحمد','گلستان','گیلان','لرستان','مازندران','مرکزی','هرمزگان','همدان','یزد'];

function jalaliToIso(value: string): string {
  const p = parseJalaliInput(value);
  if (!p || p.jd > jalaaliMonthLength(p.jy, p.jm)) return '';
  const g = toGregorian(p.jy, p.jm, p.jd);
  return `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
}

function JalaliDatePicker({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const parsed = parseJalaliInput(value) || getTodayJalali();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState({ jy: parsed.jy, jm: parsed.jm });
  const firstGregorian = toGregorian(view.jy, view.jm, 1);
  const firstWeekday = (new Date(Date.UTC(firstGregorian.gy, firstGregorian.gm - 1, firstGregorian.gd)).getUTCDay() + 1) % 7;
  const days = jalaaliMonthLength(view.jy, view.jm);
  // Use explicit grid coordinates instead of relying on browser RTL auto-placement.
  // Saturday is always the rightmost column; Friday is always the leftmost.
  const calendarDays = Array.from({ length: days }, (_, i) => i + 1);
  const shiftMonth = (delta: number) => {
    const totalMonths = view.jy * 12 + (view.jm - 1) + delta;
    const jy = Math.floor(totalMonths / 12);
    const jm = ((totalMonths % 12) + 12) % 12 + 1;
    setView({ jy, jm });
  };
  return (
    <div className="relative space-y-1.5 text-xs font-bold">
      <span>{label}</span>
      <button type="button" onClick={() => { if (!open) setView({ jy: parsed.jy, jm: parsed.jm }); setOpen(!open); }} className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm flex items-center justify-between">
        <span className="flex items-center gap-2"><CalendarDays className="w-4 h-4 text-emerald-700" /><span dir="ltr" style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>{toFaDigits(value.replaceAll(' ', ''))}</span></span>
        <ChevronLeft className="w-4 h-4 text-slate-400" />
      </button>
      {open && <div className="absolute z-30 top-full mt-2 right-0 w-full min-w-[270px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-xl" dir="rtl">
        <div className="flex items-center justify-between mb-3">
          <button type="button" aria-label="ماه قبل" title="ماه قبل" onClick={() => shiftMonth(-1)} className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 grid place-items-center"><ChevronRight className="w-4 h-4" /></button>
          <strong className="text-sm">{JALALI_MONTHS[view.jm - 1]} {toFaDigits(view.jy)}</strong>
          <button type="button" aria-label="ماه بعد" title="ماه بعد" onClick={() => shiftMonth(1)} className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 grid place-items-center"><ChevronLeft className="w-4 h-4" /></button>
        </div>
        <div dir="ltr" className="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-500 mb-1" style={{ direction: 'ltr' }}>{['ج','پ','چ','س','د','ی','ش'].map((d) => <span key={d} className="py-1">{d}</span>)}</div>
        <div dir="ltr" className="grid grid-cols-7 gap-1" style={{ direction: 'ltr' }}>
          {calendarDays.map((day) => {
            const offset = firstWeekday + day - 1;
            const selected = value === `${view.jy}/${String(view.jm).padStart(2,'0')}/${String(day).padStart(2,'0')}`;
            return <button key={day} type="button" style={{ gridColumn: 7 - (offset % 7), gridRow: Math.floor(offset / 7) + 1 }} onClick={() => { onChange(`${view.jy}/${String(view.jm).padStart(2,'0')}/${String(day).padStart(2,'0')}`); setOpen(false); }} className={`h-9 rounded-lg text-xs font-bold ${selected ? 'bg-emerald-700 text-white' : 'hover:bg-emerald-50 dark:hover:bg-emerald-950/50'}`}>{toFaDigits(day)}</button>;
          })}
        </div>
        <button type="button" onClick={() => { onChange(getTodayJalali().formatted); const t=getTodayJalali(); setView({jy:t.jy,jm:t.jm}); setOpen(false); }} className="mt-2 w-full py-2 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40">امروز</button>
      </div>}
    </div>
  );
}

export function RegistrationView() {
  const [province, setProvince] = useState('تهران');
  const [fromDate, setFromDate] = useState(() => getTodayJalali().formatted);
  const [toDate, setToDate] = useState(() => addDaysToJalali(getTodayJalali().formatted, 3));
  const [mode, setMode] = useState<'air' | 'ground'>('air');
  const [dateError, setDateError] = useState('');
  const [showNearby, setShowNearby] = useState(false);

  const makeUrl = (from: string, to: string) => {
    const params = new URLSearchParams({ origin: province, from, to, mode, go: '1' });
    return `https://sadra724.ir/atabat/?${params.toString()}`;
  };

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const from = normalizeJalaliDate(fromDate);
    const to = normalizeJalaliDate(toDate);
    const fromIso = jalaliToIso(from);
    const toIso = jalaliToIso(to);
    if (!province || !fromIso || !toIso) {
      setDateError('لطفاً تاریخ‌های معتبر را از تقویم شمسی انتخاب کنید.');
      return;
    }
    const diff = jalaliDaysBetween(from, to);
    if (diff === null || diff < 0) {
      setDateError('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.');
      return;
    }
    setDateError('');
    window.open(makeUrl(fromIso, toIso), '_blank', 'noopener,noreferrer');
    setShowNearby(true);
  };

  const searchNearby = () => {
    const from = jalaliToIso(normalizeJalaliDate(fromDate));
    const nearbyEnd = jalaliToIso(addDaysToJalali(fromDate, 30));
    if (from && nearbyEnd) window.open(makeUrl(from, nearbyEnd), '_blank', 'noopener,noreferrer');
  };

  return (
    <div dir="rtl" className="mx-auto w-full max-w-3xl space-y-5">
      <section className="overflow-visible rounded-3xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 shadow-sm">
        <div className="relative overflow-hidden rounded-t-3xl">
          <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Karbala.j.jpg/1280px-Karbala.j.jpg" alt="حرم مطهر امام حسین علیه‌السلام در کربلا" className="w-full aspect-[16/8] object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/10 to-transparent" />
          <div className="absolute right-4 bottom-4 left-4 text-white">
            <div className="text-xs font-bold text-emerald-100">صدرا گشت گیتی</div>
            <h2 className="mt-1 text-xl sm:text-2xl font-black">ثبت‌نام سفر عتبات</h2>
            <p className="mt-1 text-xs text-white/85">جستجوی سفرهای واقعی سایت صدرا</p>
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
            <JalaliDatePicker label="از تاریخ اعزام (شمسی)" value={fromDate} onChange={setFromDate} />
            <JalaliDatePicker label="تا تاریخ (شمسی)" value={toDate} onChange={setToDate} />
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
          {showNearby && <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/20 p-3 space-y-2">
            <p className="text-xs leading-6 text-slate-700 dark:text-slate-200">اگر در بازه انتخابی سفری پیدا نشد، تاریخ‌های نزدیک را هم در سامانه رسمی بررسی کن:</p>
            <button type="button" onClick={searchNearby} className="w-full h-10 rounded-lg bg-amber-600 text-white text-xs font-black">بررسی اعزام‌های ۳۰ روز آینده</button>
          </div>}
          <p className="text-[11px] leading-5 text-slate-500">با انتخاب جستجو، سامانه رسمی صدرا با استان، نوع سفر و بازه تاریخ انتخابی باز می‌شود. مشاهده ظرفیت و ثبت نهایی در همان سامانه انجام می‌شود.</p>
        </div>
      </section>
      <div className="flex items-start gap-2 rounded-xl bg-slate-100 dark:bg-slate-900 p-3 text-[11px] leading-6 text-slate-500 dark:text-slate-400">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-1 text-emerald-700" />
        تقویم برنامه کاملاً شمسی است و تاریخ‌ها هنگام جستجو به قالب میلادی مورد انتظار سایت تبدیل می‌شوند. این نسخه تاریخ‌ها را به قالب موردنیاز سامانه تبدیل می‌کند و ظرفیت یا قیمت ساختگی نشان نمی‌دهد. فیلتر حداکثر بودجه پس از فراهم‌شدن دسترسی مطمئن به قیمت سفرهای واقعی فعال خواهد شد.
      </div>
    </div>
  );
}
