import { useState, type FormEvent } from 'react';
import { getTodayJalali, jalaaliMonthLength, normalizeJalaliDate, parseJalaliInput, toFaDigits } from '@/src/utils/jalali';
import { CalendarDays, MapPin, Plane, Search, ShieldCheck } from 'lucide-react';

const SHRINE_IMAGE = 'https://commons.wikimedia.org/wiki/Special:FilePath/Imam_Husayn_Shrine_(karbala).jpg';

export function RegistrationView() {
  const [province, setProvince] = useState('');
  const [date, setDate] = useState(() => getTodayJalali().formatted);
  const [tripType, setTripType] = useState('');
  const [searched, setSearched] = useState(false);
  const [showNotice, setShowNotice] = useState(false);
  const [dateError, setDateError] = useState('');

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!province || !date || !tripType) return;
    const normalizedDate = normalizeJalaliDate(date);
    const parsedDate = parseJalaliInput(normalizedDate);
    if (!parsedDate || parsedDate.jd > jalaaliMonthLength(parsedDate.jy, parsedDate.jm)) {
      setDateError('تاریخ شمسی را به شکل ۱۴۰۵/۰۹/۰۴ وارد کنید.');
      return;
    }
    setDateError('');
    setSearched(true);
    setShowNotice(true);
    // The destination is opened for the pilgrim; automated matching awaits a reachable public search page/API.
    window.open('https://sadra724.ir/', '_blank', 'noopener,noreferrer');
  };

  return (
    <div dir="rtl" className="mx-auto w-full max-w-3xl space-y-5">
      <section className="overflow-hidden rounded-3xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 shadow-sm">
        <div className="relative">
          <img src={SHRINE_IMAGE} alt="حرم مطهر امام حسین علیه‌السلام" className="w-full aspect-[16/8] object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/10 to-transparent" />
          <div className="absolute right-4 bottom-4 left-4 text-white">
            <div className="text-xs font-bold text-emerald-100">صدرا گشت گیتی</div>
            <h2 className="mt-1 text-xl sm:text-2xl font-black">ثبت‌نام سفر</h2>
            <p className="mt-1 text-xs text-white/85">سفر مورد نظرت را انتخاب کن</p>
          </div>
        </div>
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-black">
            <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 grid place-items-center"><Plane className="w-5 h-5" /></span>
            انتخاب مشخصات سفر
          </div>
          <form onSubmit={search} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5 text-xs font-bold">
              استان محل اعزام
              <span className="relative block">
                <MapPin className="absolute right-3 top-3.5 w-4 h-4 text-slate-400" />
                <select required value={province} onChange={(e) => { setProvince(e.target.value); setSearched(false); }} className="w-full h-11 pr-9 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                  <option value="">انتخاب استان</option>
                  {['خراسان رضوی','تهران','اصفهان','فارس','آذربایجان شرقی','قم','خوزستان'].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </span>
            </label>
            <label className="block space-y-1.5 text-xs font-bold">
              تاریخ حرکت (شمسی)
              <span className="relative block">
                <CalendarDays className="absolute right-3 top-3.5 w-4 h-4 text-slate-400" />
                <input
                  required
                  inputMode="numeric"
                  dir="ltr"
                  value={date}
                  onChange={(e) => { setDate(e.target.value); setSearched(false); setShowNotice(false); setDateError(''); }}
                  placeholder="۱۴۰۵/۰۹/۰۴"
                  className="w-full h-11 pr-9 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-center"
                />
              </span>
              <span className="block text-[10px] font-medium text-slate-500">سال/ماه/روز؛ نمونه: {toFaDigits(getTodayJalali().formatted)}</span>
              {dateError && <span className="block text-[11px] text-rose-600">{dateError}</span>}
            </label>
            <label className="block space-y-1.5 text-xs font-bold sm:col-span-2">
              نوع سفر
              <select required value={tripType} onChange={(e) => { setTripType(e.target.value); setSearched(false); }} className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                <option value="">انتخاب نوع سفر</option>
                {['عتبات عالیات','مشهد','کیش و قشم'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <button type="submit" className="sm:col-span-2 w-full h-12 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-sm flex items-center justify-center gap-2">
              <Search className="w-4 h-4" /> جستجو در سایت صدرا و ادامه ثبت‌نام
            </button>
          </form>

          {showNotice && (
            <div role="status" className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs leading-6 text-amber-900 dark:text-amber-100">
              اطلاعات انتخابی: {province} · {toFaDigits(normalizeJalaliDate(date))} · {tripType}
              <br />سایت صدرا در صفحه جدید باز شد. در حال حاضر نشانی عمومی صفحه جستجو از دسترس بررسی فنی خارج است؛ بنابراین این نسخه هنوز نمی‌تواند سفر منطبق را خودکار پیدا کند یا دکمه ثبت‌نام همان سفر را از داخل اپ اجرا کند. هیچ ظرفیت یا نتیجه‌ای به‌صورت آزمایشی نمایش داده نمی‌شود.
              <button type="button" onClick={() => setShowNotice(false)} className="block mt-2 font-black underline">بستن</button>
            </div>
          )}
        </div>
      </section>
      <div className="flex items-start gap-2 rounded-xl bg-slate-100 dark:bg-slate-900 p-3 text-[11px] leading-6 text-slate-500 dark:text-slate-400">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-1 text-emerald-700" />
        جستجوی خودکار و ثبت نهایی فقط پس از شناسایی صفحه عمومی جستجوی سایت صدرا قابل فعال‌سازی است؛ تاریخ این فرم شمسی است و سایت در صفحه جداگانه باز می‌شود.
      </div>
    </div>
  );
}
