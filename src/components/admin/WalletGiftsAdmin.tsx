import { useState } from 'react';
import { Gift, Sparkles, Users, UserRound, Send, Eye, ShieldCheck } from 'lucide-react';

type Audience = 'all' | 'caravan' | 'single';
type GiftDraft = { title: string; message: string; amount: number; audience: Audience; groupNumber: string; pilgrimCode: string };

const money = (value: number) => new Intl.NumberFormat('fa-IR').format(value);

export function WalletGiftsAdmin() {
  const [title, setTitle] = useState('هدیه ویژه صدرا گشت');
  const [message, setMessage] = useState('با مهر و همراهی صدرا گشت گیتی؛ این هدیه تقدیم شماست.');
  const [amount, setAmount] = useState('15000');
  const [audience, setAudience] = useState<Audience>('all');
  const [groupNumber, setGroupNumber] = useState('');
  const [pilgrimCode, setPilgrimCode] = useState('');
  const [draft, setDraft] = useState<GiftDraft | null>(null);
  const [notice, setNotice] = useState('');

  const preview = () => {
    const value = Number(amount.replace(/[^0-9۰-۹]/g, '').replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))));
    if (!Number.isSafeInteger(value) || value < 1000 || value > 50000000) { setNotice('مبلغ هدیه باید بین ۱٬۰۰۰ تا ۵۰٬۰۰۰٬۰۰۰ تومان باشد.'); return; }
    if (audience === 'caravan' && !groupNumber.trim()) { setNotice('شماره کاروان را وارد کنید.'); return; }
    if (audience === 'single' && !/^\d{10}$/.test(pilgrimCode.replace(/\D/g, ''))) { setNotice('کد ملی زائر باید ۱۰ رقم باشد.'); return; }
    setDraft({ title: title.trim() || 'هدیه صدرا گشت', message: message.trim(), amount: value, audience, groupNumber: groupNumber.trim(), pilgrimCode: pilgrimCode.replace(/\D/g, '') });
    setNotice('پیش‌نمایش آزمایشی آماده شد. هنوز برای هیچ زائری ارسال نشده است.');
  };

  return <div dir="rtl" className="space-y-4">
    <section className="rounded-3xl border border-rose-200 bg-gradient-to-l from-rose-50 via-white to-amber-50 p-4 shadow-sm dark:border-rose-900/50 dark:from-rose-950/30 dark:via-slate-900 dark:to-amber-950/20 sm:p-5">
      <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-lg"><Gift className="h-6 w-6" /></span><div><h2 className="text-sm font-black">مدیریت پاکت هدیه زائران</h2><p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">ارسال هدیه اعتباری به شکل پاکت قابل بازکردن در کیف پول زائر</p></div></div>
      <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-6 text-amber-900"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /><span>حالت آزمایشی: این بخش فعلاً فقط پیش‌نمایش می‌سازد. ارسال واقعی، افزایش موجودی و ثبت تراکنش تا آماده‌شدن API امن کیف پول غیرفعال است.</span></div>
    </section>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <h3 className="text-xs font-black">ساخت پاکت هدیه</h3>
        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">عنوان هدیه</label>
        <input value={title} onChange={e=>setTitle(e.target.value.slice(0,60))} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800" />
        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">پیام همراه هدیه</label>
        <textarea value={message} onChange={e=>setMessage(e.target.value.slice(0,240))} rows={3} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 dark:border-slate-700 dark:bg-slate-800" />
        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">مبلغ هدیه (تومان)</label>
        <input inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value.replace(/[^0-9۰-۹]/g,''))} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-lg font-black dark:border-slate-700 dark:bg-slate-800" />
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={()=>setAmount('10000')} className="rounded-xl border border-slate-200 p-2 text-[10px] font-bold dark:border-slate-700">۱۰ هزار</button>
          <button type="button" onClick={()=>setAmount('15000')} className="rounded-xl border border-slate-200 p-2 text-[10px] font-bold dark:border-slate-700">۱۵ هزار</button>
          <button type="button" onClick={()=>setAmount('50000')} className="rounded-xl border border-slate-200 p-2 text-[10px] font-bold dark:border-slate-700">۵۰ هزار</button>
        </div>
        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">گیرندگان</label>
        <div className="grid grid-cols-3 gap-2">
          {([{id:'all',label:'همه زائران',icon:Users},{id:'caravan',label:'یک کاروان',icon:UserRound},{id:'single',label:'یک زائر',icon:UserRound}] as const).map(item=>{const Icon=item.icon;return <button key={item.id} type="button" onClick={()=>setAudience(item.id)} className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[10px] font-bold ${audience===item.id?'border-rose-400 bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-200':'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}><Icon className="h-4 w-4"/>{item.label}</button>})}
        </div>
        {audience==='caravan' && <input value={groupNumber} onChange={e=>setGroupNumber(e.target.value)} placeholder="شماره کاروان" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800" />}
        {audience==='single' && <input inputMode="numeric" maxLength={10} value={pilgrimCode} onChange={e=>setPilgrimCode(e.target.value.replace(/\D/g,'').slice(0,10))} placeholder="کد ملی زائر (فقط برای پیش‌نمایش)" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800" />}
        <button type="button" onClick={preview} className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-xs font-black text-white"><Eye className="h-4 w-4"/> ساخت پیش‌نمایش پاکت</button>
        {notice && <p role="status" className="rounded-xl bg-slate-50 p-3 text-[11px] leading-6 text-slate-700 dark:bg-slate-800 dark:text-slate-200">{notice}</p>}
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <h3 className="text-xs font-black">پیش‌نمایش پاکت هدیه زائر</h3><p className="mt-1 text-[11px] leading-5 text-slate-500">زائر این پاکت را در کیف پول می‌بیند، باز می‌کند و پیام و مبلغ هدیه را مشاهده می‌کند.</p>
        {draft ? <div className="mt-4 overflow-hidden rounded-[1.7rem] border border-rose-200 bg-gradient-to-br from-rose-50 via-white to-amber-50 p-4 text-center dark:border-rose-900 dark:from-rose-950/30 dark:via-slate-900 dark:to-amber-950/20">
          <span className="inline-flex rounded-full bg-rose-100 px-3 py-1 text-[9px] font-black text-rose-700 dark:bg-rose-900/50 dark:text-rose-200">هدیه ویژه صدرا گشت</span>
          <div className="relative mx-auto mt-5 h-36 w-52">
            <div className="absolute inset-x-2 bottom-1 h-24 rounded-xl border border-rose-300 bg-gradient-to-br from-rose-500 to-orange-500 shadow-xl"/>
            <div className="absolute inset-x-2 bottom-1 h-24 overflow-hidden rounded-xl"><div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-br from-orange-300 to-rose-300 [clip-path:polygon(0_0,100%_0,50%_100%)]"/></div>
            <div className="absolute bottom-10 left-1/2 z-10 grid h-12 w-12 -translate-x-1/2 place-items-center rounded-full border-4 border-amber-100 bg-gradient-to-br from-amber-300 to-yellow-500 text-rose-800"><Gift className="h-6 w-6"/></div>
            <Sparkles className="absolute right-0 top-0 h-5 w-5 text-amber-500"/><Sparkles className="absolute left-0 top-5 h-4 w-4 text-rose-400"/>
          </div>
          <h4 className="mt-2 text-base font-black text-slate-900 dark:text-white">{draft.title}</h4>
          <p className="mt-1 text-xs leading-6 text-slate-600 dark:text-slate-300">{draft.message}</p>
          <p className="mt-3 text-3xl font-black text-rose-700 dark:text-rose-300">{money(draft.amount)} <span className="text-xs">تومان</span></p>
          <div className="mt-3 rounded-xl bg-white/80 p-2 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{draft.audience==='all'?'همه زائران':draft.audience==='caravan'?'کاروان '+draft.groupNumber:'زائر با کد ملی '+draft.pilgrimCode}</div>
          <p className="mt-3 text-[10px] font-black text-amber-700 dark:text-amber-300">پیش‌نمایش · ارسال نشده</p>
        </div> : <div className="grid min-h-64 place-items-center rounded-2xl border border-dashed border-slate-300 text-center dark:border-slate-700"><div><Gift className="mx-auto h-10 w-10 text-rose-300"/><p className="mt-3 text-xs font-bold text-slate-500">مقادیر هدیه را وارد کنید تا کارت نمایش داده شود.</p></div></div>}
      </section>
    </div>
  </div>;
}
