import { useEffect, useMemo, useState } from 'react';
import { Plane, CalendarDays, Users, Search, ArrowLeftRight, Info, ChevronDown, ChevronRight, ChevronLeft, MapPin, X, Check } from 'lucide-react';
import { jalaaliMonthLength, JALALI_MONTHS, toFaDigits, toGregorian, toJalaali } from '@/src/utils/jalali';

const AIRPORTS = [
  { province: 'آذربایجان شرقی', city: 'تبریز', name: 'فرودگاه بین‌المللی شهید مدنی تبریز' },
  { province: 'آذربایجان غربی', city: 'ارومیه', name: 'فرودگاه ارومیه' },
  { province: 'اردبیل', city: 'اردبیل', name: 'فرودگاه اردبیل' },
  { province: 'اصفهان', city: 'اصفهان', name: 'فرودگاه شهید بهشتی اصفهان' },
  { province: 'اصفهان', city: 'کاشان', name: 'فرودگاه کاشان' },
  { province: 'البرز', city: 'کرج', name: 'فرودگاه پیام' },
  { province: 'ایلام', city: 'ایلام', name: 'فرودگاه شهدای ایلام' },
  { province: 'بوشهر', city: 'بوشهر', name: 'فرودگاه بوشهر' },
  { province: 'چهارمحال و بختیاری', city: 'شهرکرد', name: 'فرودگاه شهرکرد' },
  { province: 'خراسان جنوبی', city: 'بیرجند', name: 'فرودگاه بیرجند' },
  { province: 'خراسان رضوی', city: 'مشهد', name: 'فرودگاه بین‌المللی شهید هاشمی‌نژاد مشهد' },
  { province: 'خراسان رضوی', city: 'سبزوار', name: 'فرودگاه سبزوار' },
  { province: 'خراسان شمالی', city: 'بجنورد', name: 'فرودگاه بجنورد' },
  { province: 'خوزستان', city: 'اهواز', name: 'فرودگاه بین‌المللی اهواز' },
  { province: 'خوزستان', city: 'آبادان', name: 'فرودگاه آبادان' },
  { province: 'خوزستان', city: 'دزفول', name: 'فرودگاه دزفول' },
  { province: 'خوزستان', city: 'ماهشهر', name: 'فرودگاه ماهشهر' },
  { province: 'زنجان', city: 'زنجان', name: 'فرودگاه زنجان' },
  { province: 'سیستان و بلوچستان', city: 'زاهدان', name: 'فرودگاه زاهدان' },
  { province: 'سیستان و بلوچستان', city: 'چابهار', name: 'فرودگاه کنارک' },
  { province: 'فارس', city: 'شیراز', name: 'فرودگاه بین‌المللی شهید دستغیب شیراز' },
  { province: 'فارس', city: 'لامرد', name: 'فرودگاه لامرد' },
  { province: 'قزوین', city: 'قزوین', name: 'فرودگاه خدماتی/آموزشی قزوین' },
  { province: 'کردستان', city: 'سنندج', name: 'فرودگاه سنندج' },
  { province: 'کرمان', city: 'کرمان', name: 'فرودگاه کرمان' },
  { province: 'کرمان', city: 'رفسنجان', name: 'فرودگاه رفسنجان' },
  { province: 'کرمانشاه', city: 'کرمانشاه', name: 'فرودگاه شهید اشرفی اصفهانی کرمانشاه' },
  { province: 'کهگیلویه و بویراحمد', city: 'یاسوج', name: 'فرودگاه یاسوج' },
  { province: 'گلستان', city: 'گرگان', name: 'فرودگاه گرگان' },
  { province: 'گیلان', city: 'رشت', name: 'فرودگاه سردار جنگل رشت' },
  { province: 'لرستان', city: 'خرم‌آباد', name: 'فرودگاه خرم‌آباد' },
  { province: 'مازندران', city: 'ساری', name: 'فرودگاه دشت‌ناز ساری' },
  { province: 'مازندران', city: 'نوشهر', name: 'فرودگاه نوشهر' },
  { province: 'مازندران', city: 'رامسر', name: 'فرودگاه رامسر' },
  { province: 'مرکزی', city: 'اراک', name: 'فرودگاه اراک' },
  { province: 'هرمزگان', city: 'بندرعباس', name: 'فرودگاه بین‌المللی بندرعباس' },
  { province: 'هرمزگان', city: 'کیش', name: 'فرودگاه بین‌المللی کیش' },
  { province: 'هرمزگان', city: 'قشم', name: 'فرودگاه بین‌المللی دیرستان قشم' },
  { province: 'هرمزگان', city: 'بندرلنگه', name: 'فرودگاه بندرلنگه' },
  { province: 'همدان', city: 'همدان', name: 'فرودگاه همدان' },
  { province: 'یزد', city: 'یزد', name: 'فرودگاه شهید صدوقی یزد' },
  { province: 'تهران', city: 'تهران (مهرآباد)', name: 'فرودگاه مهرآباد' },
  { province: 'تهران', city: 'تهران (امام خمینی)', name: 'فرودگاه بین‌المللی امام خمینی' },
];

