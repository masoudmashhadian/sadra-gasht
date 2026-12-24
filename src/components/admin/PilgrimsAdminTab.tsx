import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, Trash2, CheckCircle2, Sparkles, ShieldCheck } from 'lucide-react';
import { GroupUploadSummary, PilgrimRecord } from '@/src/types/app';
import {
  getTodayJalali,
  isValidNationalId,
  normalizeJalaliDate,
  normalizeNationalId,
  normalizeText,
  toEnDigits,
  toFaDigits,
} from '@/src/utils/jalali';

interface PilgrimsAdminTabProps {
  groupSummaries: GroupUploadSummary[];
  pilgrims: PilgrimRecord[];
  lockedGroupNumber?: string;
  onImportPilgrims: (payload: {
    groupNumber: string;
    mode: 'replace' | 'merge';
    records: PilgrimRecord[];
  }) => Promise<void>;
  onDeleteGroup: (groupNumber: string) => Promise<void>;
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

export function PilgrimsAdminTab({
  groupSummaries,
  pilgrims,
  lockedGroupNumber,
  onImportPilgrims,
  onDeleteGroup,
  onToast,
}: PilgrimsAdminTabProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState('');
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [headerRowIdx, setHeaderRowIdx] = useState(0);

  // Mapping columns
  const [colNationalId, setColNationalId] = useState(-1);
  const [colFullName, setColFullName] = useState(-1);
  const [colMobile, setColMobile] = useState(-1);
  const [colGroup, setColGroup] = useState(-1);
  const [colCaravan, setColCaravan] = useState(-1);
  const [colRoom, setColRoom] = useState(-1);
  const [colFlight, setColFlight] = useState(-1);

  const [groupNumber, setGroupNumber] = useState(lockedGroupNumber || '');
  const [departureDate, setDepartureDate] = useState(() => getTodayJalali().formatted);
  const [tripType, setTripType] = useState('هوایی');
  const [routeSummary, setRouteSummary] = useState('نجف ۳ شب · کربلا ۴ شب');
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('merge');

  const autoDetectColumns = (headers: string[]) => {
    const find = (keywords: string[]) =>
      headers.findIndex((h) => {
        const nh = normalizeText(h);
        return keywords.some((k) => nh.includes(normalizeText(k)));
      });
    setColNationalId(find(['کد ملی', 'کدملی', 'شناسه', 'national', 'meli']));
    setColFullName(find(['نام و نام خانوادگی', 'نام خانوادگی', 'نام زائر', 'نام', 'name']));
    setColMobile(find(['موبایل', 'تلفن', 'همراه', 'mobile', 'phone']));
    setColGroup(find(['شماره گروه', 'کد گروه', 'گروه', 'group']));
    setColCaravan(find(['کاروان', 'کد کاروان', 'عنوان کاروان', 'caravan']));
    setColRoom(find(['اتاق', 'room']));
    setColFlight(find(['پرواز', 'flight']));
  };

  const loadSheet = (wb: XLSX.WorkBook, sheetName: string) => {
    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils
      .sheet_to_json<unknown[]>(ws, { header: 1 })
      .map((r) => r.map((c) => String(c ?? '').trim()))
      .filter((r) => r.some(Boolean));
    setActiveSheet(sheetName);
    setRawRows(rows);
    setHeaderRowIdx(0);
    if (rows[0]) autoDetectColumns(rows[0]);
  };

  const handleFileChange = async (file: File) => {
    const targetGroup = toEnDigits(lockedGroupNumber || groupNumber).trim();
    try {
      if (file.name.toLowerCase().endsWith('.json')) {
        if (!targetGroup) {
          onToast('ابتدا شماره گروه را وارد کنید.', 'warn');
          return;
        }
        const text = await file.text();
        const data = JSON.parse(text);
        if (Array.isArray(data)) {
          const normalized = data.map((item) => ({
            ...item,
            groupNumber: toEnDigits(lockedGroupNumber || item.groupNumber || targetGroup).trim(),
          }));
          await onImportPilgrims({
            groupNumber: targetGroup,
            mode: importMode,
            records: normalized,
          });
          onToast(`${toFaDigits(normalized.length)} زائر در گروه ${toFaDigits(targetGroup)} ثبت شد.`, 'ok');
        }
        return;
      }
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      setWorkbook(wb);
      setSheetNames(wb.SheetNames);
      if (wb.SheetNames[0]) {
        loadSheet(wb, wb.SheetNames[0]);
      }
      onToast('فایل خوانده شد؛ شماره گروه و ستون‌ها را تأیید کنید.', 'info');
    } catch {
      onToast('خواندن فایل با خطا مواجه شد.', 'warn');
    }
  };

  const headers = rawRows[headerRowIdx] || [];
  const dataRows = rawRows.slice(headerRowIdx + 1);

  const handleImportConfirm = async () => {
    const fallbackGroup = toEnDigits(lockedGroupNumber || groupNumber).trim();
    if (!fallbackGroup && colGroup < 0) {
      onToast('لطفاً شماره گروه را وارد کنید یا ستون شماره گروه را در فایل مشخص کنید.', 'warn');
      return;
    }
    if (colNationalId < 0 || colFullName < 0) {
      onToast('حداقل ستون «کد ملی» و «نام» را مشخص کنید.', 'warn');
      return;
    }
    const cleanDate = normalizeJalaliDate(departureDate) || getTodayJalali().formatted;
    const records: PilgrimRecord[] = [];
    let invalidCount = 0;
    let skippedCount = 0;

    dataRows.forEach((row, idx) => {
      const code = normalizeNationalId(row[colNationalId]);
      const name = (row[colFullName] || '').trim();
      const rowGroup = lockedGroupNumber
        ? toEnDigits(lockedGroupNumber).trim()
        : colGroup >= 0 && row[colGroup]
          ? toEnDigits(row[colGroup]).trim()
          : fallbackGroup;
      if (!name || !code || !rowGroup) { skippedCount++; return; }
      if (!isValidNationalId(code)) invalidCount++;
      records.push({
        id: `${rowGroup}__${code}__${idx}`,
        groupNumber: rowGroup,
        nationalCode: code,
        fullName: name,
        mobile: colMobile >= 0 ? row[colMobile] : '',
        caravanCode: rowGroup,
        caravanTitle: colCaravan >= 0 && row[colCaravan] ? row[colCaravan] : `کاروان گروه ${rowGroup}`,
        roomNumber: colRoom >= 0 ? row[colRoom] : '',
        flightInfo: colFlight >= 0 ? row[colFlight] : '',
        departureDate: cleanDate,
        tripType,
        routeSummary,
      });
    });

    if (!records.length) {
      onToast('رکورد معتبری برای ثبت یافت نشد.', 'warn');
      return;
    }

    await onImportPilgrims({
      groupNumber: fallbackGroup || records[0].groupNumber,
      mode: importMode,
      records,
    });
    setRawRows([]);
    setWorkbook(null);
    onToast(
      `${toFaDigits(records.length)} زائر در گروه ${toFaDigits(fallbackGroup || records[0].groupNumber)} ذخیره شد${
        invalidCount ? ` (${toFaDigits(invalidCount)} کد ملی نیازمند بررسی)` : ''
      }${skippedCount ? ` — ${toFaDigits(skippedCount)} ردیف نامعلومات رد شد.` : ''}.`,
      'ok'
    );
  };

  const handleLoadSample = async () => {
    const targetGroup = toEnDigits(lockedGroupNumber || groupNumber || '1404101').trim();
    const todayStr = getTodayJalali().formatted;
    const samples: PilgrimRecord[] = [
      {
        id: `${targetGroup}__0012345678`,
        groupNumber: targetGroup,
        nationalCode: '0012345678',
        fullName: 'محمدعلی رضایی',
        fatherName: 'حسین',
        mobile: '09121112233',
        caravanTitle: `کاروان گروه ${targetGroup} (${tripType})`,
        caravanCode: targetGroup,
        guideName: 'حاج مهدی کریمی',
        guidePhone: '09123334455',
        hotelNajaf: 'هتل قصرالدر (شارع الرسول)',
        hotelKarbala: 'هتل انوارالهدی (باب‌القبله)',
        roomNumber: '۲۰۴',
        flightInfo: tripType === 'هوایی' ? 'ایران‌ایر IR654 · فرودگاه نجف' : 'اتوبوس VIP صدرا',
        departureDate: todayStr,
        tripType,
        routeSummary,
      },
      {
        id: `${targetGroup}__0023456789`,
        groupNumber: targetGroup,
        nationalCode: '0023456789',
        fullName: 'زهرا رضایی',
        fatherName: 'اکبر',
        mobile: '09122223344',
        caravanTitle: `کاروان گروه ${targetGroup} (${tripType})`,
        caravanCode: targetGroup,
        guideName: 'حاج مهدی کریمی',
        guidePhone: '09123334455',
        hotelNajaf: 'هتل قصرالدر (شارع الرسول)',
        hotelKarbala: 'هتل انوارالهدی (باب‌القبله)',
        roomNumber: '۲۰۴',
        flightInfo: tripType === 'هوایی' ? 'ایران‌ایر IR654 · فرودگاه نجف' : 'اتوبوس VIP صدرا',
        departureDate: todayStr,
        tripType,
        routeSummary,
      },
    ];
    await onImportPilgrims({ groupNumber: targetGroup, mode: 'merge', records: samples });
    onToast(
      `۲ زائر نمونه برای گروه ${toFaDigits(targetGroup)} ثبت شد (استعلام با کد ملی ۰۰۱۲۳۴۵۶۷۸ و شماره گروه ${toFaDigits(targetGroup)}).`,
      'ok'
    );
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black">بارگذاری اکسل زائران به تفکیک شماره گروه</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              اطلاعات در سرور ثبت می‌شود و در دستگاه مدیر/راهنما ذخیره نمی‌گردد؛ هر زائر فقط پرونده شماره گروه خود را می‌بیند.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold"
            >
              <Upload className="w-4 h-4" />
              انتخاب فایل اکسل / CSV
            </button>
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-xs font-extrabold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              ثبت گروه نمونه (تست)
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileChange(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Group Number + Dispatch Settings */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
              شماره گروه اعزام *
            </label>
            <input
              dir="ltr"
              value={lockedGroupNumber ?? groupNumber}
              disabled={Boolean(lockedGroupNumber)}
              onChange={(e) => setGroupNumber(e.target.value)}
              placeholder="مثلاً 1404101"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center disabled:opacity-60"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
              تاریخ اعزام (جلالی)
            </label>
            <input
              dir="ltr"
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              placeholder="1404/02/15"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
              نوع اعزام
            </label>
            <select
              value={tripType}
              onChange={(e) => setTripType(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
            >
              <option value="هوایی">هوایی</option>
              <option value="زمینی">زمینی</option>
              <option value="ترکیبی (هوایی و زمینی)">ترکیبی</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
              مسیر سفر
            </label>
            <input
              value={routeSummary}
              onChange={(e) => setRouteSummary(e.target.value)}
              placeholder="نجف ۳ شب · کربلا ۴ شب"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
        </div>

        {/* Excel Column Mapping Preview */}
        {rawRows.length > 0 && (
          <div className="rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/40 dark:bg-teal-950/20 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              {workbook && sheetNames.length > 1 && (
                <select
                  value={activeSheet}
                  onChange={(e) => loadSheet(workbook, e.target.value)}
                  className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  {sheetNames.map((s) => (
                    <option key={s} value={s}>
                      برگه: {s}
                    </option>
                  ))}
                </select>
              )}
              <select
                value={headerRowIdx}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setHeaderRowIdx(idx);
                  if (rawRows[idx]) autoDetectColumns(rawRows[idx]);
                }}
                className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                {rawRows.slice(0, 5).map((_, idx) => (
                  <option key={idx} value={idx}>
                    ردیف سرتیتر: {toFaDigits(idx + 1)}
                  </option>
                ))}
              </select>
              <select
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as 'replace' | 'merge')}
                className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                <option value="merge">به‌روزرسانی و افزودن به این گروه</option>
                <option value="replace">جایگزینی کامل زائران این گروه</option>
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {[
                ['ستون کد ملی *', colNationalId, setColNationalId],
                ['ستون نام کامل *', colFullName, setColFullName],
                ['ستون شماره گروه', colGroup, setColGroup],
                ['تلفن همراه', colMobile, setColMobile],
                ['عنوان کاروان', colCaravan, setColCaravan],
                ['شماره اتاق', colRoom, setColRoom],
                ['اطلاعات پرواز/اتوبوس', colFlight, setColFlight],
              ].map(([label, val, setter]) => (
                <div key={String(label)} className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                    {String(label)}
                  </label>
                  <select
                    value={Number(val)}
                    onChange={(e) => (setter as (n: number) => void)(Number(e.target.value))}
                    className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value={-1}>— استفاده از کادر بالا —</option>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || `ستون ${toFaDigits(i + 1)}`}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                تعداد ردیف‌های آماده ثبت: {toFaDigits(dataRows.length)}
              </span>
              <button
                type="button"
                onClick={handleImportConfirm}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-black"
              >
                <CheckCircle2 className="w-4 h-4" />
                ثبت نهایی این گروه
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Authenticated, server-scoped pilgrim list */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-black">فهرست زائران مجاز برای این حساب</h3>
          <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300">{toFaDigits(pilgrims.length)} نفر</span>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {lockedGroupNumber
            ? `فقط زائران گروه اختصاص‌یافته ${toFaDigits(lockedGroupNumber)} نمایش داده می‌شوند.`
            : 'فهرست همه گروه‌ها فقط برای سوپرادمین نمایش داده می‌شود.'}
          {' '}اطلاعات از سرور و پس از احراز هویت دریافت می‌شود.
        </p>
        {pilgrims.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-5 text-center text-xs text-slate-500">هنوز زائری برای این محدوده ثبت نشده است.</div>
        ) : (
          <div className="max-h-[520px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pilgrims.map((p) => (
                <div key={p.id || `${p.groupNumber}__${p.nationalCode}`} className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  <div className="font-black">{p.fullName}</div>
                  <div className="font-mono-num text-slate-600 dark:text-slate-300">کد ملی: {toFaDigits(p.nationalCode)}</div>
                  {p.mobile && <div className="text-slate-600 dark:text-slate-300">همراه: {toFaDigits(p.mobile)}</div>}
                  {p.fatherName && <div className="text-slate-600 dark:text-slate-300">نام پدر: {p.fatherName}</div>}
                  <div className="text-slate-600 dark:text-slate-300">گروه: {toFaDigits(p.groupNumber)} · اعزام: {toFaDigits(p.departureDate || 'ثبت‌نشده')}</div>
                  {(p.roomNumber || p.flightInfo) && <div className="text-slate-600 dark:text-slate-300">{p.roomNumber ? `اتاق ${toFaDigits(p.roomNumber)}` : ''}{p.roomNumber && p.flightInfo ? ' · ' : ''}{p.flightInfo || ''}</div>}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Group summary and import controls */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <h3 className="text-xs sm:text-sm font-black">
            وضعیت گروه‌های ثبت‌شده ({toFaDigits(groupSummaries.length)} گروه)
          </h3>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          مدیر راهنما فقط خلاصه و فهرست زائران گروه اختصاص‌یافته خود را می‌بیند؛ سوپرادمین امکان مشاهده همه گروه‌ها را دارد.
        </p>

        {groupSummaries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
            هنوز گروهی بارگذاری نشده است. شماره گروه را وارد کرده و فایل اکسل را انتخاب کنید.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {groupSummaries.map((g) => (
              <div
                key={g.groupNumber}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-black font-mono-num">
                    شماره گروه: {toFaDigits(g.groupNumber)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {toFaDigits(g.count)} زائر ثبت‌شده · {g.tripType || 'اعزام'} ·{' '}
                    {toFaDigits(g.departureDate || '')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteGroup(g.groupNumber)}
                  aria-label="حذف زائران این گروه"
                  className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
