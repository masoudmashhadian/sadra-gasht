import { useState } from 'react';
import { Wallet, Plus, Trash2, ArrowLeftRight } from 'lucide-react';
import { DEFAULT_FX_RATES } from '@/src/data/pilgrimageData';
import { ExpenseItem, FxRates } from '@/src/types/app';
import { safeReadStorage, safeWriteStorage } from '@/src/utils/cryptoAndStorage';
import { getTodayJalali, toFaDigits } from '@/src/utils/jalali';

interface FxAndExpensesViewProps {
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

export function FxAndExpensesView({ onToast }: FxAndExpensesViewProps) {
  const [rates, setRates] = useState<FxRates>(() =>
    safeReadStorage<FxRates>('sadra_fx_rates_v1', DEFAULT_FX_RATES)
  );
  const [amount, setAmount] = useState('100000');
  const [currency, setCurrency] = useState<'IRT' | 'IQD' | 'USD' | 'EUR'>('IRT');

  const [expenses, setExpenses] = useState<ExpenseItem[]>(() =>
    safeReadStorage<ExpenseItem[]>('sadra_expenses_v1', [])
  );
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCurrency, setExpCurrency] = useState<'IQD' | 'IRT' | 'USD'>('IQD');
  const [expCat, setExpCat] = useState('حمل‌ونقل و تاکسی');

  const numAmount = Math.max(0, Number(amount) || 0);
  let tomanVal = 0;
  if (currency === 'IRT') tomanVal = numAmount;
  else if (currency === 'IQD') tomanVal = (numAmount / Math.max(1, rates.iqdPer100kToman)) * 100000;
  else if (currency === 'USD') tomanVal = numAmount * rates.usdToman;
  else tomanVal = numAmount * rates.eurToman;

  const iqdVal = (tomanVal / 100000) * rates.iqdPer100kToman;
  const usdVal = tomanVal / Math.max(1, rates.usdToman);
  const eurVal = tomanVal / Math.max(1, rates.eurToman);

  const updateRate = (key: keyof FxRates, val: number) => {
    const next = { ...rates, [key]: Math.max(1, val), updatedAt: new Date().toISOString() };
    setRates(next);
    safeWriteStorage('sadra_fx_rates_v1', next);
  };

  const addExpense = () => {
    const val = Number(expAmount);
    if (!expTitle.trim() || !val || val <= 0) {
      onToast('عنوان و مبلغ معتبر برای هزینه وارد کنید.', 'warn');
      return;
    }
    const item: ExpenseItem = {
      id: `exp-${Date.now()}`,
      title: expTitle.trim(),
      amount: val,
      currency: expCurrency,
      category: expCat,
      date: getTodayJalali().formatted,
    };
    const next = [item, ...expenses];
    setExpenses(next);
    safeWriteStorage('sadra_expenses_v1', next);
    setExpTitle('');
    setExpAmount('');
    onToast('هزینه در دفترچه سفر ثبت شد.', 'ok');
  };

  const removeExpense = (id: string) => {
    const next = expenses.filter((x) => x.id !== id);
    setExpenses(next);
    safeWriteStorage('sadra_expenses_v1', next);
  };

