import { useMemo, useState } from 'react';
import { Plane, CalendarDays, Users, Search, ArrowLeftRight, Info } from 'lucide-react';
import { toJalaali, toFaDigits } from '@/src/utils/jalali';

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

const fieldClass = 'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-bold text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100';

export function DomesticFlightSearch() {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('');
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [notice, setNotice] = useState('');

  const groupedAirports = useMemo(() => AIRPORTS.reduce<Record<string, typeof AIRPORTS>>((groups, airport) => {
    (groups[airport.province] ||= []).push(airport);
    return groups;
  }, {}), []);

  const dateLabel = date ? (() => {
    const [y, m, d] = date.split('-').map(Number);
    const j = toJalaali(y, m, d);
    return `${toFaDigits(j.jd)} / ${toFaDigits(j.jm)} / ${toFaDigits(j.jy)}`;
  })() : '';

  const submit = () => {
    if (!origin || !destination || !date) {
      setNotice('لطفاً مبدأ، مقصد و تاریخ پرواز را انتخاب کنید.');
      return;
    }
    if (origin === destination) {
      setNotice('مبدأ و مقصد نمی‌توانند یکسان باشند.');
      return;
    }
    if (adults + children + infants < 1) {
      setNotice('تعداد مسافران را مشخص کنید.');
      return;
    }
    setNotice('فرم جست‌وجو آماده است؛ برای نمایش پروازها و قیمت‌های واقعی باید سرویس جست‌وجوی بلیت صدرا گشت به این فرم متصل شود.');
  };

  const airportOptions = (exclude: string) => Object.entries(groupedAirports).map(([province, airports]) => (
    <optgroup key={province} label={province}>
      {airports.filter((airport) => airport.city !== exclude).map((airport) => (
        <option key={airport.city} value={airport.city}>{airport.city} — {airport.name}</option>
      ))}
    </optgroup>
  ));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6" dir="rtl">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="rounded-3xl bg-gradient-to-l from-teal-800 via-teal-700 to-cyan-700 p-5 text-white shadow-lg">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15"><Plane className="h-6 w-6" /></span>
            <div>
              <h2 className="text-lg font-black">جست‌وجوی پرواز داخلی</h2>
              <p className="mt-1 text-xs text-teal-50">مبدأ، مقصد، تاریخ و تعداد مسافران را انتخاب کنید</p>
            </div>
          </div>
        </div>

        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <label className="block text-xs font-extrabold text-slate-700">مبدأ پرواز
              <select className={fieldClass} value={origin} onChange={(e) => { setOrigin(e.target.value); setNotice(''); }}>
                <option value="">انتخاب استان و فرودگاه مبدأ</option>
                {airportOptions(destination)}
              </select>
            </label>
            <button type="button" onClick={() => { setOrigin(destination); setDestination(origin); }} aria-label="جابجایی مبدأ و مقصد" className="mx-auto grid h-10 w-10 place-items-center rounded-full border border-teal-200 bg-teal-50 text-teal-800"><ArrowLeftRight className="h-4 w-4" /></button>
            <label className="block text-xs font-extrabold text-slate-700">مقصد پرواز
              <select className={fieldClass} value={destination} onChange={(e) => { setDestination(e.target.value); setNotice(''); }}>
                <option value="">انتخاب استان و فرودگاه مقصد</option>
                {airportOptions(origin)}
              </select>
            </label>
          </div>

          <label className="mt-5 block text-xs font-extrabold text-slate-700"><span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-teal-700" /> تاریخ پرواز</span>
            <input type="date" min={new Date().toISOString().slice(0, 10)} value={date} onChange={(e) => { setDate(e.target.value); setNotice(''); }} className={fieldClass} />
            {dateLabel && <span className="mt-1.5 block text-[11px] font-bold text-teal-700">تاریخ شمسی: {dateLabel}</span>}
          </label>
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
