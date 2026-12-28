import { useState } from 'react';
import { sendJsonWithRetry, TransferError } from '../../lib/transfer';
import { announcementsApiUrl } from '@/src/utils/api';
import { Camera, X, Send, Loader2 } from 'lucide-react';

const API = announcementsApiUrl('/api');
const MAX_IMAGES = 6;
const MAX_IMAGE_CHARS = 65000;
const TARGET_IMAGE_CHARS = 45000;
const UPLOAD_ATTEMPTS = 6;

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
  const scale = Math.min(1, 720 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('فشرده‌سازی عکس پشتیبانی نمی‌شود.');
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  let data = canvas.toDataURL('image/webp', 0.62);
  for (let q = 0.54; data.length > TARGET_IMAGE_CHARS && q >= 0.34; q -= 0.06) data = canvas.toDataURL('image/webp', q);
  for (let step = 0; data.length > TARGET_IMAGE_CHARS && step < 7 && canvas.width > 320; step++) {
    const w = Math.max(1, Math.round(canvas.width * 0.82)), h = Math.max(1, Math.round(canvas.height * 0.82));
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    const tctx = tmp.getContext('2d'); if (!tctx) break;
    tctx.drawImage(canvas, 0, 0, w, h);
    canvas.width = w; canvas.height = h;
    const resized = canvas.getContext('2d'); if (!resized) break;
    resized.drawImage(tmp, 0, 0); data = canvas.toDataURL('image/webp', 0.5);
  }
  if (!data.startsWith('data:image/webp') || data.length > MAX_IMAGE_CHARS) throw new Error('حجم عکس پس از فشرده‌سازی هنوز زیاد است؛ عکس دیگری انتخاب کنید.');
  return data;
}

export function PilgrimStoryComposer() {
  const [open, setOpen] = useState(false);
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
    if (!images.length) { setMessage('برای ارسال استوری، حداقل یک عکس انتخاب کنید.'); return; }
    setBusy(true); setMessage('در حال آماده‌سازی ارسال...');
    const uploadId = crypto.randomUUID();
    try {
      for (let i = 0; i < images.length; i++) {
        setMessage(`در حال ارسال عکس ${i + 1} از ${images.length}...`);
        const result = await sendJsonWithRetry(API + '/pilgrim/stories/stage', 'POST', '', { uploadId, index: i, image: images[i] }, {
          attempts: UPLOAD_ATTEMPTS, stallMs: 90000, backoffMs: 2500,
          onRetry: n => setMessage(`ارتباط ناپایدار است؛ تلاش دوباره برای عکس ${i + 1} (${n} از ۶)...`)
        });
        if (result.status < 200 || result.status >= 300) throw new Error(result.data?.error || `ارسال عکس ${i + 1} ناموفق بود (HTTP ${result.status}).`);
      }
      setMessage('عکس‌ها رسیدند؛ در حال ثبت در صف بررسی ادمین...');
      const result = await sendJsonWithRetry(API + '/pilgrim/stories', 'POST', '', { uploadId, count: images.length, title: title.trim() }, {
        attempts: UPLOAD_ATTEMPTS, stallMs: 60000, backoffMs: 1800,
        onRetry: n => setMessage(`در حال تلاش دوباره برای ثبت نهایی (${n})...`)
      });
      if (result.status < 200 || result.status >= 300) throw new Error(result.data?.error || `ثبت استوری ناموفق بود (HTTP ${result.status}).`);
      setMessage('استوری با موفقیت به صف بررسی ادمین ارسال شد. پس از تأیید منتشر می‌شود.');
      setImages([]); setTitle('');
    } catch (e) {
      if (e instanceof TransferError) {
        setMessage(e.kind === 'stall'
          ? 'ارسال به‌دلیل کندی اینترنت متوقف شد. عکس‌ها را نگه داشتم؛ دوباره تلاش کنید.'
          : 'ارتباط مرورگر با سرور برقرار نشد. اینترنت یا فیلترشکن را بررسی کنید و دوباره تلاش کنید.');
      } else setMessage(e instanceof Error ? e.message : 'ارسال استوری ناموفق بود.');
    } finally { setBusy(false); }
  };

  return <div dir="rtl">
    <button type="button" onClick={() => { setOpen(true); setMessage(''); }} className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-black text-amber-900 shadow-sm">
      <Camera className="h-4 w-4" /> ارسال استوری برای بررسی
    </button>
    {open && <div role="dialog" aria-modal="true" aria-label="افزودن استوری زائر" className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-3">
      <div className="max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl bg-white p-4 text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between"><h3 className="text-base font-black">ارسال استوری زائر</h3><button type="button" onClick={() => setOpen(false)} aria-label="بستن" className="rounded-full bg-slate-100 p-2"><X className="h-4 w-4" /></button></div>
        <input value={title} onChange={e => setTitle(e.target.value.slice(0,60))} placeholder="عنوان کوتاه (اختیاری)" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm" />
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-amber-400 bg-amber-50 p-4 text-sm font-bold text-amber-900"><Camera className="h-5 w-5" /> انتخاب عکس‌ها (حداکثر ۶ عکس)<input type="file" accept="image/*" multiple disabled={busy || images.length >= MAX_IMAGES} className="hidden" onChange={e => { void choose(e.target.files); e.currentTarget.value = ''; }} /></label>
        {images.length > 0 && <div className="grid grid-cols-3 gap-2">{images.map((src,i) => <div key={i} className="relative overflow-hidden rounded-lg"><img src={src} alt={'عکس '+(i+1)} className="aspect-[3/4] w-full object-cover" /><button type="button" onClick={() => setImages(v => v.filter((_,n) => n !== i))} aria-label="حذف عکس" className="absolute left-1 top-1 rounded-full bg-rose-600 p-1 text-white"><X className="h-3 w-3" /></button></div>)}</div>}
        
        {message && <p role="status" className="rounded-xl bg-slate-50 p-3 text-xs leading-6 text-slate-700">{message}</p>}
        <button type="button" disabled={busy || !images.length} onClick={() => void submit()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-3 text-sm font-black text-white disabled:opacity-50">{busy ? <><Loader2 className="h-4 w-4 animate-spin" /> در حال ارسال...</> : <><Send className="h-4 w-4" /> ارسال</>}</button>
      </div>
    </div>}
  </div>;
}
