import { useState } from 'react';
import { Camera, X, Send, Loader2 } from 'lucide-react';

const API = 'https://sadra-announcements.masoudcloud-ai.workers.dev/api';
const MAX_IMAGES = 6;
const MAX_IMAGE_CHARS = 220000;
const toEnglishDigits = (value: string) => value.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

async function toWebp(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('فقط فایل تصویری انتخاب کنید.');
  if (file.size > 25 * 1024 * 1024) throw new Error('حجم هر عکس باید کمتر از ۲۵ مگابایت باشد.');
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن عکس انجام نشد.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('تصویر قابل خواندن نیست.')); img.src = url;
  });
  const scale = Math.min(1, 1080 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('فشرده‌سازی عکس پشتیبانی نمی‌شود.');
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  let data = canvas.toDataURL('image/webp', 0.66);
  for (let q = 0.58; data.length > MAX_IMAGE_CHARS && q >= 0.38; q -= 0.07) data = canvas.toDataURL('image/webp', q);
  if (!data.startsWith('data:image/webp') || data.length > MAX_IMAGE_CHARS) throw new Error('حجم عکس زیاد است؛ عکس کوچک‌تری انتخاب کنید.');
  return data;
}

export function PilgrimStoryComposer() {
  const [open, setOpen] = useState(false);
  const [nationalCode, setNationalCode] = useState('');
  const [groupNumber, setGroupNumber] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [title, setTitle] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const choose = async (files: FileList | null) => {
    if (!files?.length) return;
    const remaining = MAX_IMAGES - images.length;
    const picked = Array.from(files).slice(0, remaining);
    if (files.length > remaining) setMessage('حداکثر ۶ عکس می‌توانید انتخاب کنید.');
    try {
      const converted = await Promise.all(picked.map(toWebp));
      setImages(current => [...current, ...converted].slice(0, MAX_IMAGES));
    } catch (e) { setMessage(e instanceof Error ? e.message : 'آماده‌سازی عکس ناموفق بود.'); }
  };

  const submit = async () => {
    if (busy) return;
    if (!/^\d{10}$/.test(toEnglishDigits(nationalCode).replace(/\D/g, '')) || !groupNumber.trim() || !departureDate.trim() || !images.length) {
      setMessage('کد ملی ۱۰ رقمی، شماره کاروان، تاریخ اعزام و حداقل یک عکس را وارد کنید.'); return;
    }
    setBusy(true); setMessage('در حال بررسی پرونده و ارسال عکس‌ها...');
    const uploadId = crypto.randomUUID();
    const identity = { nationalCode: nationalCode.replace(/\D/g, ''), groupNumber: groupNumber.trim(), departureDate: departureDate.trim() };
    try {
      for (let i = 0; i < images.length; i++) {
        const response = await fetch(API + '/pilgrim/stories/stage', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...identity, uploadId, index: i, image: images[i] })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'ارسال عکس ناموفق بود.');
      }
      const response = await fetch(API + '/pilgrim/stories', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...identity, uploadId, count: images.length, title: title.trim() })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'ارسال استوری ناموفق بود.');
      setMessage('استوری شما برای بررسی ادمین ارسال شد. پس از تأیید منتشر می‌شود.');
      setImages([]); setTitle(''); setNationalCode(''); setGroupNumber(''); setDepartureDate('');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'ارتباط با سرور برقرار نشد.'); }
    finally { setBusy(false); }
  };

  return <div dir="rtl">
    <button type="button" onClick={() => { setOpen(true); setMessage(''); }} className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-black text-amber-900 shadow-sm">
      <Camera className="h-4 w-4" /> افزودن استوری من
    </button>
    {open && <div role="dialog" aria-modal="true" aria-label="افزودن استوری زائر" className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-3">
      <div className="max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl bg-white p-4 text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between"><h3 className="text-base font-black">افزودن استوری زائر</h3><button type="button" onClick={() => setOpen(false)} aria-label="بستن" className="rounded-full bg-slate-100 p-2"><X className="h-4 w-4" /></button></div>
        <p className="text-xs leading-6 text-slate-600">ارسال فقط برای زائرانی فعال می‌شود که پرونده‌شان با اطلاعات واردشده در سامانه تطبیق داشته باشد. استوری پس از تأیید ادمین نمایش داده می‌شود.</p>
        <input inputMode="numeric" maxLength={10} value={nationalCode} onChange={e => setNationalCode(toEnglishDigits(e.target.value).replace(/\D/g, '').slice(0,10))} placeholder="کد ملی ۱۰ رقمی" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm" />
        <input value={groupNumber} onChange={e => setGroupNumber(e.target.value)} placeholder="شماره کاروان" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm" />
        <input value={departureDate} onChange={e => setDepartureDate(e.target.value)} placeholder="تاریخ اعزام (مانند ۱۴۰۵/۱۰/۰۵)" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm" />
        <input value={title} onChange={e => setTitle(e.target.value.slice(0,60))} placeholder="عنوان استوری (اختیاری)" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm" />
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-amber-400 bg-amber-50 p-4 text-sm font-bold text-amber-900"><Camera className="h-5 w-5" /> انتخاب عکس‌ها (حداکثر ۶ عکس)<input type="file" accept="image/*" multiple disabled={busy || images.length >= MAX_IMAGES} className="hidden" onChange={e => { void choose(e.target.files); e.currentTarget.value = ''; }} /></label>
        {images.length > 0 && <div className="grid grid-cols-3 gap-2">{images.map((src,i) => <div key={i} className="relative overflow-hidden rounded-lg"><img src={src} alt={'عکس '+(i+1)} className="aspect-[3/4] w-full object-cover" /><button type="button" onClick={() => setImages(v => v.filter((_,n) => n !== i))} className="absolute left-1 top-1 rounded-full bg-rose-600 p-1 text-white"><X className="h-3 w-3" /></button></div>)}</div>}
        {message && <p role="status" className="rounded-xl bg-slate-50 p-3 text-xs leading-6 text-slate-700">{message}</p>}
        <button type="button" disabled={busy || !images.length} onClick={() => void submit()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-3 text-sm font-black text-white disabled:opacity-50">{busy ? <><Loader2 className="h-4 w-4 animate-spin" /> در حال ارسال...</> : <><Send className="h-4 w-4" /> ارسال برای تأیید ادمین</>}</button>
      </div>
    </div>}
  </div>;
}
