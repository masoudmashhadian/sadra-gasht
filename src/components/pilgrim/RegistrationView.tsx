import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addDaysToJalali, getTodayJalali, jalaaliMonthLength, jalaliDaysBetween, normalizeJalaliDate, parseJalaliInput, toFaDigits, toGregorian, JALALI_MONTHS } from '@/src/utils/jalali';
import { CalendarDays, MapPin, Plane, Search, ChevronLeft, ChevronRight } from 'lucide-react';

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


const VOICE_MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const SPOKEN_DAYS: Record<string, number> = {
  'یک':1,'اول':1,'دوم':2,'دو':2,'سوم':3,'سه':3,'چهارم':4,'چهار':4,'پنجم':5,'پنج':5,
  'ششم':6,'شش':6,'هفتم':7,'هفت':7,'هشتم':8,'هشت':8,'نهم':9,'نه':9,'دهم':10,'ده':10,
  'یازدهم':11,'یازده':11,'دوازدهم':12,'دوازده':12,'سیزدهم':13,'سیزده':13,'چهاردهم':14,
  'چهارده':14,'پانزدهم':15,'پونزدهم':15,'پانزده':15,'شونزدهم':16,'شانزدهم':16,'شانزده':16,
  'هفدهم':17,'هفده':17,'هجدهم':18,'هجده':18,'نوزدهم':19,'نوزده':19,'بیستم':20,'بیست':20,
  'بیست و یکم':21,'بیست و یک':21,'بیست و دوم':22,'بیست و دو':22,'بیست و سوم':23,'بیست و سه':23,
  'بیست و چهارم':24,'بیست و چهار':24,'بیست و پنجم':25,'بیست و پنج':25,'بیست و ششم':26,
  'بیست و شش':26,'بیست و هفتم':27,'بیست و هفت':27,'بیست و هشتم':28,'بیست و هشت':28,
  'بیست و نهم':29,'بیست و نه':29,'سی‌ام':30,'سی ام':30,'سی':30,'سی و یکم':31,'سی و یک':31
};

function voiceDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

function formatVoiceDate(year: number, month: number, day: number): string {
  return `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
}

function parseVoiceDateRange(spoken: string): { from: string; to: string } | null {
  const text = voiceDigits(spoken.normalize('NFKC'))
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[،؛]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const today = getTodayJalali();
  const slashDates = [...text.matchAll(/((?:13|14)\d{2})\s*[\/-]\s*(\d{1,2})\s*[\/-]\s*(\d{1,2})/g)];
  if (slashDates.length) {
    const dates = slashDates.slice(0, 2).map((match) => formatVoiceDate(Number(match[1]), Number(match[2]), Number(match[3])));
    return { from: dates[0], to: dates[1] || addDaysToJalali(dates[0], 3) };
  }

  const monthPattern = VOICE_MONTHS.join('|');
  const dayPattern = '(\\d{1,2}|بیست\\s+و\\s+(?:یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه)(?:م)?|بیست(?:\\s+و\\s+(?:یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه))?(?:م)?|سی(?:\\s+و\\s+یک)?(?:\\s*ام|م)?|یک|اول|دوم|سه|سوم|چهار|چهارم|پنج|پنجم|شش|ششم|هفت|هفتم|هشت|هشتم|نه|نهم|ده|دهم|یازده|یازدهم|دوازده|دوازدهم|سیزده|سیزدهم|چهارده|چهاردهم|پانزده|پانزدهم|شانزده|شانزدهم|هفده|هفدهم|هجده|هجدهم|نوزده|نوزدهم|بیستم)';
  const monthDates = [...text.matchAll(new RegExp(`(${dayPattern})\\s+(${monthPattern})(?:\\s+((?:13|14)\\d{2}))?`, 'g'))];
  if (!monthDates.length) return null;

  const dayValue = (raw: string): number => {
    const normalized = raw.replace(/\\s+/g, ' ').trim();
    if (/^\\d+$/.test(normalized)) return Number(normalized);
    return SPOKEN_DAYS[normalized] || 0;
  };
  const parsed = monthDates.slice(0, 2).map((match) => ({
    day: dayValue(match[1]),
    month: VOICE_MONTHS.indexOf(match[2]) + 1,
    year: match[3] ? Number(match[3]) : today.jy,
    hasYear: Boolean(match[3]),
  }));
  if (parsed.some((date) => !date.day || date.day < 1 || date.day > 31 || !date.month)) return null;

  if (parsed.length === 2) {
    if (parsed[0].hasYear && !parsed[1].hasYear) parsed[1].year = parsed[0].year;
    else if (!parsed[0].hasYear && parsed[1].hasYear) parsed[0].year = parsed[1].year;
    else if (!parsed[0].hasYear && !parsed[1].hasYear && (parsed[1].month < parsed[0].month || (parsed[1].month === parsed[0].month && parsed[1].day < parsed[0].day))) parsed[1].year = parsed[0].year + 1;
  } else if (!parsed[0].hasYear) {
    const candidate = formatVoiceDate(parsed[0].year, parsed[0].month, parsed[0].day);
    if (jalaliDaysBetween(today.formatted, candidate) !== null && jalaliDaysBetween(today.formatted, candidate)! < 0) parsed[0].year += 1;
  }

  const from = formatVoiceDate(parsed[0].year, parsed[0].month, parsed[0].day);
  const to = parsed[1] ? formatVoiceDate(parsed[1].year, parsed[1].month, parsed[1].day) : addDaysToJalali(from, 3);
  return { from, to };
}

export function RegistrationView() {
  const [province, setProvince] = useState('تهران');
  const [fromDate, setFromDate] = useState(() => getTodayJalali().formatted);
  const [toDate, setToDate] = useState(() => addDaysToJalali(getTodayJalali().formatted, 3));
  const [mode, setMode] = useState<'air' | 'ground'>('air');
  const [dateError, setDateError] = useState('');
  const [voiceAutoSubmit, setVoiceAutoSubmit] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const handleVoiceSearch = (event: Event) => {
      const spoken = (event as CustomEvent<{ spoken?: string }>).detail?.spoken || '';
      const normalized = spoken.normalize('NFKC').replace(/ي/g, 'ی').replace(/ك/g, 'ک');
      const provinceMatch = PROVINCES.find((name) => normalized.includes(name));
      if (provinceMatch) setProvince(provinceMatch);
      if (normalized.includes('زمینی')) setMode('ground');
      else if (normalized.includes('هوایی')) setMode('air');
      const dates = parseVoiceDateRange(normalized);
      if (dates) {
        setFromDate(dates.from);
        setToDate(dates.to);
        setDateError('');
        setVoiceAutoSubmit(true);
        window.setTimeout(() => formRef.current?.requestSubmit(), 120);
      } else {
        setDateError('استان و شیوه سفر دریافت شد؛ برای جستجوی خودکار، تاریخ را هم بگویید؛ مثلاً «از ۵ دی تا ۸ دی».');
      }
    };
    window.addEventListener('sadra-registration-voice', handleVoiceSearch);
    return () => window.removeEventListener('sadra-registration-voice', handleVoiceSearch);
  }, []);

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
    const targetUrl = makeUrl(fromIso, toIso);
    if (voiceAutoSubmit) {
      setVoiceAutoSubmit(false);
      window.location.assign(targetUrl);
    } else {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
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
          <form ref={formRef} onSubmit={search} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
        </div>
      </section>
    </div>
  );
}
