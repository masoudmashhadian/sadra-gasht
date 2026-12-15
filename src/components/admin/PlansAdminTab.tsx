import { useState } from 'react';
import { Plus, Check, XCircle, Trash2, Search, ClipboardList } from 'lucide-react';
import { PlanItem } from '@/src/types/app';
import { getTodayJalali, toFaDigits } from '@/src/utils/jalali';

interface PlansAdminTabProps {
  plans: PlanItem[];
  isSadraAdmin: boolean;
  lockedGroupNumber?: string;
  onAddPlan: (plan: Omit<PlanItem, 'id' | 'status' | 'createdAt'>) => Promise<void>;
  onSetStatus: (id: string, status: PlanItem['status']) => Promise<void>;
  onDeletePlan: (id: string) => Promise<void>;
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

export function PlansAdminTab({
  plans,
  isSadraAdmin,
  lockedGroupNumber,
  onAddPlan,
  onSetStatus,
  onDeletePlan,
  onToast,
}: PlansAdminTabProps) {
  const [title, setTitle] = useState('');
  const [groupNumber, setGroupNumber] = useState(lockedGroupNumber || '');
  const [city, setCity] = useState('کربلا و نجف');
  const [date, setDate] = useState(() => getTodayJalali().formatted);
  const [caravan, setCaravan] = useState('');
  const [guide, setGuide] = useState('');
  const [notes, setNotes] = useState('');

  const [filterStatus, setFilterStatus] = useState<'all' | PlanItem['status']>('all');
  const [query, setQuery] = useState('');

  const pendingCount = plans.filter((p) => p.status === 'pending').length;
  const approvedCount = plans.filter((p) => p.status === 'approved').length;
  const rejectedCount = plans.filter((p) => p.status === 'rejected').length;

  const handleSubmit = async () => {
    if (!title.trim()) {
      onToast('عنوان برنامه اعزام را وارد کنید.', 'warn');
      return;
    }
    const effectiveGroup = (lockedGroupNumber || groupNumber).trim();
    await onAddPlan({
      groupNumber: effectiveGroup || undefined,
      title: title.trim(),
      city,
      date: date.trim() || getTodayJalali().formatted,
      caravan: caravan.trim() || (effectiveGroup ? `کاروان گروه ${effectiveGroup}` : 'کاروان صدرا'),
      guide: guide.trim() || 'مدیر راهنما',
      notes: notes.trim(),
    });
    setTitle('');
    setNotes('');
    onToast('برنامه اعزام ثبت شد.', 'ok');
  };

  const visible = plans.filter((p) => {
    if (filterStatus !== 'all' && p.status !== filterStatus) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return `${p.title} ${p.caravan} ${p.guide} ${p.city} ${p.groupNumber || ''}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="space-y-5">
      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-bold text-slate-500">کل برنامه‌ها</div>
          <div className="text-2xl font-black mt-1 tabular-nums">{toFaDigits(plans.length)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-bold text-amber-600">در انتظار تأیید</div>
          <div className="text-2xl font-black mt-1 tabular-nums text-amber-600">
            {toFaDigits(pendingCount)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-bold text-emerald-600">تأیید شده</div>
          <div className="text-2xl font-black mt-1 tabular-nums text-emerald-600">
            {toFaDigits(approvedCount)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-bold text-rose-600">رد شده</div>
          <div className="text-2xl font-black mt-1 tabular-nums text-rose-600">
            {toFaDigits(rejectedCount)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Create Plan */}
        <section className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-teal-600" />
            <h3 className="text-sm font-black">ثبت برنامه اعزام جدید</h3>
          </div>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان برنامه (مثلاً پرواز اول نجف یا گروه زمینی)"
            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />

          <input
            dir="ltr"
            value={lockedGroupNumber ?? groupNumber}
            disabled={Boolean(lockedGroupNumber)}
            onChange={(e) => setGroupNumber(e.target.value)}
            placeholder="شماره گروه (برای نمایش اختصاصی به زائران همان گروه)"
            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center disabled:opacity-60"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
            >
              <option value="کربلا و نجف">کربلا و نجف</option>
              <option value="نجف اشرف">نجف اشرف</option>
              <option value="کربلای معلی">کربلای معلی</option>
              <option value="کاظمین و سامرا">کاظمین و سامرا</option>
            </select>
            <input
              dir="ltr"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              placeholder="1404/02/15"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              value={caravan}
              onChange={(e) => setCaravan(e.target.value)}
              placeholder="نام یا نوع اعزام (هوایی/زمینی)"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <input
              value={guide}
              onChange={(e) => setGuide(e.target.value)}
              placeholder="مدیر کاروان"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="جزئیات ساعت حرکت، هتل یا اطلاعیه کاروان..."
            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />

          <button
            type="button"
            onClick={handleSubmit}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black"
          >
            <Plus className="w-4 h-4" />
            ثبت برنامه اعزام
          </button>
        </section>

        {/* Plans List */}
        <section className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(
                [
                  ['all', 'همه'],
                  ['pending', 'در انتظار'],
                  ['approved', 'تأییدشده'],
                  ['rejected', 'ردشده'],
                ] as const
              ).map(([st, label]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                    filterStatus === st
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-56">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجو با عنوان یا شماره گروه..."
                className="w-full p-2 pe-8 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="space-y-2.5">
            {visible.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
                برنامه‌ای مطابق فیلتر یافت نشد.
              </div>
            ) : (
              visible.map((p) => {
                const statusColor =
                  p.status === 'approved'
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : p.status === 'rejected'
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-amber-700 dark:text-amber-300';
                const statusLabel =
                  p.status === 'approved'
                    ? 'تأییدشده'
                    : p.status === 'rejected'
                      ? 'ردشده'
                      : 'در انتظار بررسی';

                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <strong className="text-sm font-black">{p.title}</strong>
                        {p.groupNumber && (
                          <span className="text-[11px] font-black text-teal-700 dark:text-teal-300 font-mono-num">
                            · گروه {toFaDigits(p.groupNumber)}
                          </span>
                        )}
                        <span className={`font-extrabold ${statusColor}`}>· {statusLabel}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {p.city} · اعزام {toFaDigits(p.date)} · {p.caravan} ({p.guide})
                      </div>
                      {p.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 pt-0.5">
                          {p.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isSadraAdmin && p.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => onSetStatus(p.id, 'approved')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                        >
                          <Check className="w-3.5 h-3.5" />
                          تأیید
                        </button>
                      )}
                      {isSadraAdmin && p.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => onSetStatus(p.id, 'rejected')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 text-xs font-extrabold"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          رد
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeletePlan(p.id)}
                        aria-label="حذف برنامه"
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
