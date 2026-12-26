import { useCallback, useEffect, useState } from 'react';
import { announcementsApiUrl } from '@/src/utils/api';

type Slide = { src: string; alt: string; title?: string; url?: string };

export function HomepageSlidesAdmin({ token, onToast }: { token: string; onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void }) {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch(announcementsApiUrl('/api/admin/slides'), { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || 'دریافت اسلایدها ناموفق بود.');
      setSlides(Array.isArray(data.slides) ? data.slides : []);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'خطا در دریافت اسلایدها';
      setError(message); onToast(message, 'warn');
    } finally { setLoading(false); }
  }, [token, onToast]);

  useEffect(() => { void load(); }, [load]);

  const compress = (file: File) => new Promise<Slide>((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('فقط فایل تصویری انتخاب کنید.')); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن تصویر انجام نشد.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('تصویر قابل خواندن نیست.'));
      img.onload = () => {
        const scale = Math.min(1, 1800 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('فشرده‌سازی تصویر پشتیبانی نمی‌شود.')); return; }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const src = canvas.toDataURL('image/webp', 0.78);
        if (src.length > 620000) { reject(new Error('حجم تصویر زیاد است؛ عکس دیگری انتخاب کنید.')); return; }
        resolve({ src, alt: 'تصویر اسلاید صدرا گشت گیتی', title: '', url: '' });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const available = Math.max(0, 6 - slides.length);
    if (!available) { onToast('حداکثر ۶ تصویر برای اسلاید صفحه اصلی مجاز است.', 'warn'); return; }
    try {
      const selected = Array.from(files).slice(0, available);
      const added = await Promise.all(selected.map(compress));
      setSlides(current => [...current, ...added].slice(0, 6));
      if (selected.length < files.length) onToast('حداکثر ۶ تصویر قابل ثبت است.', 'warn');
    } catch (e) { onToast(e instanceof Error ? e.message : 'آماده‌سازی تصویر ناموفق بود.', 'warn'); }
  };

  const updateSlide = (index: number, patch: Partial<Slide>) => setSlides(current => current.map((slide, i) => i === index ? { ...slide, ...patch } : slide));

  const move = (index: number, direction: -1 | 1) => {
    setSlides(current => {
      const next = [...current], target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const persistSlides = async (nextSlides: Slide[]) => {
    const response = await fetch(announcementsApiUrl('/api/admin/slides'), {
      method: 'PUT',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ slides: nextSlides }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || 'ذخیره اسلایدها ناموفق بود.');
    const saved = Array.isArray(data.slides) ? data.slides : nextSlides;
    setSlides(saved);
    return saved;
  };

  const save = async () => {
    setSaving(true);
    try {
      await persistSlides(slides);
      onToast('اسلایدها، عنوان‌ها و لینک‌ها برای همه زائران ذخیره شد.', 'ok');
    } catch (e) { onToast(e instanceof Error ? e.message : 'خطا در ذخیره تصاویر', 'warn'); }
    finally { setSaving(false); }
  };

  const deleteSlide = async (index: number) => {
    const next = slides.filter((_, i) => i !== index);
    setSaving(true);
    try {
      await persistSlides(next);
      onToast('تصویر از اسلاید صفحه اصلی حذف شد.', 'ok');
    } catch (e) { onToast(e instanceof Error ? e.message : 'حذف تصویر ناموفق بود.', 'warn'); }
    finally { setSaving(false); }
  };

  const deleteAllSlides = async () => {
    if (!slides.length || !window.confirm('همه تصاویر اسلاید بالای صفحه اصلی حذف شوند؟ این کار بلافاصله برای همه زائران اعمال می‌شود.')) return;
    setSaving(true);
    try {
      await persistSlides([]);
      onToast('همه تصاویر اسلاید حذف شدند؛ تصاویر قبلی دیگر نمایش داده نمی‌شوند.', 'ok');
    } catch (e) { onToast(e instanceof Error ? e.message : 'حذف تصاویر ناموفق بود.', 'warn'); }
    finally { setSaving(false); }
  };

  return <section className="space-y-3 rounded-2xl border border-amber-200 dark:border-amber-900 bg-white dark:bg-slate-900 p-4">
    <div className="flex items-center justify-between gap-2">
      <div><h2 className="font-black text-sm">مدیریت اسلاید بالای صفحه اصلی</h2><p className="mt-1 text-xs text-slate-500">هر اسلاید می‌تواند عنوان و لینک دلخواه داشته باشد؛ حداکثر ۶ مورد.</p></div>
      <button type="button" onClick={() => void load()} disabled={loading} className="rounded-xl border px-3 py-2 text-xs font-bold">{loading ? 'در حال دریافت...' : 'بازخوانی'}</button>
    </div>
    <div className="flex flex-wrap gap-2">
    <label className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-teal-700 px-4 py-3 text-xs font-black text-white">
      افزودن عکس از گوشی
      <input type="file" accept="image/*" multiple className="hidden" onChange={e => { void addFiles(e.target.files); e.currentTarget.value = ''; }} />
    </label>
    <button type="button" onClick={() => void deleteAllSlides()} disabled={saving || loading || slides.length === 0} className="inline-flex items-center justify-center rounded-xl border border-rose-300 px-4 py-3 text-xs font-black text-rose-700 disabled:opacity-40">حذف همه تصاویر قبلی</button>
    </div>
    {slides.length === 0 && <p className="rounded-xl bg-amber-50 p-3 text-xs leading-6 text-amber-800">هیچ تصویری ثبت نشده است؛ اسلاید بالای صفحه بدون عکس نمایش داده می‌شود.</p>}
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {slides.map((slide, index) => <div key={index} className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
        <img src={slide.src} alt={slide.alt} className="aspect-video w-full object-cover" />
        <div className="space-y-2 p-2">
          <label className="block text-[11px] font-bold">عنوان روی اسلاید (اختیاری)<input value={slide.title || ''} onChange={e => updateSlide(index, { title: e.target.value })} maxLength={100} placeholder="مثلاً پروازهای داخلی" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900" /></label>
          <label className="block text-[11px] font-bold">لینک مقصد (اختیاری)<input dir="ltr" type="text" value={slide.url || ''} onChange={e => updateSlide(index, { url: e.target.value })} maxLength={500} placeholder="https://sadra724.ir/flight-domestic/" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900" /></label>
        </div>
        <div className="flex items-center justify-between gap-1 p-2">
          <span className="text-[11px] font-bold">تصویر {index + 1}</span>
          <div className="flex gap-1">
            <button type="button" aria-label="جابجایی به قبل" disabled={index === 0} onClick={() => move(index, -1)} className="rounded-lg border px-2 py-1 text-xs disabled:opacity-30">↑</button>
            <button type="button" aria-label="جابجایی به بعد" disabled={index === slides.length - 1} onClick={() => move(index, 1)} className="rounded-lg border px-2 py-1 text-xs disabled:opacity-30">↓</button>
            <button type="button" onClick={() => void deleteSlide(index)} disabled={saving} className="rounded-lg border border-rose-200 px-2 py-1 text-xs text-rose-600">حذف</button>
          </div>
        </div>
      </div>)}
    </div>
    {error && <p className="text-xs text-rose-600">{error}</p>}
    <button type="button" onClick={() => void save()} disabled={saving || loading} className="w-full rounded-xl bg-amber-500 px-4 py-3 text-xs font-black text-slate-950 disabled:opacity-50">{saving ? 'در حال ذخیره...' : 'ذخیره و نمایش برای همه زائران'}</button>
  </section>;
}
