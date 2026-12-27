import { useEffect, useMemo, useState } from 'react';
import { apiUrl } from '@/src/utils/api';
import {
  Wallet, Gift, PlusCircle, ArrowDownToLine, History, ShieldCheck,
  CreditCard, Sparkles, CheckCircle2, XCircle, Clock3, Banknote,
  ArrowDownLeft, ArrowUpLeft, LockKeyhole, Info,
} from 'lucide-react';

type WalletTab = 'home' | 'gifts' | 'charge' | 'withdraw' | 'transactions';
type DemoTransaction = {
  id: string;
  title: string;
  detail: string;
  amount: number;
  kind: 'credit' | 'debit';
  status: 'موفق' | 'در انتظار';
  createdAt: string;
};

const toEnglishDigits = (value: string) => value.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
const parseToman = (value: string) => Number(toEnglishDigits(value).replace(/[٬,]/g, ''));
const money = (value: number) => new Intl.NumberFormat('fa-IR').format(value);
const nowLabel = () => new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date());

export function WalletView() {
  const [tab, setTab] = useState<WalletTab>('home');
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<DemoTransaction[]>([]);
  const [amount, setAmount] = useState('50000');
  const [bank, setBank] = useState('شبکه شتاب – همه بانک‌ها');
  const [paymentStage, setPaymentStage] = useState<'form' | 'gateway'>('form');
  const [giftOpened, setGiftOpened] = useState(false);
  const [sheba, setSheba] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('20000');
  const [minimumWithdrawal, setMinimumWithdrawal] = useState(20000);

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/public/wallet/withdrawal-settings'), { cache: 'no-store' })
      .then(res => res.ok ? res.json() : Promise.reject(new Error('settings unavailable')))
      .then(data => {
        if (!active || !Number.isSafeInteger(data?.minimumToman) || data.minimumToman < 20000) return;
        setMinimumWithdrawal(data.minimumToman);
        setWithdrawAmount(current => parseToman(current) < data.minimumToman ? String(data.minimumToman) : current);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  const [notice, setNotice] = useState('');
  const [showInfo, setShowInfo] = useState(true);

  const totalIn = useMemo(() => transactions.filter(t => t.kind === 'credit').reduce((s, t) => s + t.amount, 0), [transactions]);
  const totalOut = useMemo(() => transactions.filter(t => t.kind === 'debit').reduce((s, t) => s + t.amount, 0), [transactions]);
  const addTransaction = (entry: Omit<DemoTransaction, 'id' | 'createdAt'>) => {
    setTransactions(prev => [{ ...entry, id: `demo-${Date.now()}-${prev.length}`, createdAt: nowLabel() }, ...prev]);
  };

  const openGift = () => {
    if (giftOpened) return;
    setGiftOpened(true);
    setBalance(v => v + 15000);
    addTransaction({ title: 'پاکت هدیه خوش‌آمدگویی', detail: 'هدیه نمایشی صدرا گشت', amount: 15000, kind: 'credit', status: 'موفق' });
    setNotice('تبریک! ۱۵٬۰۰۰ تومان اعتبار آزمایشی به کیف پول اضافه شد.');
  };

  const startPayment = () => {
    const value = parseToman(amount);
    if (!Number.isSafeInteger(value) || value < 5000 || value > 10000000) {
      setNotice('مبلغ شارژ باید بین ۵ هزار تا ۱۰ میلیون تومان باشد.');
      return;
    }
    setNotice('');
    setPaymentStage('gateway');
  };

  const finishDemoPayment = (success: boolean) => {
    const value = Number(amount.replace(/[٬,٬]/g, ''));
    if (success) {
      setBalance(v => v + value);
      addTransaction({ title: 'شارژ کیف پول', detail: bank + ' · پرداخت آزمایشی', amount: value, kind: 'credit', status: 'موفق' });
      setNotice('پرداخت آزمایشی موفق بود؛ موجودی نمایشی به‌روزرسانی شد.');
      setPaymentStage('form');
      setTab('home');
    } else {
      setNotice('پرداخت آزمایشی لغو شد و موجودی تغییری نکرد.');
      setPaymentStage('form');
    }
  };

  const requestDemoWithdrawal = () => {
    const value = parseToman(withdrawAmount);
    const normalizedSheba = sheba.replace(/\s/g, '').toUpperCase();
    if (!Number.isSafeInteger(value) || value < minimumWithdrawal) {
      setNotice('حداقل مبلغ برداشت ' + money(minimumWithdrawal) + ' تومان است.');
      return;
    }
    if (value > balance) {
      setNotice('مبلغ درخواست از موجودی آزمایشی بیشتر است.');
      return;
    }
    if (!/^IR[0-9]{24}$/.test(normalizedSheba)) {
      setNotice('برای تست، شماره شبای ۲۶ کاراکتری با IR وارد کنید.');
      return;
    }
    setBalance(v => v - value);
    addTransaction({ title: 'درخواست برداشت آزمایشی', detail: 'شبای آزمایشی ' + normalizedSheba.slice(0, 6) + '…' + normalizedSheba.slice(-4), amount: value, kind: 'debit', status: 'در انتظار' });
    setNotice('درخواست برداشت فقط به‌صورت آزمایشی ثبت شد؛ هیچ واریزی انجام نمی‌شود.');
    setTab('transactions');
  };

  const tabs: { id: WalletTab; label: string; icon: typeof Wallet }[] = [
    { id: 'home', label: 'کیف پول', icon: Wallet },
    { id: 'gifts', label: 'پاکت هدیه', icon: Gift },
    { id: 'charge', label: 'شارژ کیف پول', icon: PlusCircle },
    { id: 'withdraw', label: 'برداشت وجه', icon: ArrowDownToLine },
    { id: 'transactions', label: 'تراکنش‌ها', icon: History },
  ];

  return (
    <div dir="rtl" className="mx-auto w-full max-w-3xl space-y-4 pb-4">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-900 p-5 text-white shadow-xl shadow-teal-900/15 sm:p-7">
        <div className="pointer-events-none absolute -left-12 -top-14 h-44 w-44 rounded-full border-[24px] border-white/10" />
        <div className="pointer-events-none absolute -bottom-16 right-1/3 h-44 w-44 rounded-full bg-cyan-300/10 blur-2xl" />
        <div className="relative flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-bold">
            <Wallet className="h-4 w-4" /> کیف پول صدرا گشت
          </div>
          <span className="rounded-full border border-amber-200/50 bg-amber-300/20 px-3 py-1 text-[10px] font-black text-amber-50">حالت آزمایشی</span>
        </div>
        <div className="relative mt-7">
          <p className="text-xs font-bold text-teal-50/90">موجودی نمایشی شما</p>
          <div className="mt-2 flex items-end gap-2">
            <strong className="text-4xl font-black tracking-tight sm:text-5xl">{money(balance)}</strong>
            <span className="pb-1 text-sm font-bold text-teal-50">تومان</span>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-teal-50/90"><ShieldCheck className="h-4 w-4" /> محیط تست؛ این موجودی ارزش مالی واقعی ندارد.</p>
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/15 bg-white/10 p-3">
            <p className="text-[10px] text-teal-50/80">مجموع شارژ و هدیه</p>
            <p className="mt-1 text-lg font-black">{money(totalIn)} <span className="text-[10px]">تومان</span></p>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-3">
            <p className="text-[10px] text-teal-50/80">درخواست برداشت</p>
            <p className="mt-1 text-lg font-black">{money(totalOut)} <span className="text-[10px]">تومان</span></p>
          </div>
        </div>
      </section>

      {showInfo && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-6 text-amber-900">
          <Info className="mt-1 h-4 w-4 shrink-0" />
          <div className="flex-1">این نسخه فقط برای آزمایش ظاهر و مسیرهای پرداخت است. درگاه واقعی، حساب بانکی، ذخیره امن تراکنش و واریز وجه هنوز متصل نیست.</div>
          <button type="button" onClick={() => setShowInfo(false)} aria-label="بستن توضیح" className="rounded-lg p-1 text-amber-800">×</button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tabs.map(item => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button key={item.id} type="button" onClick={() => { setTab(item.id); setNotice(''); setPaymentStage('form'); }}
              className={`flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center transition ${active ? 'border-teal-600 bg-teal-50 text-teal-800 shadow-sm dark:bg-teal-950/40 dark:text-teal-200' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'}`}>
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${active ? 'bg-teal-700 text-white' : 'bg-slate-100 text-teal-700 dark:bg-slate-800 dark:text-teal-300'}`}><Icon className="h-5 w-5" /></span>
              <span className="text-[11px] font-extrabold">{item.label}</span>
            </button>
          );
        })}
      </div>

      {notice && <div role="status" className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-3 text-xs font-bold leading-6 text-teal-900">{notice}</div>}

      {tab === 'home' && (
        <div className="space-y-3">
          <button type="button" onClick={() => setTab('gifts')} className="group relative block w-full overflow-hidden rounded-[1.8rem] border border-rose-200 bg-gradient-to-l from-rose-50 via-white to-amber-50 p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-rose-900/60 dark:from-rose-950/30 dark:via-slate-900 dark:to-amber-950/20 sm:p-5">
            <div className="absolute -left-8 -top-8 h-28 w-28 rounded-full bg-rose-200/50 blur-2xl dark:bg-rose-500/10" />
            <div className="relative flex items-center gap-4">
              <div className="relative grid h-24 w-28 shrink-0 place-items-center">
                <div className="absolute bottom-2 h-14 w-24 rounded-xl border border-rose-300 bg-gradient-to-br from-rose-500 via-rose-600 to-orange-500 shadow-lg shadow-rose-500/25" />
                <div className="absolute bottom-2 h-14 w-24 overflow-hidden rounded-xl">
                  <div className="absolute inset-x-0 top-0 h-8 origin-top bg-gradient-to-br from-orange-300 to-rose-400 [clip-path:polygon(0_0,100%_0,50%_100%)]" />
                  <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-rose-800/25 to-transparent" />
                </div>
                <div className="absolute bottom-7 z-10 grid h-9 w-9 place-items-center rounded-full border-2 border-amber-100 bg-gradient-to-br from-amber-300 to-yellow-500 text-rose-800 shadow-md"><Gift className="h-5 w-5" /></div>
                <Sparkles className="absolute right-0 top-1 h-5 w-5 text-amber-500" />
                <Sparkles className="absolute left-1 top-4 h-4 w-4 text-rose-400" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-1 text-[9px] font-black text-rose-700 dark:bg-rose-900/50 dark:text-rose-200">هدیه ویژه صدرا گشت</span>
                <h2 className="mt-2 text-base font-black text-slate-900 dark:text-white">یک هدیه ویژه برای شما!</h2>
                <p className="mt-1 text-xs leading-6 text-slate-600 dark:text-slate-300">این پاکت، هدیه اعتباری شماست؛ ادمین آن را برایتان می‌فرستد و با بازکردنش هدیه به کیف پول اضافه می‌شود.</p>
                <span className="mt-2 inline-flex items-center gap-1 text-xs font-black text-rose-700 dark:text-rose-300">{giftOpened ? 'هدیه دریافت شد' : 'مشاهده پاکت هدیه ویژه زائر'} <Sparkles className="h-3.5 w-3.5" /></span>
              </div>
            </div>
          </button>
          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
            <h2 className="text-sm font-black">دسترسی سریع</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setTab('charge')} className="flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-3 py-3 text-xs font-black text-white"><PlusCircle className="h-4 w-4" /> شارژ آزمایشی</button>
              <button type="button" onClick={() => setTab('withdraw')} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-3 text-xs font-black text-slate-700 dark:border-slate-700 dark:text-slate-200"><ArrowDownToLine className="h-4 w-4" /> درخواست برداشت</button>
            </div>
            <p className="mt-3 text-[10px] leading-5 text-slate-500">حداقل برداشت در نسخه نهایی: ۲۰٬۰۰۰ تومان. ثبت درخواست این نسخه فقط نمایشی است.</p>
          </section>
        </div>
      )}

      {tab === 'gifts' && (
        <section className="relative overflow-hidden rounded-[2rem] border border-rose-200 bg-gradient-to-br from-rose-50 via-white to-amber-50 p-5 shadow-sm dark:border-rose-900/60 dark:from-rose-950/30 dark:via-slate-900 dark:to-amber-950/20 sm:p-7">
          <div className="absolute -left-12 -top-12 h-40 w-40 rounded-full bg-rose-200/50 blur-3xl dark:bg-rose-500/10" />
          <div className="relative text-center">
            <span className="inline-flex rounded-full bg-rose-100 px-3 py-1 text-[10px] font-black text-rose-700 dark:bg-rose-900/50 dark:text-rose-200">پاکت هدیه ویژه زائران صدرا گشت</span>
            <h2 className="mt-3 text-xl font-black text-slate-900 dark:text-white">یک هدیه ویژه برای شما!</h2>
            <p className="mt-2 text-xs leading-6 text-slate-600 dark:text-slate-300">با مهر و همراهی صدرا گشت گیتی</p>
            <div className="relative mx-auto mt-7 h-48 w-64 max-w-full">
              <div className="absolute inset-x-3 bottom-2 h-32 rounded-2xl border border-rose-300 bg-gradient-to-br from-rose-500 via-rose-600 to-orange-500 shadow-2xl shadow-rose-600/25" />
              <div className="absolute inset-x-3 bottom-2 h-32 overflow-hidden rounded-2xl">
                <div className="absolute inset-x-0 top-0 h-24 origin-top bg-gradient-to-br from-orange-300 via-rose-300 to-rose-400 [clip-path:polygon(0_0,100%_0,50%_100%)]" />
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-rose-950/20 to-transparent" />
              </div>
              <div className="absolute bottom-14 left-1/2 z-10 grid h-16 w-16 -translate-x-1/2 place-items-center rounded-full border-[5px] border-amber-100 bg-gradient-to-br from-amber-300 to-yellow-500 text-rose-800 shadow-xl"><Gift className="h-8 w-8" /></div>
              <Sparkles className="absolute right-0 top-2 h-7 w-7 text-amber-500" />
              <Sparkles className="absolute left-0 top-9 h-5 w-5 text-rose-400" />
              <Sparkles className="absolute bottom-0 right-5 h-4 w-4 text-orange-400" />
            </div>
            <div className="relative mx-auto mt-4 max-w-sm rounded-2xl border border-rose-100 bg-white/90 p-4 shadow-sm dark:border-rose-900 dark:bg-slate-800/90">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">نمونه پاکت هدیه اعتباری (آزمایشی)</p>
              <p className="mt-1 text-3xl font-black text-rose-700 dark:text-rose-300">۱۵٬۰۰۰ <span className="text-sm">تومان</span></p>
              <button type="button" disabled={giftOpened} onClick={openGift} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-rose-600 to-orange-500 px-4 py-3.5 text-sm font-black text-white shadow-lg shadow-rose-600/20 disabled:opacity-50">
                <Sparkles className="h-4 w-4" /> {giftOpened ? 'این پاکت قبلاً باز شده' : 'باز کردن و دریافت هدیه'}
              </button>
              {giftOpened && <p className="mt-3 text-xs font-black text-emerald-700 dark:text-emerald-300">🎉 تبریک! اعتبار آزمایشی به موجودی نمایشی اضافه شد.</p>}
            </div>
            <div className="mx-auto mt-5 max-w-sm rounded-2xl border border-amber-200 bg-amber-50 p-3 text-right dark:border-amber-900 dark:bg-amber-950/20"><p className="text-xs font-black text-amber-900 dark:text-amber-200">این پاکت چیست؟</p><p className="mt-1 text-[11px] leading-6 text-amber-900/90 dark:text-amber-100/80">پاکت هدیه یعنی اعتبار یا هدیه‌ای که صدرا گشت برای شما می‌فرستد. پاکت را باز می‌کنید، پیام هدیه را می‌بینید و مبلغ آن به موجودی کیف پولتان اضافه می‌شود.</p><p className="mt-2 text-[10px] font-bold text-amber-800 dark:text-amber-200">فعلاً این نمونه آزمایشی است؛ پس از اتصال API، پاکت‌های واقعی ادمین همین‌جا نمایش داده می‌شوند.</p></div>
          </div>
        </section>
      )}

      {tab === 'charge' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-5">
          <div className="flex items-center gap-2"><CreditCard className="h-5 w-5 text-teal-700" /><h2 className="text-sm font-black">شارژ کیف پول</h2></div>
          {paymentStage === 'form' ? (
            <>
              <label className="mt-5 block text-xs font-bold text-slate-600 dark:text-slate-300">مبلغ شارژ (تومان)</label>
              <input inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value.replace(/[^0-9۰-۹]/g, ''))} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-lg font-black text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
              <div className="mt-2 grid grid-cols-3 gap-2">
                {['20000','50000','100000'].map(v => <button key={v} type="button" onClick={() => setAmount(v)} className="rounded-xl border border-slate-200 px-2 py-2 text-xs font-bold text-slate-700 hover:border-teal-400 dark:border-slate-700 dark:text-slate-200">{money(Number(v))} تومان</button>)}
              </div>
              <label className="mt-5 block text-xs font-bold text-slate-600 dark:text-slate-300">بانک صادرکننده کارت</label>
              <select value={bank} onChange={e => setBank(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm font-bold dark:border-slate-700 dark:bg-slate-800">
                <option>شبکه شتاب – همه بانک‌ها</option><option>بانک ملی ایران</option><option>بانک ملت</option><option>سایر بانک‌های عضو شتاب</option>
              </select>
              <button type="button" onClick={startPayment} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3.5 text-sm font-black text-white shadow-md"><LockKeyhole className="h-4 w-4" /> ادامه به درگاه آزمایشی</button>
              <p className="mt-3 text-center text-[10px] leading-5 text-slate-500">درگاه واقعی بانک ملی، ملت یا پرداخت‌یار هنوز به سرور متصل نشده است.</p>
            </>
          ) : (
            <div className="mt-4 rounded-2xl border border-teal-200 bg-teal-50 p-4 dark:border-teal-900 dark:bg-teal-950/30">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-teal-700 shadow-sm dark:bg-slate-800"><Banknote className="h-7 w-7" /></div>
              <h3 className="mt-3 text-center text-base font-black">شبیه‌ساز درگاه بانکی</h3>
              <p className="mt-1 text-center text-xs text-slate-600 dark:text-slate-300">{bank}</p>
              <p className="mt-3 text-center text-2xl font-black text-teal-800 dark:text-teal-200">{money(parseToman(amount))} تومان</p>
              <div className="mt-4 rounded-xl bg-white p-3 text-[11px] leading-6 text-slate-600 dark:bg-slate-900 dark:text-slate-300">در این صفحه هیچ اطلاعات کارت بانکی وارد نکنید. برای آزمایش فقط یکی از نتیجه‌های ساختگی زیر را انتخاب کنید.</div>
              <button type="button" onClick={() => finishDemoPayment(true)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-xs font-black text-white"><CheckCircle2 className="h-4 w-4" /> شبیه‌سازی پرداخت موفق</button>
              <button type="button" onClick={() => finishDemoPayment(false)} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-3 text-xs font-black text-rose-700 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-300"><XCircle className="h-4 w-4" /> شبیه‌سازی انصراف / خطا</button>
            </div>
          )}
        </section>
      )}

      {tab === 'withdraw' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-5">
          <div className="flex items-center gap-2"><ArrowDownToLine className="h-5 w-5 text-teal-700" /><h2 className="text-sm font-black">برداشت وجه</h2></div>
          <div className="mt-4 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800"><p className="text-[10px] text-slate-500">موجودی قابل برداشت آزمایشی</p><p className="mt-1 text-xl font-black">{money(balance)} تومان</p><p className="mt-1 text-[10px] text-slate-500">حداقل درخواست: {money(minimumWithdrawal)} تومان</p></div>
          <label className="mt-4 block text-xs font-bold">مبلغ درخواست (تومان)</label>
          <input inputMode="numeric" value={withdrawAmount} onChange={e => setWithdrawAmount(e.target.value.replace(/[^0-9۰-۹]/g, ''))} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-black dark:border-slate-700 dark:bg-slate-800" />
          <label className="mt-4 block text-xs font-bold">شماره شبا برای آزمایش</label>
          <input dir="ltr" value={sheba} onChange={e => setSheba(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0,26))} placeholder="IR000000000000000000000000" className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-sm font-bold tracking-wider dark:border-slate-700 dark:bg-slate-800" />
          <button type="button" disabled={balance < minimumWithdrawal} onClick={requestDemoWithdrawal} className="mt-4 w-full rounded-xl bg-teal-700 px-4 py-3.5 text-xs font-black text-white disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700">ثبت درخواست برداشت آزمایشی</button>
          <p className="mt-3 text-[10px] leading-5 text-slate-500">در نسخه واقعی، مالکیت شبا بررسی و درخواست پس از تأیید مدیر یا اتصال سرویس پرداخت انجام می‌شود. این نسخه هیچ وجهی واریز نمی‌کند.</p>
        </section>
      )}

      {tab === 'transactions' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-5">
          <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><History className="h-5 w-5 text-teal-700" /><h2 className="text-sm font-black">تراکنش‌های آزمایشی</h2></div><span className="text-[10px] text-slate-500">{money(transactions.length)} مورد</span></div>
          {transactions.length === 0 ? (
            <div className="py-10 text-center"><Clock3 className="mx-auto h-9 w-9 text-slate-300" /><p className="mt-3 text-xs font-bold text-slate-500">هنوز تراکنشی برای آزمایش ثبت نشده است.</p></div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {transactions.map(tx => <div key={tx.id} className="flex items-center gap-3 py-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tx.kind === 'credit' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'}`}>{tx.kind === 'credit' ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpLeft className="h-5 w-5" />}</span>
                <div className="min-w-0 flex-1"><p className="text-xs font-black">{tx.title}</p><p className="mt-1 truncate text-[10px] text-slate-500">{tx.detail} · {tx.createdAt}</p><p className="mt-1 text-[10px] text-slate-500">{tx.status}</p></div>
                <strong className={`shrink-0 text-xs font-black ${tx.kind === 'credit' ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>{tx.kind === 'credit' ? '+' : '−'}{money(tx.amount)} <span className="text-[9px]">تومان</span></strong>
              </div>)}
            </div>
          )}
        </section>
      )}

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-[10px] leading-5 text-slate-500 dark:border-slate-700 dark:bg-slate-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
        <p>اطلاعات این محیط فقط تا زمان بازبودن همین صفحه در حافظه موقت مرورگر نگهداری می‌شود و به سرور یا حساب بانکی ارسال نمی‌شود.</p>
      </div>
    </div>
  );
}
