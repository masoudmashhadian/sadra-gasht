import { useEffect, useRef, useState } from 'react';
import { sendJsonWithRetry, TransferError } from '../../lib/transfer';
import { announcementsApiUrl } from '@/src/utils/api';
import { Camera, Trash2, RefreshCw, X, Images } from 'lucide-react';

const API = announcementsApiUrl('/api');
type Story = { id: string; title: string; images?: string[]; image?: string; imageCount?: number; createdAt: string };
const MAX_IMAGES = 6;
const MAX_IMAGE_CHARS = 40000;
const TARGET_IMAGE_CHARS = 26000; // Keep each request small enough for unstable mobile connections.
const REQUEST_TIMEOUT_MS = 60000;

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof TransferError) {
    return error.kind === 'stall'
      ? 'ارسال عکس‌ها به‌خاطر اینترنت ضعیف متوقف شد؛ عکس‌ها حفظ شده‌اند. اینترنت را بررسی کنید و دوباره «انتشار» را بزنید.'
      : 'ارتباط با سرور برقرار نشد؛ عکس‌ها حفظ شده‌اند. اینترنت را بررسی کنید و دوباره «انتشار» را بزنید.';
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return 'پاسخ سرور نرسید؛ اینترنت را بررسی کنید و دوباره تلاش کنید.';
  }
  return error instanceof Error ? error.message : fallback;
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('فقط فایل تصویری انتخاب کنید.'));
    if (file.size > 25 * 1024 * 1024) return reject(new Error('حجم هر عکس قبل از فشرده‌سازی باید کمتر از ۲۵ مگابایت باشد.'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن عکس انجام نشد.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('تصویر قابل خواندن نیست.'));
      img.onload = () => {
        const scale = Math.min(1, 600 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('فشرده‌سازی عکس در این دستگاه پشتیبانی نمی‌شود.'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        // Try quality first; if the photo is still above the target, shrink the dimensions and retry.
        const encode = (quality: number): string => canvas.toDataURL('image/webp', quality);
        let data = encode(0.72);
        for (let quality = 0.64; data.length > TARGET_IMAGE_CHARS && quality >= 0.45; quality -= 0.08) data = encode(quality);
        for (let step = 0; data.length > TARGET_IMAGE_CHARS && step < 8 && canvas.width > 360; step++) {
          const w = Math.round(canvas.width * 0.85), h = Math.round(canvas.height * 0.85);
          const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
          const tctx = tmp.getContext('2d'); if (!tctx) break;
          tctx.drawImage(canvas, 0, 0, w, h);
          canvas.width = w; canvas.height = h; ctx.drawImage(tmp, 0, 0);
          data = encode(0.55);
        }
        if (!data.startsWith('data:image/webp')) return reject(new Error('این دستگاه از فشرده‌سازی WebP پشتیبانی نمی‌کند؛ مرورگر دیگری امتحان کنید.'));
        if (data.length > MAX_IMAGE_CHARS) return reject(new Error('حجم عکس پس از فشرده‌سازی هنوز زیاد است؛ عکس دیگری انتخاب کنید.'));
        resolve(data);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function storyImages(story: Story): string[] {
  if (Array.isArray(story.images) && story.images.length) return story.images;
  return story.image ? [story.image] : [];
}

export function StoriesAdmin({ token, onToast }: { token: string; onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void }) {
  const [items, setItems] = useState<Story[]>([]);
  const [pendingItems, setPendingItems] = useState<Story[]>([]);
  const [title, setTitle] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [loading, setLoading] = useState(false);

  const requestError = (status: number, message: string) => {
    if (status === 401) return 'نشست پنل منقضی یا نامعتبر است؛ از پنل خارج شوید و دوباره وارد شوید.';
    if (status === 403) return 'این عملیات فقط برای سوپر ادمین مجاز است.';
    if (status === 503) return 'سرور احراز هویت در دسترس نیست؛ چند لحظه بعد دوباره تلاش کنید.';
    return message;
  };

  const load = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const r = await fetchWithTimeout(API + '/admin/stories', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(requestError(r.status, d.error || 'دریافت استوری‌ها ناموفق بود.'));
      setItems(Array.isArray(d.stories) ? d.stories : []);
      setPendingItems(Array.isArray(d.pendingStories) ? d.pendingStories : []);
    } catch (e) {
      onToast(errorMessage(e, 'خطا در دریافت استوری‌ها'), 'warn');
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); const timer = window.setInterval(() => { void load(); }, 15000); return () => window.clearInterval(timer); }, [token]);

  const choose = async (files: FileList | null) => {
    if (!files?.length) return;
    const available = MAX_IMAGES - images.length;
    const selected = Array.from(files).slice(0, available);
    if (selected.length < files.length) onToast('حداکثر ۶ عکس برای هر استوری می‌توانید انتخاب کنید.', 'warn');
    if (!selected.length) return;
    setBusy(true);
    setBusyLabel('در حال آماده‌سازی عکس‌ها...');
    try {
      // One bad photo must not discard the others: keep every photo that compresses, report the rest.
      const results = await Promise.allSettled(selected.map(compressImage));
      const ready = results.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
      const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (failed) onToast((ready.length ? 'برخی عکس‌ها اضافه نشدند: ' : '') + (failed.reason instanceof Error ? failed.reason.message : 'آماده‌سازی عکس ناموفق بود.'), 'warn');
      if (ready.length) setImages(current => [...current, ...ready].slice(0, MAX_IMAGES));
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'آماده‌سازی عکس‌ها ناموفق بود.', 'warn');
    } finally { setBusy(false); setBusyLabel(''); }
  };

  // Photos already accepted by the server for the current upload, so a retry only re-sends what is missing.
  const staged = useRef<{ id: string; sent: (string | undefined)[] } | null>(null);
  const toFa = (n: number) => n.toLocaleString('fa-IR');

  const publish = async () => {
    if (!images.length || busy) return;
    setBusy(true);
    try {
      for (let round = 0; round < 2; round++) {
        if (!staged.current) staged.current = { id: crypto.randomUUID(), sent: [] };
        const session = staged.current;
        for (let i = 0; i < images.length; i++) {
          if (session.sent[i] === images[i]) continue;
          const label = 'ارسال عکس ' + toFa(i + 1) + ' از ' + toFa(images.length);
          setBusyLabel(label + '...');
          const r = await sendJsonWithRetry(API + '/admin/stories/stage', 'POST', token, { uploadId: session.id, index: i, image: images[i] }, {
            stallMs: 120000, attempts: 8, backoffMs: 3000,
            onProgress: pct => setBusyLabel(label + ' (' + toFa(pct) + '٪)'),
            onUploadComplete: () => setBusyLabel(label + ' (۱۰۰٪؛ عکس ارسال شد، در انتظار تأیید سرور...)'),
            onRetry: n => setBusyLabel(label + ' — اینترنت کند است؛ تلاش مجدد ' + toFa(n) + ' از ۸...'),
          });
          if (r.status < 200 || r.status >= 300) throw new Error(requestError(r.status, r.data?.error || 'ارسال عکس ' + toFa(i + 1) + ' ناموفق بود.'));
          session.sent[i] = images[i];
        }
        setBusyLabel('در حال نهایی‌کردن استوری...');
        const r = await sendJsonWithRetry(API + '/admin/stories', 'POST', token, { title: title.trim() || 'استوری صدرا گشت', uploadId: session.id, count: images.length }, {
          stallMs: 45000, attempts: 3, backoffMs: 2000,
          onRetry: n => setBusyLabel('اینترنت کند است؛ تلاش مجدد ' + toFa(n) + ' از ۳...'),
        });
        if (r.status === 409 && r.data?.code === 'stage_missing' && round === 0) { staged.current = null; continue; }
        if (r.status < 200 || r.status >= 300) throw new Error(requestError(r.status, r.data?.error || 'انتشار استوری ناموفق بود.'));
        const d = r.data || {};
        setItems(Array.isArray(d.stories) ? d.stories : d.story ? [d.story, ...items] : items);
        staged.current = null;
        setTitle('');
        setImages([]);
        onToast('استوری چندعکسی منتشر شد و پس از ۲۴ ساعت منقضی می‌شود.', 'ok');
        return;
      }
    } catch (e) {
      onToast(errorMessage(e, 'خطا در انتشار استوری'), 'warn');
    } finally { setBusy(false); setBusyLabel(''); }
  };

  const moderatePending = async (id: string, action: 'approve' | 'reject' | 'delete') => {
    if (busy) return;
    if (action === 'delete' && !window.confirm('این استوری در انتظار بررسی برای همیشه حذف شود؟')) return;
    setBusy(true);
    setBusyLabel(action === 'approve' ? 'در حال تأیید و انتشار...' : action === 'reject' ? 'در حال رد استوری...' : 'در حال حذف استوری...');
    try {
      const suffix = action === 'approve' ? '/approve' : action === 'reject' ? '/reject' : '';
      const url = API + '/admin/stories/pending/' + encodeURIComponent(id) + suffix;
      const r = await fetchWithTimeout(url, { method: action === 'delete' ? 'DELETE' : 'POST', headers: { Authorization: 'Bearer ' + token } });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(requestError(r.status, d.error || 'مدیریت استوری ناموفق بود.'));
      setPendingItems(Array.isArray(d.pendingStories) ? d.pendingStories : pendingItems.filter(x => x.id !== id));
      if (action === 'approve' && d.story) setItems(current => [d.story, ...current].slice(0, 8));
      onToast(action === 'approve' ? 'استوری پس از تأیید منتشر شد.' : action === 'reject' ? 'استوری رد شد.' : 'استوری حذف شد.', 'ok');
    } catch (e) {
      onToast(errorMessage(e, 'خطا در بررسی استوری'), 'warn');
    } finally { setBusy(false); setBusyLabel(''); }
  };

  const remove = async (id: string) => {
    if (!window.confirm('این استوری و تمام عکس‌های داخل آن برای همیشه حذف شود؟')) return;
    setBusy(true);
    setBusyLabel('در حال حذف استوری...');
    try {
      const r = await fetchWithTimeout(API + '/admin/stories/' + encodeURIComponent(id), { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(requestError(r.status, d.error || 'حذف استوری ناموفق بود.'));
      setItems(Array.isArray(d.stories) ? d.stories : items.filter(x => x.id !== id));
      onToast('استوری و تمام عکس‌های آن حذف شد.', 'ok');
    } catch (e) {
      onToast(errorMessage(e, 'خطا در حذف استوری'), 'warn');
    } finally { setBusy(false); setBusyLabel(''); }
  };

  return <section className="space-y-3 rounded-2xl border border-fuchsia-200 bg-white p-4 dark:border-fuchsia-900 dark:bg-slate-900">
    <div className="flex items-center justify-between gap-2">
      <div><h2 className="text-sm font-black">مدیریت استوری‌ها</h2><p className="mt-1 text-xs leading-5 text-slate-500">استوری‌های ارسالی بدون کد ملی و اطلاعات شخصی به این صف می‌آیند؛ سوپر ادمین می‌تواند پس از بررسی تأیید یا حذف کند. فهرست هر ۱۵ ثانیه خودکار تازه می‌شود و استوری منتشرشده پس از ۲۴ ساعت منقضی می‌شود.</p></div>
      <button type="button" onClick={() => void load()} disabled={loading} className="rounded-lg border p-2" aria-label="بروزرسانی"><RefreshCw className="h-4 w-4" /></button>
    </div>
    <input value={title} onChange={e => setTitle(e.target.value)} maxLength={60} placeholder="عنوان استوری (اختیاری)" className="w-full rounded-xl border bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800" />
    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-fuchsia-400 p-4 text-sm font-bold text-fuchsia-800 dark:text-fuchsia-200">
      <Images className="h-5 w-5" /> انتخاب چند عکس از گالری یا دوربین
      <input type="file" accept="image/*" multiple className="hidden" disabled={busy || images.length >= MAX_IMAGES} onChange={e => { void choose(e.target.files); e.currentTarget.value = ''; }} />
    </label>
    {images.length > 0 && <div className="grid grid-cols-3 gap-2">{images.map((src, i) => <div key={i} className="relative overflow-hidden rounded-xl border">
      <img src={src} alt={'عکس ' + (i + 1)} className="aspect-[3/4] w-full object-cover" />
      <span className="absolute bottom-1 right-1 rounded-full bg-black/70 px-2 py-1 text-[10px] font-bold text-white">{i + 1}</span>
      <button type="button" onClick={() => setImages(v => v.filter((_, n) => n !== i))} aria-label="حذف عکس انتخاب‌شده" className="absolute left-1 top-1 rounded-full bg-rose-600 p-1.5 text-white"><X className="h-3 w-3" /></button>
    </div>)}</div>}
    <p className="text-[10px] text-slate-500">عکس‌ها به ترتیب انتخاب نمایش داده می‌شوند؛ می‌توانید قبل از انتشار هر عکس را جداگانه حذف کنید. حداکثر ۶ عکس.</p>
    <button type="button" disabled={!images.length || busy} onClick={() => void publish()} className="w-full rounded-xl bg-fuchsia-700 py-3 text-sm font-black text-white disabled:opacity-40">{busy ? (busyLabel || 'در حال انجام عملیات...') : 'انتشار استوری'}</button>
    <div className="flex items-center justify-between pt-3"><h3 className="text-xs font-black">صف بررسی استوری زائران</h3><span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">{pendingItems.length} در انتظار</span></div>
    {pendingItems.map(s => <article key={s.id} className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-2 dark:border-amber-900 dark:bg-slate-800">
      <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">{s.image ? <img src={s.image} alt={s.title} className="h-full w-full object-cover" /> : null}</div>
      <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{s.title || 'استوری زائر'}</p><p className="mt-1 text-[10px] text-slate-600 dark:text-slate-300">ارسال ناشناس از اپ زائر</p><p className="text-[10px] text-slate-500">{s.createdAt ? new Date(s.createdAt).toLocaleString('fa-IR') : ''} · {(s.imageCount || 1).toLocaleString('fa-IR')} عکس</p></div>
      <div className="flex shrink-0 flex-col gap-1"><button type="button" disabled={busy} onClick={() => void moderatePending(s.id, 'approve')} className="rounded-lg bg-emerald-600 px-2 py-2 text-[10px] font-bold text-white disabled:opacity-40">تأیید</button><button type="button" disabled={busy} onClick={() => void moderatePending(s.id, 'reject')} className="rounded-lg border border-amber-300 px-2 py-2 text-[10px] font-bold text-amber-800 disabled:opacity-40">رد</button><button type="button" disabled={busy} onClick={() => void moderatePending(s.id, 'delete')} className="rounded-lg border border-rose-300 px-2 py-2 text-[10px] font-bold text-rose-700 disabled:opacity-40">حذف</button></div>
    </article>)}
    {!pendingItems.length && <p className="text-center text-xs text-slate-500">استوری در انتظار بررسی وجود ندارد.</p>}
    <div className="flex items-center justify-between pt-2"><h3 className="text-xs font-black">استوری‌های منتشرشده</h3><span className="text-[10px] text-slate-500">{items.length} استوری</span></div>
    {items.map(s => { const pics = storyImages(s); return <article key={s.id} className="flex items-center gap-3 rounded-xl border p-2 dark:border-slate-700">
      <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg"><img src={pics[0]} alt={s.title} className="h-full w-full object-cover" />{(s.imageCount || pics.length) > 1 && <span className="absolute bottom-1 right-1 rounded-full bg-black/75 px-1.5 py-0.5 text-[10px] text-white">{s.imageCount || pics.length} عکس</span>}</div>
      <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{s.title}</p><p className="mt-1 text-[10px] text-slate-500">{new Date(s.createdAt).toLocaleString('fa-IR')}</p><p className="text-[10px] text-slate-500">انقضای خودکار پس از ۲۴ ساعت</p></div>
      <button type="button" disabled={busy} onClick={() => void remove(s.id)} className="flex shrink-0 items-center gap-1 rounded-lg border border-rose-300 px-2 py-2 text-[10px] font-bold text-rose-700 disabled:opacity-40"><Trash2 className="h-4 w-4" /> حذف استوری</button>
    </article>; })}
    {!items.length && <p className="text-center text-xs text-slate-500">{loading ? 'در حال دریافت استوری‌ها...' : 'هنوز استوری فعالی ثبت نشده است.'}</p>}
  </section>;
}
