import { useState, useRef } from 'react';
import { BadgeCheck, Upload, Trash2, Plus, ShieldCheck, Images } from 'lucide-react';
import { GroupUploadSummary, InsuranceCardEntry } from '@/src/types/app';
import { isValidNationalId, normalizeNationalId, toEnDigits, toFaDigits } from '@/src/utils/jalali';

interface InsuranceAdminTabProps {
  groupSummaries: GroupUploadSummary[];
  lockedGroupNumber?: string;
  onUploadCards: (payload: {
    groupNumber: string;
    cards: InsuranceCardEntry[];
  }) => Promise<void>;
  onDeleteGroup: (groupNumber: string) => Promise<void>;
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject());
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function InsuranceAdminTab({
  groupSummaries,
  lockedGroupNumber,
  onUploadCards,
  onDeleteGroup,
  onToast,
}: InsuranceAdminTabProps) {
  const [groupNumber, setGroupNumber] = useState(lockedGroupNumber || '');
  const [nationalCode, setNationalCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [policyNumber, setPolicyNumber] = useState('');
  const [insurer, setInsurer] = useState('بیمه معلم / حوادث زائرین');
  const [validFrom, setValidFrom] = useState('1404/02/15');
  const [validTo, setValidTo] = useState('1404/02/25');
  const [imageDataUrl, setImageDataUrl] = useState('');

  const imgInputRef = useRef<HTMLInputElement>(null);
  const batchInputRef = useRef<HTMLInputElement>(null);

  const effectiveGroup = toEnDigits(lockedGroupNumber || groupNumber).trim();

  const handleImagePick = async (file: File) => {
    try {
      const url = await readFileAsDataUrl(file);
      setImageDataUrl(url);
      onToast('تصویر کارت بیمه ضمیمه شد.', 'info');
    } catch {
      onToast('خواندن تصویر با خطا روبه‌رو شد.', 'warn');
    }
  };

  const handleSingleSubmit = async () => {
    if (!effectiveGroup) {
      onToast('ابتدا شماره گروه را وارد کنید.', 'warn');
      return;
    }
    const code = normalizeNationalId(nationalCode);
    if (!isValidNationalId(code)) {
      onToast('کد ملی ۱۰ رقمی معتبر وارد کنید.', 'warn');
      return;
    }
    await onUploadCards({
      groupNumber: effectiveGroup,
      cards: [
        {
          groupNumber: effectiveGroup,
          nationalCode: code,
          fullName: fullName.trim() || `زائر ${code}`,
          policyNumber: policyNumber.trim() || `SADRA-${effectiveGroup}-${code.slice(-4)}`,
          insurer: insurer.trim(),
          validFrom: validFrom.trim(),
          validTo: validTo.trim(),
          coverage: 'درمان و حوادث زائرین عتبات',
          caravanCode: effectiveGroup,
          imageDataUrl: imageDataUrl || undefined,
          updatedAt: new Date().toISOString(),
        },
      ],
    });
    setNationalCode('');
    setFullName('');
    setPolicyNumber('');
    setImageDataUrl('');
    onToast(`کارت بیمه برای گروه ${toFaDigits(effectiveGroup)} ثبت شد.`, 'ok');
  };

  const handleBatchImages = async (files: FileList) => {
    if (!effectiveGroup) {
      onToast('ابتدا شماره گروه را وارد کنید، سپس فایل‌های کارت بیمه را انتخاب نمایید.', 'warn');
      return;
    }
    const cards: InsuranceCardEntry[] = [];
    let skipped = 0;
    const now = new Date().toISOString();

    for (const file of Array.from(files)) {
      const base = toEnDigits(file.name.replace(/\.[^.]+$/, ''));
      const digitsMatch = base.match(/\d{8,10}/);
      const code = digitsMatch ? normalizeNationalId(digitsMatch[0]) : '';
      if (!code || !isValidNationalId(code)) {
        skipped++;
        continue;
      }
      const dataUrl = await readFileAsDataUrl(file);
      cards.push({
        groupNumber: effectiveGroup,
        nationalCode: code,
        fullName: `زائر ${code}`,
        policyNumber: `SADRA-${effectiveGroup}-${code.slice(-4)}`,
        insurer: insurer.trim(),
        validFrom: validFrom.trim(),
        validTo: validTo.trim(),
        coverage: 'درمان و حوادث زائرین عتبات',
        caravanCode: effectiveGroup,
        imageDataUrl: dataUrl,
        updatedAt: now,
      });
    }

    if (!cards.length) {
      onToast('نام فایل‌ها باید حاوی کد ملی ۱۰ رقمی معتبر باشد (مثلاً 0012345678.jpg).', 'warn');
      return;
    }

    await onUploadCards({ groupNumber: effectiveGroup, cards });
    onToast(
      `${toFaDigits(cards.length)} کارت بیمه برای گروه ${toFaDigits(effectiveGroup)} ثبت شد${
        skipped ? ` (${toFaDigits(skipped)} فایل بدون کد ملی معتبر نادیده گرفته شد)` : ''
      }.`,
      'ok'
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <BadgeCheck className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-black">بارگذاری کارت بیمه زائران (تفکیک شماره گروه)</h3>
        </div>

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

        {/* Fast Batch Upload by National ID Filename */}
        <div className="rounded-xl border border-teal-200 dark:border-teal-900/70 bg-teal-50/50 dark:bg-teal-950/20 p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-black text-teal-800 dark:text-teal-200">
            <Images className="w-4 h-4 shrink-0" />
            <span>بارگذاری سریع و دسته‌جمعی تصاویر کارت بیمه</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-5">
            اگر نام فایل هر تصویر برابر با کد ملی زائر است (مثلاً <span dir="ltr" className="font-mono-num">0012345678.jpg</span>)، می‌توانید همه کارت‌های این گروه را یکجا انتخاب و ثبت کنید.
          </p>
          <button
            type="button"
            onClick={() => batchInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black"
          >
            <Upload className="w-4 h-4" />
            انتخاب دسته‌جمعی کارت‌های بیمه این گروه
          </button>
          <input
            ref={batchInputRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) handleBatchImages(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        {/* Single Entry Fallback */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="text-xs font-black text-slate-700 dark:text-slate-200">یا ثبت تکی کارت بیمه</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              dir="ltr"
              maxLength={10}
              value={nationalCode}
              onChange={(e) => setNationalCode(e.target.value)}
              placeholder="کد ملی ۱۰ رقمی *"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
            />
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="نام زائر (اختیاری)"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              dir="ltr"
              value={policyNumber}
              onChange={(e) => setPolicyNumber(e.target.value)}
              placeholder="شماره بیمه‌نامه"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
            />
            <input
              value={insurer}
              onChange={(e) => setInsurer(e.target.value)}
              placeholder="شرکت بیمه‌گر"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              dir="ltr"
              value={validFrom}
              onChange={(e) => setValidFrom(e.target.value)}
              placeholder="شروع اعتبار"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
            />
            <input
              dir="ltr"
              value={validTo}
              onChange={(e) => setValidTo(e.target.value)}
              placeholder="پایان اعتبار"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
            />
          </div>

          <button
            type="button"
            onClick={() => imgInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-bold hover:border-teal-600"
          >
            <Upload className="w-4 h-4" />
            {imageDataUrl ? 'تصویر کارت پیوست شد (تغییر)' : 'پیوست تصویر کارت بیمه'}
          </button>
          <input
            ref={imgInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImagePick(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={handleSingleSubmit}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-black"
          >
            <Plus className="w-4 h-4" />
            ثبت کارت بیمه در سرور
          </button>
        </div>
      </section>

      {/* Privacy-Preserving Group Count Summary (NO insurance card images shown or stored on guide/admin device) */}
      <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-black">آمار کارت‌های بیمه ثبت‌شده به تفکیک گروه</h3>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-5">
          کارت‌های بیمه فقط روی سرور ذخیره می‌شوند و در گوشی مدیران یا راهنما نگهداری نمی‌شوند. هر زائر تنها با وارد کردن کد ملی و شماره گروه، کارت بیمه خود را مشاهده و چاپ می‌کند.
        </p>

        {groupSummaries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
            هنوز کارت بیمه‌ای ثبت نشده است.
          </div>
        ) : (
          <div className="space-y-2.5">
            {groupSummaries.map((g) => (
              <div
                key={g.groupNumber}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-black font-mono-num">
                    شماره گروه: {toFaDigits(g.groupNumber)}
                  </div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold mt-0.5 tabular-nums">
                    {toFaDigits(g.count)} کارت بیمه ثبت‌شده و آماده استعلام زائر
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteGroup(g.groupNumber)}
                  aria-label="حذف کارت‌های بیمه این گروه"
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
