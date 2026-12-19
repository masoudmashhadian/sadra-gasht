import { useState } from 'react';
import {
  Search,
  BadgeCheck,
  Printer,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Hash,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { InsuranceCardEntry, PilgrimRecord, PlanItem } from '@/src/types/app';
import {
  getTodayJalali,
  isValidNationalId,
  normalizeJalaliDate,
  normalizeNationalId,
  toEnDigits,
  toFaDigits,
} from '@/src/utils/jalali';
import {
  readMyPersonalDossier,
  saveMyPersonalDossier,
} from '@/src/utils/cryptoAndStorage';
import { apiUrl } from '@/src/utils/api';

interface PilgrimDossierViewProps {
  onLookupSuccess: (payload: { groupNumber: string; approvedPlans?: PlanItem[] }) => void;
  onClearPersonalCache: () => void;
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

export function PilgrimDossierView({
  onLookupSuccess,
  onClearPersonalCache,
  onToast,
}: PilgrimDossierViewProps) {
  const initialCache = readMyPersonalDossier();
  const [groupNumber, setGroupNumber] = useState(initialCache?.groupNumber || '');
  const [nationalCode, setNationalCode] = useState(initialCache?.nationalCode || '');
  const [departureDate, setDepartureDate] = useState(
    initialCache?.pilgrim?.departureDate || ''
  );
  const [matchedPilgrim, setMatchedPilgrim] = useState<PilgrimRecord | null>(
    initialCache?.pilgrim || null
  );
  const [matchedInsurance, setMatchedInsurance] = useState<InsuranceCardEntry | null>(
    initialCache?.insuranceCard || null
  );
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    initialCache
      ? `پرونده شخصی شما در گروه ${toFaDigits(initialCache.groupNumber)} برای مشاهده آفلاین آماده است.`
      : ''
  );
  const [statusTone, setStatusTone] = useState<'idle' | 'ok' | 'err'>(
    initialCache ? 'ok' : 'idle'
  );

  const handleSearch = async () => {
    const cleanGroup = toEnDigits(groupNumber).trim().replace(/\s+/g, '');
    const code = normalizeNationalId(nationalCode);

    if (!cleanGroup) {
      setMatchedPilgrim(null);
      setMatchedInsurance(null);
      setStatusTone('err');
      setStatusMessage('شماره گروه خود را وارد کنید تا فقط اطلاعات گروه شما بازیابی شود.');
      return;
    }

    if (!isValidNationalId(code)) {
      setMatchedPilgrim(null);
      setMatchedInsurance(null);
      setStatusTone('err');
      setStatusMessage('کد ملی واردشده ۱۰ رقمی و معتبر نیست.');
      return;
    }

    const normDate = departureDate.trim() ? normalizeJalaliDate(departureDate) : '';
    if (departureDate.trim() && !normDate) {
      setStatusTone('err');
      setStatusMessage('فرمت تاریخ اعزام باید به شکل ۱۴۰۴/۰۲/۱۵ باشد.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/pilgrim/lookup'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupNumber: cleanGroup,
          nationalCode: code,
          departureDate: normDate || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMatchedPilgrim(null);
        setMatchedInsurance(null);
        setStatusTone('err');
        setStatusMessage(
          data?.error || 'پرونده یا کارت بیمه‌ای با این کد ملی و شماره گروه یافت نشد.'
        );
        return;
      }

      const foundPilgrim = (data.pilgrim || null) as PilgrimRecord | null;
      const foundCard = (data.insuranceCard || null) as InsuranceCardEntry | null;

      setMatchedPilgrim(foundPilgrim);
      setMatchedInsurance(foundCard);
      if (foundPilgrim?.departureDate) setDepartureDate(foundPilgrim.departureDate);
      saveMyPersonalDossier({
        groupNumber: cleanGroup,
        nationalCode: code,
        pilgrim: foundPilgrim,
        insuranceCard: foundCard,
        cachedAt: new Date().toISOString(),
      });
      onLookupSuccess({
        groupNumber: cleanGroup,
        approvedPlans: Array.isArray(data.approvedPlans) ? data.approvedPlans : undefined,
      });

      const ownerName = foundPilgrim?.fullName || foundCard?.fullName || 'زائر گرامی';
      setStatusTone('ok');
      setStatusMessage(
        `پرونده ${ownerName} در گروه ${toFaDigits(cleanGroup)} بازیابی و صرفاً روی گوشی خودتان ذخیره شد.`
      );
    } catch {
      setStatusTone('err');
      setStatusMessage('عدم دسترسی به سرور. اگر قبلاً پرونده خود را باز کرده باشید به‌صورت آفلاین در دسترس است.');
    } finally {
      setLoading(false);
    }
  };

  const handleClosePersonalDossier = () => {
    saveMyPersonalDossier(null);
    setMatchedPilgrim(null);
    setMatchedInsurance(null);
    setNationalCode('');
    setGroupNumber('');
    setDepartureDate('');
    setStatusTone('idle');
    setStatusMessage('');
    onClearPersonalCache();
    onToast('پرونده شخصی و کارت بیمه از حافظه این گوشی پاک شد.');
  };

  const handleSetToday = () => {
    setDepartureDate(getTodayJalali().formatted);
  };

  const handlePrintInsurance = () => {
    if (!matchedPilgrim && !matchedInsurance) {
      onToast('ابتدا پرونده زائر را جستجو و مشاهده کنید.', 'warn');
      return;
    }
    window.print();
  };

  const displayName = matchedPilgrim?.fullName || matchedInsurance?.fullName || '';
  const displayGroup = matchedPilgrim?.groupNumber || matchedInsurance?.groupNumber || groupNumber;
  const displayCode = matchedPilgrim?.nationalCode || matchedInsurance?.nationalCode || '';

  return (
    <div className="space-y-5">
      <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-black">پرونده سفر و کارت بیمه من</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              برای حفظ محرمانگی، فقط با وارد کردن هم‌زمان <strong>شماره گروه</strong> و{' '}
              <strong>کد ملی</strong> می‌توانید پرونده و کارت بیمه خودتان را ببینید.
            </p>
          </div>
          {(matchedPilgrim || matchedInsurance) && (
            <button
              type="button"
              onClick={handleClosePersonalDossier}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 text-xs font-extrabold hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              <LogOut className="w-3.5 h-3.5" />
              پاک‌کردن پرونده از این گوشی
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3 space-y-1.5">
            <label htmlFor="pilgrimGroupNumber" className="text-xs font-extrabold block">
              شماره گروه *
            </label>
            <div className="relative">
              <input
                id="pilgrimGroupNumber"
                dir="ltr"
                value={groupNumber}
                onChange={(e) => setGroupNumber(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearch();
                }}
                placeholder="مثال: 401"
                className="w-full p-2.5 ps-9 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num text-center outline-none focus:border-teal-600"
              />
              <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <label htmlFor="pilgrimNationalCode" className="text-xs font-extrabold block">
              کد ملی زائر (۱۰ رقم) *
            </label>
            <input
              id="pilgrimNationalCode"
              inputMode="numeric"
              maxLength={10}
              dir="ltr"
              value={nationalCode}
              onChange={(e) => setNationalCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearch();
              }}
              placeholder="مثال: 0012345678"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num text-center tracking-widest outline-none focus:border-teal-600"
            />
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="pilgrimDepartureDate" className="text-xs font-extrabold">
                تاریخ اعزام (اختیاری)
              </label>
              <button
                type="button"
                onClick={handleSetToday}
                className="text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:underline"
              >
                امروز
              </button>
            </div>
            <div className="relative">
              <input
                id="pilgrimDepartureDate"
                dir="ltr"
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                placeholder="1404/02/15"
                className="w-full p-2.5 ps-9 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num text-center outline-none focus:border-teal-600"
              />
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              onClick={handleSearch}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-black transition"
            >
              <Search className="w-4 h-4" />
              {loading ? 'در حال بررسی...' : 'مشاهده پرونده'}
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 p-2.5 flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
          <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
          <span>
            اطلاعات سایر زائرین و گروه‌های دیگر به هیچ عنوان روی دستگاه شما بارگیری یا ذخیره نمی‌شود.
          </span>
        </div>

        {statusMessage && (
          <div
            role="status"
            className={`flex items-center gap-2 p-3 rounded-xl border text-xs font-bold ${
              statusTone === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
            }`}
          >
            {statusTone === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {/* Matched Single Pilgrim Dossier + Insurance Card */}
      {(matchedPilgrim || matchedInsurance) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {matchedPilgrim && (
            <div className="no-print lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-black">{matchedPilgrim.fullName}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    شماره گروه: {toFaDigits(matchedPilgrim.groupNumber)} · کد ملی:{' '}
                    {toFaDigits(matchedPilgrim.nationalCode)} · اعزام:{' '}
                    {toFaDigits(matchedPilgrim.departureDate || 'ثبت‌نشده')}
                  </p>
                </div>
                <span className="text-xs font-black text-emerald-700 dark:text-emerald-300">
                  تأییدشده در گروه {toFaDigits(matchedPilgrim.groupNumber)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {[
                  ['شماره گروه', toFaDigits(matchedPilgrim.groupNumber)],
                  ['نام پدر', matchedPilgrim.fatherName || '—'],
                  ['تلفن همراه', toFaDigits(matchedPilgrim.mobile || '—')],
                  ['عنوان کاروان', matchedPilgrim.caravanTitle || `کاروان گروه ${toFaDigits(matchedPilgrim.groupNumber)}`],
                  ['مدیر کاروان', matchedPilgrim.guideName || '—'],
                  ['تماس مدیر', toFaDigits(matchedPilgrim.guidePhone || '02174405')],
                  ['نوع اعزام', matchedPilgrim.tripType || 'هوایی / زمینی'],
                  ['مسیر سفر', matchedPilgrim.routeSummary || matchedPilgrim.firstCity || '—'],
                  ['هتل نجف', matchedPilgrim.hotelNajaf || '—'],
                  ['هتل کربلا', matchedPilgrim.hotelKarbala || '—'],
                  ['شماره اتاق / گروه', toFaDigits(matchedPilgrim.roomNumber || '—')],
                  ['اطلاعات پرواز / اتوبوس', matchedPilgrim.flightInfo || '—'],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 p-3 flex items-center justify-between gap-2"
                  >
                    <span className="text-slate-500 dark:text-slate-400">{k}</span>
                    <strong className="font-bold text-slate-900 dark:text-slate-100 text-left">
                      {v}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Printable Insurance Card */}
          <div
            className={`print-card ${
              matchedPilgrim ? 'lg:col-span-5' : 'lg:col-span-12 max-w-xl mx-auto w-full'
            } rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-900 p-5 space-y-4`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BadgeCheck className="w-5 h-5 text-amber-600" />
                <h3 className="text-sm font-black">کارت بیمه اختصاصی زائر</h3>
              </div>
              <button
                type="button"
                onClick={handlePrintInsurance}
                className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold"
              >
                <Printer className="w-3.5 h-3.5" />
                چاپ کارت
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <span className="text-xs font-black text-teal-700 dark:text-teal-300">
                  صدرا گشت گیتی · گروه {toFaDigits(displayGroup)}
                </span>
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  معتبر
                </span>
              </div>

              {matchedInsurance?.imageDataUrl ? (
                <img
                  src={matchedInsurance.imageDataUrl}
                  alt={`کارت بیمه ${displayName}`}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 object-contain max-h-72 bg-white"
                />
              ) : null}

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">نام زائر:</span>
                  <strong>{displayName}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">شماره گروه:</span>
                  <strong className="font-mono-num">{toFaDigits(displayGroup)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">کد ملی:</span>
                  <strong className="font-mono-num">{toFaDigits(displayCode)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">شرکت بیمه‌گر:</span>
                  <strong>{matchedInsurance?.insurer || 'بیمه حوادث و درمان زائرین عتبات'}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">شماره بیمه‌نامه:</span>
                  <strong className="font-mono-num">
                    {toFaDigits(matchedInsurance?.policyNumber || displayGroup || 'SADRA-INS-1404')}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">بازه اعتبار:</span>
                  <strong className="tabular-nums">
                    {matchedInsurance?.validFrom && matchedInsurance?.validTo
                      ? `${toFaDigits(matchedInsurance.validFrom)} تا ${toFaDigits(matchedInsurance.validTo)}`
                      : `اعزام ${toFaDigits(matchedPilgrim?.departureDate || 'جاری')}`}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