const fieldClass = 'mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-bold text-slate-800 outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-50';
const today = () => {
  const now = new Date();
  return toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate());
};
const dateKey = (jy: number, jm: number, jd: number) => {
  const g = toGregorian(jy, jm, jd);
  return `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
};
const dateFromKey = (value: string) => {
  const [y, m, d] = value.split('-').map(Number);
  return toJalaali(y, m, d);
};
const weekdays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

function AirportPicker({ label, value, exclude, onChange }: { label: string; value: string; exclude: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [viewport, setViewport] = useState({ height: typeof window !== 'undefined' ? window.innerHeight : 800, top: 0 });
  const selected = AIRPORTS.find((a) => a.city === value);
  const popularCities = ['تهران (مهرآباد)', 'مشهد', 'کیش', 'شیراز', 'اصفهان', 'تبریز'];
  const filtered = useMemo(() => {
    const normalize = (text: string) => text.replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim().toLocaleLowerCase('fa');
    const q = normalize(query);
    return AIRPORTS.filter((a) => a.city !== exclude && (!q || normalize(a.city + ' ' + a.name).includes(q))).sort((a, b) => {
      const ai = popularCities.indexOf(a.city); const bi = popularCities.indexOf(b.city);
      if (!q && ai !== -1 && bi === -1) return -1; if (!q && bi !== -1 && ai === -1) return 1;
      if (!q && ai !== -1 && bi !== -1) return ai - bi; return a.city.localeCompare(b.city, 'fa');
    });
  }, [exclude, query]);
  useEffect(() => {
    if (!open) return;
    const updateViewport = () => { const vv = window.visualViewport; setViewport({ height: vv?.height ?? window.innerHeight, top: vv?.offsetTop ?? 0 }); };
    updateViewport(); window.visualViewport?.addEventListener('resize', updateViewport); window.visualViewport?.addEventListener('scroll', updateViewport); window.addEventListener('resize', updateViewport);
    return () => { window.visualViewport?.removeEventListener('resize', updateViewport); window.visualViewport?.removeEventListener('scroll', updateViewport); window.removeEventListener('resize', updateViewport); };
  }, [open]);
  return (
    <div className="relative min-w-0">
      <label className="block text-xs font-extrabold text-slate-700">{label}</label>
      <button type="button" onClick={() => { setOpen(true); setQuery(''); }} className={fieldClass + ' flex items-center justify-between gap-2 text-right'}>
        <span className="flex min-w-0 items-center gap-2"><MapPin className="h-4 w-4 shrink-0 text-teal-700" /><span className="min-w-0"><span className={'block truncate ' + (selected ? 'text-slate-900' : 'text-slate-400')}>{selected?.city || 'انتخاب شهر و فرودگاه'}</span>{selected && <span className="mt-0.5 block truncate text-[10px] font-medium text-slate-400">{selected.name}</span>}</span></span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
      </button>
      {open && <div className="fixed inset-x-0 z-[110] flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-4" style={{ top: viewport.top, height: viewport.height }} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
        <div role="dialog" aria-modal="true" aria-label={label} className="flex w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl" style={{ maxHeight: Math.max(220, viewport.height - 8) }} dir="rtl">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-4"><div><h3 className="text-base font-black text-slate-900">{label}</h3><p className="mt-1 text-[11px] text-slate-500">شهر یا فرودگاه موردنظر را انتخاب کنید</p></div><button type="button" onClick={() => setOpen(false)} aria-label="بستن" className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600"><X className="h-4 w-4" /></button></div>
          <div className="shrink-0 border-b border-slate-100 p-3"><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="نام شهر یا فرودگاه را بنویسید..." aria-label="جست‌وجوی شهر یا فرودگاه" type="search" inputMode="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} dir="auto" className="w-full rounded-2xl border border-teal-600 bg-white px-4 py-3.5 text-right text-base text-slate-800 outline-none placeholder:text-slate-400 focus:ring-4 focus:ring-teal-50" /></div>
          {!query.trim() && <div className="shrink-0 px-4 pt-3"><p className="mb-2 text-xs font-extrabold text-slate-500">شهرهای پرجست‌وجو</p><div className="flex flex-wrap gap-2">{popularCities.filter((city) => city !== exclude).map((city) => <button key={city} type="button" onClick={() => { onChange(city); setOpen(false); }} className="rounded-full border border-teal-100 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800">{city}</button>)}</div></div>}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3" style={{ WebkitOverflowScrolling: 'touch' }}><p className="px-2 pb-2 pt-3 text-xs font-extrabold text-slate-500">{query.trim() ? 'نتایج جست‌وجو' : 'همه شهرها'}</p>{filtered.map((a) => <button key={a.city} type="button" onClick={() => { onChange(a.city); setOpen(false); }} className="flex w-full items-center justify-between gap-3 border-b border-slate-100 px-3 py-3.5 text-right transition hover:bg-teal-50"><span className="min-w-0"><span className="block text-sm font-extrabold text-slate-800">{a.city}</span><span className="mt-1 block truncate text-[11px] text-slate-400">{a.name}</span></span>{value === a.city ? <Check className="h-4 w-4 shrink-0 text-teal-700" /> : <MapPin className="h-4 w-4 shrink-0 text-slate-300" />}</button>)}{filtered.length === 0 && <p className="p-6 text-center text-sm text-slate-400">شهری با این نام پیدا نشد.</p>}</div>
        </div>
      </div>}
    </div>
  );
}
function JalaliDatePicker({ value, onChange, minValue = '' }: { value: string; onChange: (value: string) => void; minValue?: string }) {
  const t = today();
  const minimum = minValue ? dateFromKey(minValue) : t;
  const selected = value ? dateFromKey(value) : null;
  const [month, setMonth] = useState({ jy: selected?.jy ?? minimum.jy, jm: selected?.jm ?? minimum.jm });
  const firstDay = new Date(Date.UTC(...(() => { const g = toGregorian(month.jy, month.jm, 1); return [g.gy, g.gm - 1, g.gd] as [number, number, number]; })())).getUTCDay();
  const offset = (firstDay + 1) % 7;
  const count = jalaaliMonthLength(month.jy, month.jm);
  const cells = [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  const changeMonth = (delta: number) => {
    const total = month.jy * 12 + month.jm - 1 + delta;
    setMonth({ jy: Math.floor(total / 12), jm: ((total % 12) + 12) % 12 + 1 });
  };
  const minKey = minValue || dateKey(t.jy, t.jm, t.jd);
  return (
    <div className="mt-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm" dir="rtl">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" onClick={() => changeMonth(1)} aria-label="ماه بعد" className="grid h-9 w-9 place-items-center rounded-xl bg-slate-50 text-slate-600"><ChevronRight className="h-4 w-4" /></button>
        <div className="text-sm font-black text-slate-800">{JALALI_MONTHS[month.jm - 1]} {toFaDigits(month.jy)}</div>
        <button type="button" onClick={() => changeMonth(-1)} disabled={month.jy < t.jy || (month.jy === t.jy && month.jm <= t.jm)} aria-label="ماه قبل" className="grid h-9 w-9 place-items-center rounded-xl bg-slate-50 text-slate-600 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdays.map((d, i) => <div key={i} className="py-2 text-[10px] font-bold text-slate-400">{d}</div>)}
        {cells.map((day, i) => {
          if (!day) return <span key={`blank-${i}`} />;
          const key = dateKey(month.jy, month.jm, day);
          const active = value === key;
          const disabled = key < minKey;
          return <button key={day} type="button" disabled={disabled} onClick={() => onChange(key)} className={`aspect-square rounded-xl text-xs font-bold transition ${active ? 'bg-teal-700 text-white shadow' : disabled ? 'text-slate-200' : 'text-slate-700 hover:bg-teal-50'}`}>{toFaDigits(day)}</button>;
        })}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="text-[10px] text-slate-400">تقویم هجری شمسی</span>
        <button type="button" onClick={() => { setMonth({ jy: t.jy, jm: t.jm }); onChange(''); }} className="text-[10px] font-bold text-teal-700">پاک کردن تاریخ</button>
      </div>
    </div>
  );
}

export function DomesticFlightSearch() {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [tripType, setTripType] = useState<'oneway' | 'roundtrip'>('oneway');
  const [date, setDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [returnCalendarOpen, setReturnCalendarOpen] = useState(false);
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [notice, setNotice] = useState('');
  const formatJalali = (value: string) => value ? (() => { const j = dateFromKey(value); return `${toFaDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${toFaDigits(j.jy)}`; })() : '';
  const dateLabel = formatJalali(date);
  const returnDateLabel = formatJalali(returnDate);
  const nearbyDates = date ? [1, 2, 3].map((delta) => {
    const [y, m, d] = date.split('-').map(Number);
    const next = new Date(Date.UTC(y, m - 1, d + delta));
    return next.toISOString().slice(0, 10);
  }) : [];

  const submit = () => {
    if (!origin || !destination || !date || (tripType === 'roundtrip' && !returnDate)) { setNotice(tripType === 'roundtrip' ? 'لطفاً مبدأ، مقصد، تاریخ رفت و تاریخ برگشت را انتخاب کنید.' : 'لطفاً مبدأ، مقصد و تاریخ پرواز را انتخاب کنید.'); return; }
    if (origin === destination) { setNotice('مبدأ و مقصد نمی‌توانند یکسان باشند.'); return; }
    if (tripType === 'roundtrip' && returnDate < date) { setNotice('تاریخ برگشت نمی‌تواند قبل از تاریخ رفت باشد.'); return; }
    setNotice(tripType === 'roundtrip'
      ? 'بازه رفت‌وبرگشت ثبت شد. برای بررسی موجودی و پیشنهاد خودکار تاریخ‌های جایگزین، سرویس جست‌وجوی پرواز صدرا گشت باید متصل شود.'
      : 'تاریخ پرواز یک‌طرفه ثبت شد. برای نمایش پروازها و قیمت‌های واقعی، سرویس جست‌وجوی بلیت صدرا گشت باید متصل شود.');
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6" dir="rtl">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="rounded-3xl bg-gradient-to-l from-teal-800 via-teal-700 to-cyan-700 p-5 text-white shadow-lg">
          <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15"><Plane className="h-6 w-6" /></span><div><h2 className="text-lg font-black">جست‌وجوی پرواز داخلی</h2><p className="mt-1 text-xs text-teal-50">مبدأ، مقصد، تاریخ و تعداد مسافران را انتخاب کنید</p></div></div>
        </div>

        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-black text-slate-800">نوع سفر</div>
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5">
            <button type="button" onClick={() => { setTripType('oneway'); setReturnDate(''); setReturnCalendarOpen(false); setNotice(''); }} className={`rounded-xl px-3 py-3 text-sm font-black transition ${tripType === 'oneway' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-500'}`}>یک‌طرفه</button>
            <button type="button" onClick={() => { setTripType('roundtrip'); setNotice(''); }} className={`rounded-xl px-3 py-3 text-sm font-black transition ${tripType === 'roundtrip' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-500'}`}>رفت‌وبرگشت</button>
          </div>
          <div className="mb-3 mt-5 flex items-center gap-2 text-sm font-black text-slate-800">مسیر پرواز <span className="text-[10px] font-medium text-slate-400">انتخاب مستقیم شهر و فرودگاه</span></div>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <AirportPicker label="مبدأ پرواز" value={origin} exclude={destination} onChange={(v) => { setOrigin(v); setNotice(''); }} />
            <button type="button" onClick={() => { setOrigin(destination); setDestination(origin); }} aria-label="جابجایی مبدأ و مقصد" className="mx-auto grid h-10 w-10 place-items-center rounded-full border border-teal-200 bg-teal-50 text-teal-800"><ArrowLeftRight className="h-4 w-4" /></button>
            <AirportPicker label="مقصد پرواز" value={destination} exclude={origin} onChange={(v) => { setDestination(v); setNotice(''); }} />
          </div>

          <div className="mt-5">
            <label className="block text-xs font-extrabold text-slate-700"><span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-teal-700" /> تاریخ پرواز (شمسی)</span></label>
            <button type="button" onClick={() => setCalendarOpen((v) => !v)} className={`${fieldClass} flex items-center justify-between text-right`}><span className={dateLabel ? 'text-slate-900' : 'text-slate-400'}>{dateLabel || 'انتخاب تاریخ شمسی'}</span><CalendarDays className="h-4 w-4 text-teal-700" /></button>
            {calendarOpen && <JalaliDatePicker value={date} onChange={(v) => { setDate(v); if (returnDate && returnDate < v) setReturnDate(''); setCalendarOpen(false); setNotice(''); }} />}
          </div>
          {tripType === 'roundtrip' && (
            <div className="mt-4">
              <label className="block text-xs font-extrabold text-slate-700"><span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-teal-700" /> تاریخ برگشت (شمسی)</span></label>
              <button type="button" disabled={!date} onClick={() => setReturnCalendarOpen((v) => !v)} className={`${fieldClass} flex items-center justify-between text-right disabled:cursor-not-allowed disabled:opacity-50`}><span className={returnDateLabel ? 'text-slate-900' : 'text-slate-400'}>{returnDateLabel || (date ? 'انتخاب تاریخ برگشت' : 'ابتدا تاریخ رفت را انتخاب کنید')}</span><CalendarDays className="h-4 w-4 text-teal-700" /></button>
              {returnCalendarOpen && <JalaliDatePicker value={returnDate} minValue={date} onChange={(v) => { setReturnDate(v); setReturnCalendarOpen(false); setNotice(''); }} />}
            </div>
          )}
          {date && (
            <div className="mt-4 rounded-2xl bg-teal-50 p-3">
              <p className="text-xs font-extrabold text-teal-900">تاریخ‌های نزدیک برای بررسی جایگزین</p>
              <p className="mt-1 text-[10px] leading-5 text-teal-800">اگر تاریخ انتخابی ظرفیت نداشت، می‌توانید این تاریخ‌ها را نیز بررسی کنید. موجودی آن‌ها هنوز از سامانه استعلام نشده است.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {nearbyDates.map((key) => <button key={key} type="button" onClick={() => { setDate(key); if (returnDate && returnDate < key) setReturnDate(''); setNotice('تاریخ رفت تغییر کرد؛ لطفاً در صورت نیاز تاریخ برگشت را دوباره بررسی کنید.'); }} className="rounded-xl border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-800">{formatJalali(key)}</button>)}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-black text-slate-800"><Users className="h-5 w-5 text-teal-700" /> تعداد مسافران</div>
          <div className="space-y-3">
            {[
              { label: 'بزرگسال', hint: '۱۲ سال به بالا', value: adults, set: setAdults, min: 1 },
              { label: 'کودک', hint: '۲ تا ۱۲ سال', value: children, set: setChildren, min: 0 },
              { label: 'نوزاد', hint: 'زیر ۲ سال', value: infants, set: setInfants, min: 0 },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-3">
                <div><div className="text-sm font-extrabold text-slate-800">{item.label}</div><div className="mt-0.5 text-[11px] text-slate-500">{item.hint}</div></div>
                <div className="flex items-center gap-3">
                  <button type="button" disabled={item.value <= item.min} onClick={() => item.set(Math.max(item.min, item.value - 1))} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-lg font-black disabled:opacity-30">−</button>
                  <span className="min-w-5 text-center text-sm font-black tabular-nums">{toFaDigits(item.value)}</span>
                  <button type="button" disabled={adults + children + infants >= 9} onClick={() => item.set(item.value + 1)} className="grid h-9 w-9 place-items-center rounded-xl border border-teal-200 bg-white text-lg font-black text-teal-800 disabled:opacity-30">+</button>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[10px] text-slate-400">حداکثر ۹ مسافر در هر جست‌وجو؛ حداقل یک بزرگسال الزامی است.</p>
        </section>

        {notice && <div role="status" className="flex gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-900"><Info className="mt-1 h-4 w-4 shrink-0" />{notice}</div>}
        <button type="button" onClick={submit} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-teal-800 to-teal-600 px-4 py-4 text-sm font-black text-white shadow-lg shadow-teal-900/15 transition hover:brightness-105"><Search className="h-5 w-5" /> جست‌وجوی پرواز</button>
      </div>
    </div>
  );
}