  const totalTomanExpenses = expenses.reduce((sum, item) => {
    if (item.currency === 'IRT') return sum + item.amount;
    if (item.currency === 'USD') return sum + item.amount * rates.usdToman;
    return sum + (item.amount / Math.max(1, rates.iqdPer100kToman)) * 100000;
  }, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Currency Converter */}
      <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-teal-600" />
          <h2 className="text-sm sm:text-base font-black">تبدیل سریع ارز عتبات (تومان · دینار · دلار)</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs font-bold text-slate-500">مبلغ</label>
            <input
              type="number"
              dir="ltr"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-500">واحد</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as 'IRT' | 'IQD' | 'USD' | 'EUR')}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
            >
              <option value="IRT">تومان</option>
              <option value="IQD">دینار عراق</option>
              <option value="USD">دلار</option>
              <option value="EUR">یورو</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 p-3">
            <div className="text-[11px] text-teal-700 dark:text-teal-300 font-bold">دینار عراق</div>
            <div className="text-lg font-black font-mono-num mt-0.5">
              {toFaDigits(Math.round(iqdVal).toLocaleString('en-US'))}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 p-3">
            <div className="text-[11px] text-slate-500 font-bold">تومان</div>
            <div className="text-lg font-black font-mono-num mt-0.5">
              {toFaDigits(Math.round(tomanVal).toLocaleString('en-US'))}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 p-3">
            <div className="text-[11px] text-slate-500 font-bold">دلار آمریکا</div>
            <div className="text-lg font-black font-mono-num mt-0.5">
              {toFaDigits(usdVal.toFixed(1))}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 p-3">
            <div className="text-[11px] text-slate-500 font-bold">یورو</div>
            <div className="text-lg font-black font-mono-num mt-0.5">
              {toFaDigits(eurVal.toFixed(1))}
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-xs font-extrabold">تنظیم نرخ صرافی (به‌روزرسانی دستی)</div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500">دینار هر ۱۰۰هزار ت</label>
              <input
                type="number"
                dir="ltr"
                value={rates.iqdPer100kToman}
                onChange={(e) => updateRate('iqdPer100kToman', Number(e.target.value))}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500">دلار به تومان</label>
              <input
                type="number"
                dir="ltr"
                value={rates.usdToman}
                onChange={(e) => updateRate('usdToman', Number(e.target.value))}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500">یورو به تومان</label>
              <input
                type="number"
                dir="ltr"
                value={rates.eurToman}
                onChange={(e) => updateRate('eurToman', Number(e.target.value))}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Expense Ledger */}
      <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-amber-600" />
            <h2 className="text-sm sm:text-base font-black">دفترچه مخارج سفر</h2>
          </div>
          <div className="text-xs font-black text-teal-700 dark:text-teal-300 tabular-nums">
            جمع کل: {toFaDigits(Math.round(totalTomanExpenses).toLocaleString('en-US'))} تومان
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            value={expTitle}
            onChange={(e) => setExpTitle(e.target.value)}
            placeholder="شرح هزینه (مثلاً کرایه تاکسی، سوغات...)"
            className="sm:col-span-5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />
          <input
            type="number"
            dir="ltr"
            value={expAmount}
            onChange={(e) => setExpAmount(e.target.value)}
            placeholder="مبلغ"
            className="sm:col-span-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
          />
          <select
            value={expCurrency}
            onChange={(e) => setExpCurrency(e.target.value as 'IQD' | 'IRT' | 'USD')}
            className="sm:col-span-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
          >
            <option value="IQD">دینار</option>
            <option value="IRT">تومان</option>
            <option value="USD">دلار</option>
          </select>
          <button
            type="button"
            onClick={addExpense}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-black"
          >
            <Plus className="w-4 h-4" />
            ثبت
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['حمل‌ونقل و تاکسی', 'غذا و نوشیدنی', 'سیم‌کارت و اینترنت', 'خرید و سوغات', 'نذورات و صدقه'].map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setExpCat(cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                  expCat === cat
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                {cat}
              </button>
            )
          )}
        </div>

        <div className="space-y-2 max-h-72 overflow-y-auto">
          {expenses.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
              هنوز هزینه‌ای ثبت نشده است.
            </div>
          ) : (
            expenses.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
              >
                <div>
                  <div className="text-xs font-black">{item.title}</div>
                  <div className="text-[11px] text-slate-500">
                    {item.category} · {toFaDigits(item.date)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black font-mono-num">
                    {toFaDigits(item.amount.toLocaleString('en-US'))}{' '}
                    {item.currency === 'IQD' ? 'دینار' : item.currency === 'USD' ? 'دلار' : 'تومان'}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeExpense(item.id)}
                    aria-label="حذف هزینه"
                    className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
