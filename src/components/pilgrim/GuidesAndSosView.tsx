import { useState } from 'react';
import {
  Phone,
  ExternalLink,
  Smartphone,
  ShieldAlert,
  Check,
  FileCheck2,
  Send,
  LocateFixed,
  Save,
} from 'lucide-react';
import { DEFAULT_LUGGAGE, TAX_TARIFFS } from '@/src/data/pilgrimageData';
import { SosContacts, SupportTicket } from '@/src/types/app';
import {
  getTodayJalali,
  jalaliDaysBetween,
  normalizeJalaliDate,
  toFaDigits,
} from '@/src/utils/jalali';
import { safeReadStorage, safeWriteStorage } from '@/src/utils/cryptoAndStorage';

interface GuidesAndSosViewProps {
  mode: 'guides' | 'sos';
  activeGroupNumber?: string;
  sosContacts: SosContacts;
  tickets: SupportTicket[];
  onSaveSosContacts: (s: SosContacts) => void;
  onSubmitTicket: (ticket: Omit<SupportTicket, 'id' | 'status' | 'createdAt' | 'updatedAt'>) => void;
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

export function GuidesAndSosView({
  mode,
  activeGroupNumber,
  sosContacts,
  tickets,
  onSaveSosContacts,
  onSubmitTicket,
  onToast,
}: GuidesAndSosViewProps) {
  // Luggage checklist
  const [checkedLuggage, setCheckedLuggage] = useState<string[]>(() =>
    safeReadStorage<string[]>('sadra_luggage_v1', [])
  );

  // Passport 6-month checker
  const [tripDate, setTripDate] = useState(() => getTodayJalali().formatted);
  const [passExpire, setPassExpire] = useState('');
  const [passResult, setPassResult] = useState<{ ok: boolean; text: string } | null>(null);

  // Departure tax calculator
  const [taxTripType, setTaxTripType] = useState('ziyarat_air');
  const [taxCount, setTaxCount] = useState<1 | 2 | 3>(1);

  // SOS contacts draft
  const [sosDraft, setSosDraft] = useState<SosContacts>(sosContacts);

  // Ticket form
  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [ticketGroup, setTicketGroup] = useState(activeGroupNumber || '');
  const [ticketCat, setTicketCat] = useState<SupportTicket['category']>('اسکان و هتل');
  const [ticketMsg, setTicketMsg] = useState('');

  const toggleLuggage = (id: string) => {
    const next = checkedLuggage.includes(id)
      ? checkedLuggage.filter((x) => x !== id)
      : [...checkedLuggage, id];
    setCheckedLuggage(next);
    safeWriteStorage('sadra_luggage_v1', next);
  };

  const checkPassport = () => {
    const t = normalizeJalaliDate(tripDate);
    const e = normalizeJalaliDate(passExpire);
    if (!t || !e) {
      setPassResult({
        ok: false,
        text: 'هر دو تاریخ را با فرمت صحیح شمسی مثل ۱۴۰۴/۰۸/۲۵ وارد کنید.',
      });
      return;
    }
    const days = jalaliDaysBetween(t, e);
    if (days === null) return;
    if (days >= 183) {
      setPassResult({
        ok: true,
        text: `گذرنامه معتبر است (${toFaDigits(days)} روز اعتبار پس از تاریخ حرکت؛ حداقل ۶ ماه تکمیل است).`,
      });
    } else if (days > 0) {
      setPassResult({
        ok: false,
        text: `هشدار: تنها ${toFaDigits(days)} روز اعتبار باقی است (کمتر از ۶ ماه / ۱۸۳ روز). پیش از سفر گذرنامه را تمدید کنید.`,
      });
    } else {
      setPassResult({ ok: false, text: 'گذرنامه در تاریخ سفر منقضی شده است.' });
    }
  };

  const taxEntry = TAX_TARIFFS.find((t) => t.key === taxTripType) || TAX_TARIFFS[0];
  const taxToman =
    taxCount === 1 ? taxEntry.first : taxCount === 2 ? taxEntry.second : taxEntry.third;

  const shareGpsLocation = () => {
    if (!navigator.geolocation) {
      onToast('موقعیت‌یاب در این دستگاه پشتیبانی نمی‌شود.', 'warn');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const link = `https://maps.google.com/?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`;
        const text = `موقعیت مکانی زائر کاروان صدرا:\n${link}`;
        try {
          if (navigator.share) {
            await navigator.share({ title: 'موقعیت مکانی اضطراری', text, url: link });
          } else {
            await navigator.clipboard.writeText(text);
            onToast('لینک موقعیت مکانی کپی شد.', 'ok');
          }
        } catch {
          onToast('اشتراک‌گذاری متوقف شد.');
        }
      },
      () => onToast('دسترسی به موقعیت مکانی فعال نیست.', 'warn'),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSendTicket = () => {
    if (!senderName.trim() || !ticketMsg.trim()) {
      onToast('نام و متن پیام پشتیبانی را وارد کنید.', 'warn');
      return;
    }
    onSubmitTicket({
      groupNumber: ticketGroup.trim() || activeGroupNumber || undefined,
      senderName: senderName.trim(),
      phone: senderPhone.trim(),
      category: ticketCat,
      message: ticketMsg.trim(),
    });
    setTicketMsg('');
  };

  if (mode === 'sos') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-6 rounded-2xl border border-rose-200 dark:border-rose-900/70 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300">
            <ShieldAlert className="w-5 h-5" />
            <h2 className="text-base font-black">تماس اضطراری و پشتیبانی ۲۴ ساعته</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href="tel:02174405"
              className="flex items-center justify-between p-3.5 rounded-xl bg-emerald-700 text-white font-extrabold text-xs"
            >
              <span>پشتیبانی صدرا گشت</span>
              <span dir="ltr" className="font-mono-num">021-74405</span>
            </a>
            <a
              href="https://ble.ir/sadra724bot"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-3.5 rounded-xl bg-indigo-700 text-white font-extrabold text-xs"
            >
              <span>پیام‌رسان بله صدرا</span>
              <ExternalLink className="w-4 h-4" />
            </a>
            <a
              href={`tel:${sosContacts.leaderPhone || '02174405'}`}
              className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
            >
              <span>{sosContacts.leaderName}</span>
              <Phone className="w-4 h-4 text-teal-600" />
            </a>
            <button
              type="button"
              onClick={shareGpsLocation}
              className="flex items-center justify-between p-3.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
            >
              <span>ارسال موقعیت مکانی من</span>
              <LocateFixed className="w-4 h-4" />
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5 space-y-2.5">
            <div className="text-xs font-black">شماره‌های امدادی و کنسولی عراق</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['اورژانس عراق', '122'],
                ['پلیس عراق', '104'],
                ['ستاد عتبات (عراق)', '07801300561'],
                ['کنسولگری نجف', '07826593060'],
                ['کنسولگری کربلا', '07750284040'],
                ['سفارت بغداد', '07809132102'],
              ].map(([name, num]) => (
                <a
                  key={name}
                  href={`tel:${num}`}
                  className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-bold"
                >
                  <span className="truncate">{name}</span>
                  <span dir="ltr" className="font-mono-num text-teal-700 dark:text-teal-300">
                    {num}
                  </span>
                </a>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-black">تنظیم شماره مدیر یا همراه کاروان</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={sosDraft.leaderName}
                onChange={(e) => setSosDraft({ ...sosDraft, leaderName: e.target.value })}
                placeholder="نام مدیر کاروان"
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                dir="ltr"
                value={sosDraft.leaderPhone}
                onChange={(e) => setSosDraft({ ...sosDraft, leaderPhone: e.target.value })}
                placeholder="تلفن مدیر"
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onSaveSosContacts(sosDraft);
                onToast('شماره‌های اضطراری ذخیره شد.', 'ok');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-extrabold"
            >
              <Save className="w-3.5 h-3.5" />
              ذخیره شماره‌ها
            </button>
          </div>
        </section>

        {/* Direct Support Ticket & Replies */}
        <section className="lg:col-span-6 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5">
            <div>
              <h3 className="text-base font-black">ارسال پیام به پشتیبانی کاروان</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                پیام شما مستقیم در میز پشتیبانی مدیران ثبت و پاسخ داده می‌شود.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="نام و نام خانوادگی *"
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                dir="ltr"
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="شماره تماس"
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
              />
              <input
                dir="ltr"
                value={ticketGroup}
                onChange={(e) => setTicketGroup(e.target.value)}
                placeholder="شماره گروه (مثلاً 401)"
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
              />
            </div>

            <select
              value={ticketCat}
              onChange={(e) => setTicketCat(e.target.value as SupportTicket['category'])}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
            >
              <option value="اسکان و هتل">اسکان و هتل</option>
              <option value="پرواز و بار">پرواز و بار</option>
              <option value="بیمه و پرونده">بیمه و پرونده</option>
              <option value="اورژانس و گمشدگان">اورژانس و گمشدگان</option>
              <option value="سایر">سایر</option>
            </select>

            <textarea
              rows={3}
              value={ticketMsg}
              onChange={(e) => setTicketMsg(e.target.value)}
              placeholder="موضوع یا درخواست خود را بنویسید..."
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />

            <button
              type="button"
              onClick={handleSendTicket}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black"
            >
              <Send className="w-4 h-4" />
              ارسال پیام پشتیبانی
            </button>
          </div>

          {tickets.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
              <h4 className="text-sm font-black">پیگیری پیام‌های ارسالی ({toFaDigits(tickets.length)})</h4>
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {tickets.map((t) => {
                  const statusLabel =
                    t.status === 'answered'
                      ? 'پاسخ داده‌شده'
                      : t.status === 'closed'
                        ? 'بسته‌شده'
                        : 'ثبت‌شده';
                  const statusColor =
                    t.status === 'answered'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : t.status === 'closed'
                        ? 'text-slate-500'
                        : 'text-amber-700 dark:text-amber-300';
                  return (
                    <div
                      key={t.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="font-black">
                          {t.category} · {t.senderName}
                        </strong>
                        <span className={`font-extrabold ${statusColor}`}>{statusLabel}</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">{t.message}</p>
                      {t.reply && (
                        <div className="mt-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-2.5 text-emerald-900 dark:text-emerald-200">
                          <span className="font-black">پاسخ کاروان: </span>
                          {t.reply}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Official Portals */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {[
          {
            title: 'پرداخت و استعلام عوارض خروج',
            sub: 'سداد و پیام‌رسان بله',
            links: [
              { label: 'سداد (پرداخت)', href: 'https://sadadpsp.ir/tollpayment' },
              { label: 'استعلام عوارض', href: 'https://sadadpsp.ir/Tollpayment/Inquiry' },
              { label: 'بازوی بله', href: 'https://ble.ir/toll_payment' },
            ],
          },
          {
            title: 'ارز مسافرتی و سامانه سخا',
            sub: 'نرخ رسمی بانک مرکزی و گذرنامه فراجا',
            links: [
              { label: 'ارز مسافرتی (ICE)', href: 'https://ice.ir/services/mosaferi' },
              { label: 'سامانه سخا فراجا', href: 'https://sakha.epolice.ir' },
              { label: 'درگاه گذرنامه', href: 'https://egozar.epolice.ir' },
            ],
          },
          {
            title: 'مالیات و ممنوع‌الخروجی',
            sub: 'استعلام پیش از سفر در درگاه‌های رسمی',
            links: [
              { label: 'درگاه ملی مالیات', href: 'https://my.tax.gov.ir' },
              { label: 'ممنوع‌الخروجی بله', href: 'https://ble.ir/BaleInquiryBot' },
              { label: 'پلیس من', href: 'https://epolice.ir' },
            ],
          },
        ].map((card) => (
          <div
            key={card.title}
            id={card.title.includes('ارز مسافرتی') ? 'sadra-travel-currency' : undefined}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
          >
            <div>
              <h3 className="text-sm font-black">{card.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{card.sub}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {card.links.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-teal-600 text-xs font-extrabold"
                >
                  <span>{l.label}</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              ))}
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Passport 6-Month Checker + Departure Tax */}
        <section id="sadra-exit-tax" className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-black">بررسی اعتبار ۶ ماهه گذرنامه (جلالی)</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500">تاریخ حرکت</label>
                <input
                  dir="ltr"
                  value={tripDate}
                  onChange={(e) => setTripDate(e.target.value)}
                  placeholder="1404/02/15"
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500">انقضای گذرنامه</label>
                <input
                  dir="ltr"
                  value={passExpire}
                  onChange={(e) => setPassExpire(e.target.value)}
                  placeholder="1404/09/10"
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={checkPassport}
              className="w-full py-2.5 rounded-xl bg-teal-700 text-white text-xs font-black"
            >
              محاسبه اعتبار گذرنامه
            </button>
            {passResult && (
              <div
                className={`p-3 rounded-xl border text-xs font-bold ${
                  passResult.ok
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                    : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
                }`}
              >
                {passResult.text}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-sm font-black">محاسبه عوارض خروج از کشور</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={taxTripType}
                onChange={(e) => setTaxTripType(e.target.value)}
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                {TAX_TARIFFS.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
              <select
                value={taxCount}
                onChange={(e) => setTaxCount(Number(e.target.value) as 1 | 2 | 3)}
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                <option value={1}>سفر اول در سال</option>
                <option value={2}>سفر دوم در سال</option>
                <option value={3}>سفر سوم به بعد</option>
              </select>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-500">مبلغ عوارض تخمینی:</span>
              <strong className="text-base font-black text-teal-700 dark:text-teal-300 tabular-nums">
                {taxToman === 0
                  ? 'معاف (۰ تومان)'
                  : `${toFaDigits(taxToman.toLocaleString('en-US'))} تومان`}
              </strong>
            </div>
          </div>
        </section>

        {/* Roaming, SIM USSDs & Luggage Checklist */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-black">کدهای دستوری سیم‌کارت و رومینگ عراق</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {[
                ['همراه اول (بسته عتبات)', '*10*40#'],
                ['ایرانسل (رومینگ)', '*1111#'],
                ['زین عراق (مانده حساب)', '*211#'],
                ['آسیاسل عراق (مانده حساب)', '*133#'],
              ].map(([label, code]) => (
                <div
                  key={label}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                >
                  <span className="font-bold">{label}</span>
                  <span dir="ltr" className="font-mono-num font-black text-teal-700 dark:text-teal-300">
                    {code}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <h3 className="text-sm font-black">چک‌لیست وسایل و هشدار داروهای ممنوعه</h3>
            <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-800 dark:text-rose-200 leading-6">
              همراه داشتن داروهای کدئین‌دار (مانند استامینوفن کدئین)، ترامادول، متادون و داروهای آرام‌بخش قوی در مرز عراق ممنوع و دارای مجازات سنگین است.
            </div>
            <div className="space-y-1.5">
              {DEFAULT_LUGGAGE.map((item) => {
                const on = checkedLuggage.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleLuggage(item.id)}
                    className={`w-full flex items-start gap-2.5 p-2.5 rounded-xl border text-right text-xs font-bold transition ${
                      on
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-md grid place-items-center shrink-0 mt-0.5 ${
                        on ? 'bg-emerald-600 text-white' : 'border border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {on && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <span className={on ? 'line-through opacity-75' : ''}>{item.text}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
