import { useEffect, useState } from 'react';
import {
  Plane,
  Plus,
  Trash2,
  Copy,
  RefreshCw,
  ExternalLink,
  Search,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { CITY_FA, FLIGHT_STATIONS } from '@/src/data/pilgrimageData';
import { FlightGroup, FlightPassenger } from '@/src/types/app';
import {
  getTodayJalali,
  JALALI_MONTHS,
  jalaaliMonthLength,
  toEnDigits,
  toFaDigits,
} from '@/src/utils/jalali';

interface FlightsViewProps {
  flightGroup: FlightGroup | null;
  onSaveFlightGroup: (fg: FlightGroup | null) => void;
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

interface BoardRow {
  flightNo: string;
  time: string;
  date: string;
  otherCode: string;
  otherName: string;
  airline: string;
  status: string;
}

const BOARD_AIRPORTS = [
  { code: 'NJF', label: 'نجف اشرف (NJF)', tz: 'Asia/Baghdad', url: 'https://www.najafairport.com/' },
  { code: 'IKA', label: 'امام خمینی (IKA)', tz: 'Asia/Tehran', url: 'https://fids.ikac.ir/' },
  { code: 'MHD', label: 'مشهد (MHD)', tz: 'Asia/Tehran', url: 'https://mashhad.airport.ir/' },
  { code: 'BGW', label: 'بغداد (BGW)', tz: 'Asia/Baghdad', url: 'https://baghdad-airport.com/' },
  { code: 'BSR', label: 'بصره (BSR)', tz: 'Asia/Baghdad', url: 'https://www.flightradar24.com/data/airports/bsr' },
];

export function FlightsView({
  flightGroup,
  onSaveFlightGroup,
  onToast,
}: FlightsViewProps) {
  const today = getTodayJalali();
  const [fromCountry, setFromCountry] = useState<'IR' | 'IQ'>('IR');
  const [toCountry, setToCountry] = useState<'IR' | 'IQ'>('IQ');
  const [originCode, setOriginCode] = useState(flightGroup?.originCode || 'IKA');
  const [destCode, setDestCode] = useState(flightGroup?.destCode || 'NJF');
  const [airline, setAirline] = useState(flightGroup?.airline || '');
  const [flightNo, setFlightNo] = useState(flightGroup?.flightNo || '');
  const [jYear, setJYear] = useState(flightGroup?.jYear || today.jy);
  const [jMonth, setJMonth] = useState(flightGroup?.jMonth || today.jm);
  const [jDay, setJDay] = useState(flightGroup?.jDay || today.jd);
  const [depTime, setDepTime] = useState(flightGroup?.depTime || '08:30');
  const [arrTime, setArrTime] = useState(flightGroup?.arrTime || '10:15');
  const [terminal, setTerminal] = useState(flightGroup?.terminal || 'سلام');
  const [passengers, setPassengers] = useState<FlightPassenger[]>(
    flightGroup?.passengers || []
  );
  const [paxInput, setPaxInput] = useState('');

  // Board State
  const [boardApt, setBoardApt] = useState('NJF');
  const [boardDir, setBoardDir] = useState<'dep' | 'arr'>('dep');
  const [boardSearch, setBoardSearch] = useState('');
  const [liveFlightQuery, setLiveFlightQuery] = useState('');
  const [boardRows, setBoardRows] = useState<BoardRow[]>([]);
  const [boardLoading, setBoardLoading] = useState(false);
  const [boardNotice, setBoardNotice] = useState('');

  useEffect(() => {
    if (!flightGroup) {
      setAirline('');
      setFlightNo('');
      setPassengers([]);
      return;
    }
    setOriginCode(flightGroup.originCode);
    setDestCode(flightGroup.destCode);
    setAirline(flightGroup.airline);
    setFlightNo(flightGroup.flightNo);
    setJYear(flightGroup.jYear);
    setJMonth(flightGroup.jMonth);
    setJDay(flightGroup.jDay);
    setDepTime(flightGroup.depTime);
    setArrTime(flightGroup.arrTime);
    setTerminal(flightGroup.terminal || '');
    setPassengers(flightGroup.passengers || []);
  }, [flightGroup]);

  const maxDays = jalaaliMonthLength(jYear, jMonth);

  const handleAddPassengers = () => {
    const lines = paxInput
      .split(/\r?\n|،|,/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return;
    const added: FlightPassenger[] = lines.map((line) => {
      const parts = line.split(/[\t\-]+/).map((p) => p.trim());
      return {
        name: parts[0] || line,
        nationalCode: toEnDigits(parts[1] || ''),
      };
    });
    setPassengers((prev) => [...prev, ...added]);
    setPaxInput('');
  };

  const handleSave = () => {
    const cleanNo = toEnDigits(flightNo).trim().toUpperCase();
    if (!cleanNo) {
      onToast('شماره پرواز را وارد کنید.', 'warn');
      return;
    }
    const oItem = [...FLIGHT_STATIONS.IR, ...FLIGHT_STATIONS.IQ].find(
      (s) => s[0] === originCode
    );
    const dItem = [...FLIGHT_STATIONS.IR, ...FLIGHT_STATIONS.IQ].find(
      (s) => s[0] === destCode
    );

    const next: FlightGroup = {
      airline: airline.trim() || 'ایرلاین عتبات',
      flightNo: cleanNo,
      originCode,
      originName: oItem?.[1] || originCode,
      destCode,
      destName: dItem?.[1] || destCode,
      jYear,
      jMonth,
      jDay: Math.min(jDay, maxDays),
      depTime,
      arrTime,
      terminal,
      passengers,
      updatedAt: new Date().toISOString(),
    };
    onSaveFlightGroup(next);
    onToast('کارت پرواز گروهی ذخیره شد.', 'ok');
  };

  const handleCopySummary = async () => {
    if (!flightGroup) return;
    const dateStr = `${toFaDigits(flightGroup.jYear)}/${toFaDigits(
      String(flightGroup.jMonth).padStart(2, '0')
    )}/${toFaDigits(String(flightGroup.jDay).padStart(2, '0'))}`;
    const paxList = flightGroup.passengers.length
      ? `\nمسافران (${toFaDigits(flightGroup.passengers.length)} نفر): ${flightGroup.passengers
          .map((p) => p.name)
          .join('، ')}`
      : '';
    const text = `پرواز ${flightGroup.flightNo} (${flightGroup.airline})\nمسیر: ${flightGroup.originName} به ${flightGroup.destName}\nتاریخ: ${dateStr} | ساعت حرکت: ${toFaDigits(flightGroup.depTime)}${paxList}`;
    try {
      await navigator.clipboard.writeText(text);
      onToast('خلاصه پرواز کپی شد.', 'ok');
    } catch {
      onToast('امکان کپی خودکار نبود.', 'warn');
    }
  };

  const fetchBoard = async (apt = boardApt, dir = boardDir) => {
    setBoardLoading(true);
    setBoardNotice('');
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7500);
      const res = await fetch(
        `https://r.jina.ai/https://www.flightradar24.com/data/airports/${apt.toLowerCase()}/${
          dir === 'dep' ? 'departures' : 'arrivals'
        }`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP');
      const text = await res.text();

      const parsed: BoardRow[] = [];
      const seen = new Set<string>();
      const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) && parsed.length < 30) {
        try {
          const data = JSON.parse(m[1].replace(/&quot;/g, '"'));
          const graph = Array.isArray(data['@graph']) ? data['@graph'] : [data];
          for (const g of graph) {
            if (!g || g['@type'] !== 'Flight') continue;
            const other = dir === 'dep' ? g.arrivalAirport : g.departureAirport;
            const iso = dir === 'dep' ? g.departureTime : g.arrivalTime;
            if (!other?.iataCode || !iso) continue;
            const fn = String(g.flightNumber || '').toUpperCase();
            if (!fn || seen.has(fn + iso)) continue;
            seen.add(fn + iso);
            const tz = BOARD_AIRPORTS.find((b) => b.code === apt)?.tz || 'Asia/Baghdad';
            const time = new Intl.DateTimeFormat('en-GB', {
              timeZone: tz,
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            }).format(new Date(iso));
            parsed.push({
              flightNo: fn,
              time,
              date: new Intl.DateTimeFormat('fa-IR', {
                timeZone: tz,
                day: 'numeric',
                month: 'short',
              }).format(new Date(iso)),
              otherCode: other.iataCode,
              otherName: CITY_FA[other.iataCode] || other.name || other.iataCode,
              airline: g.provider?.name || 'ایرلاین',
              status: 'برنامه‌ریزی‌شده',
            });
          }
        } catch {
          // ignore invalid ld+json blocks
        }
      }
      setBoardRows(parsed);
      if (!parsed.length) {
        setBoardNotice(
          'اطلاعات لحظه‌ای فرودگاه در دسترس مستقیم نبود؛ از لینک رسمی فرودگاه یا فلایت‌رادار زیر استفاده کنید.'
        );
      }
    } catch {
      setBoardRows([]);
      setBoardNotice(
        'به‌دلیل محدودیت شبکه یا CORS، فهرست آنلاین فرودگاه بارگذاری نشد. از لینک‌های مستقیم رسمی زیر استفاده کنید.'
      );
    } finally {
      setBoardLoading(false);
    }
  };

  const activeAirportMeta =
    BOARD_AIRPORTS.find((a) => a.code === boardApt) || BOARD_AIRPORTS[0];

  const q = boardSearch.trim().toLowerCase();
  const visibleRows = boardRows.filter(
    (r) =>
      !q ||
      r.flightNo.toLowerCase().includes(q) ||
      r.otherName.toLowerCase().includes(q) ||
      r.otherCode.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-5">
      {/* Saved Flight Group Banner */}
      {flightGroup && (
        <section className="rounded-2xl border border-teal-200 dark:border-teal-900 bg-teal-50/70 dark:bg-teal-950/30 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-teal-700 text-white grid place-items-center shrink-0">
                <Plane className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-black font-mono-num">{flightGroup.flightNo}</span>
                  <span className="text-xs font-bold text-teal-800 dark:text-teal-200">
                    · {flightGroup.airline}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {flightGroup.originName} ← {flightGroup.destName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
              >
                <Copy className="w-3.5 h-3.5" />
                کپی خلاصه
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveFlightGroup(null);
                  setPassengers([]);
                  onToast('کارت پرواز حذف شد.');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-bold"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700 dark:text-slate-300 tabular-nums">
            <span>
              تاریخ: {toFaDigits(flightGroup.jYear)}/
              {toFaDigits(String(flightGroup.jMonth).padStart(2, '0'))}/
              {toFaDigits(String(flightGroup.jDay).padStart(2, '0'))}
            </span>
            <span>·</span>
            <span>پرواز: {toFaDigits(flightGroup.depTime)}</span>
            <span>·</span>
            <span>نشستن: {toFaDigits(flightGroup.arrTime)}</span>
            {flightGroup.terminal && (
              <>
                <span>·</span>
                <span>ترمینال: {flightGroup.terminal}</span>
              </>
            )}
            <span>·</span>
            <span>مسافران: {toFaDigits(flightGroup.passengers.length)} نفر</span>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Flight Group Registration Form */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-teal-600" />
            <h2 className="text-sm sm:text-base font-black">ثبت پرواز و مسافران کاروان</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500">شماره پرواز *</label>
              <input
                dir="ltr"
                value={flightNo}
                onChange={(e) => setFlightNo(e.target.value)}
                placeholder="مثال: IR654 یا IA142"
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num uppercase"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500">شرکت هواپیمایی</label>
              <input
                value={airline}
                onChange={(e) => setAirline(e.target.value)}
                placeholder="ماهان، ایران‌ایر، العراقیه..."
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-slate-500">مبدأ</label>
                <button
                  type="button"
                  onClick={() => {
                    const next = fromCountry === 'IR' ? 'IQ' : 'IR';
                    setFromCountry(next);
                    setOriginCode(FLIGHT_STATIONS[next][0][0]);
                  }}
                  className="text-[11px] font-bold text-teal-700 dark:text-teal-300"
                >
                  {fromCountry === 'IR' ? 'ایران (تغییر به عراق)' : 'عراق (تغییر به ایران)'}
                </button>
              </div>
              <select
                value={originCode}
                onChange={(e) => setOriginCode(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                {FLIGHT_STATIONS[fromCountry].map(([code, name]) => (
                  <option key={code} value={code}>
                    {name} ({code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-slate-500">مقصد</label>
                <button
                  type="button"
                  onClick={() => {
                    const next = toCountry === 'IQ' ? 'IR' : 'IQ';
                    setToCountry(next);
                    setDestCode(FLIGHT_STATIONS[next][0][0]);
                  }}
                  className="text-[11px] font-bold text-teal-700 dark:text-teal-300"
                >
                  {toCountry === 'IQ' ? 'عراق (تغییر به ایران)' : 'ایران (تغییر به عراق)'}
                </button>
              </div>
              <select
                value={destCode}
                onChange={(e) => setDestCode(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                {FLIGHT_STATIONS[toCountry].map(([code, name]) => (
                  <option key={code} value={code}>
                    {name} ({code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">سال</label>
              <select
                value={jYear}
                onChange={(e) => setJYear(Number(e.target.value))}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                {[today.jy, today.jy + 1, today.jy + 2].map((y) => (
                  <option key={y} value={y}>
                    {toFaDigits(y)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">ماه</label>
              <select
                value={jMonth}
                onChange={(e) => setJMonth(Number(e.target.value))}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                {JALALI_MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">روز</label>
              <select
                value={Math.min(jDay, maxDays)}
                onChange={(e) => setJDay(Number(e.target.value))}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                {Array.from({ length: maxDays }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {toFaDigits(d)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">ساعت حرکت</label>
              <input
                type="time"
                value={depTime}
                onChange={(e) => setDepTime(e.target.value)}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">ساعت نشستن</label>
              <input
                type="time"
                value={arrTime}
                onChange={(e) => setArrTime(e.target.value)}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">ترمینال</label>
              <input
                value={terminal}
                onChange={(e) => setTerminal(e.target.value)}
                placeholder="سلام / ۱"
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
          </div>

          {/* Passengers Group Add */}
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <label className="text-xs font-extrabold block">افزودن مسافران همسفر (هر خط یک نام)</label>
            <div className="flex gap-2">
              <textarea
                rows={2}
                value={paxInput}
                onChange={(e) => setPaxInput(e.target.value)}
                placeholder="مثال: علی رضایی، فاطمه محمدی..."
                className="flex-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <button
                type="button"
                onClick={handleAddPassengers}
                className="px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold hover:border-teal-600"
              >
                <Plus className="w-4 h-4 mx-auto" />
                افزودن
              </button>
            </div>
            {passengers.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {passengers.map((p, idx) => (
                  <span
                    key={`${p.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                  >
                    <span>{p.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPassengers((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-rose-600 hover:text-rose-800"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black transition"
          >
            <CheckCircle2 className="w-4 h-4" />
            ذخیره کارت پرواز گروهی
          </button>
        </section>

        {/* Airport Board + Live Portals */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-black">تابلوی پروازهای فرودگاهی</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                بررسی پروازهای نجف، امام خمینی، مشهد، بغداد و بصره
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchBoard(boardApt, boardDir)}
              disabled={boardLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-extrabold disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${boardLoading ? 'animate-spin' : ''}`} />
              {boardLoading ? 'در حال دریافت...' : 'به‌روزرسانی تابلو'}
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {BOARD_AIRPORTS.map((apt) => (
              <button
                key={apt.code}
                type="button"
                onClick={() => setBoardApt(apt.code)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border transition ${
                  boardApt === apt.code
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                }`}
              >
                {apt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => setBoardDir('dep')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold ${
                  boardDir === 'dep' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                خروجی
              </button>
              <button
                type="button"
                onClick={() => setBoardDir('arr')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold ${
                  boardDir === 'arr' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                ورودی
              </button>
            </div>
            <div className="relative flex-1">
              <input
                type="search"
                value={boardSearch}
                onChange={(e) => setBoardSearch(e.target.value)}
                placeholder="جستجوی شماره پرواز یا شهر..."
                className="w-full p-2 pe-8 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {boardNotice && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 p-3 text-xs text-amber-900 dark:text-amber-200">
              {boardNotice}
            </div>
          )}

          {visibleRows.length > 0 ? (
            <div className="max-h-72 overflow-y-auto space-y-2">
              {visibleRows.map((row) => {
                const isMine =
                  flightGroup?.flightNo &&
                  row.flightNo.includes(flightGroup.flightNo);
                return (
                  <div
                    key={`${row.flightNo}-${row.time}`}
                    className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border ${
                      isMine
                        ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center">
                        <div className="text-xs font-black font-mono-num">
                          {toFaDigits(row.time)}
                        </div>
                        <div className="text-[10px] text-slate-400">{row.date}</div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black truncate">
                          {row.flightNo} · {row.otherName} ({row.otherCode})
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{row.airline}</div>
                      </div>
                    </div>
                    {isMine && (
                      <span className="text-[11px] font-black text-teal-700 dark:text-teal-300 shrink-0">
                        پرواز من
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-5 text-center space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                برای مشاهده فوری پروازهای {activeAirportMeta.label} دکمه «به‌روزرسانی تابلو» را بزنید یا مستقیم به سامانه فرودگاه بروید:
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <a
                  href={activeAirportMeta.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-extrabold"
                >
                  تابلوی رسمی {activeAirportMeta.code}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href={`https://www.flightradar24.com/data/airports/${boardApt.toLowerCase()}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
                >
                  فلایت‌رادار فرودگاه
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}

          {/* Direct Flight Number Live Tracker */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2">
            <div className="text-xs font-black">استعلام لحظه‌ای شماره پرواز روی نقشه</div>
            <div className="flex gap-2">
              <input
                dir="ltr"
                value={liveFlightQuery}
                onChange={(e) => setLiveFlightQuery(e.target.value.toUpperCase())}
                placeholder="مثال: IR654 یا IA142"
                className="flex-1 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono-num uppercase text-center"
              />
              <a
                href={`https://www.flightradar24.com/data/flights/${toEnDigits(
                  liveFlightQuery || flightGroup?.flightNo || 'ir654'
                )
                  .trim()
                  .toLowerCase()}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold shrink-0"
              >
                پیگیری پرواز
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
