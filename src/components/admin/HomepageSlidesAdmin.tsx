import { useCallback, useEffect, useState } from 'react';
import { announcementsApiUrl } from '@/src/utils/api';

type HomeLink = { src: string; alt: string; title: string; url: string };

// یک تصویر وب‌پی شفاف و یک‌پیکسلی فقط برای سازگاری با قالب قدیمی API؛ در رابط کاربری هرگز نمایش داده نمی‌شود.
const COMPATIBILITY_PIXEL = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA==';
const emptyLink = (): HomeLink => ({ src: COMPATIBILITY_PIXEL, alt: '', title: '', url: '' });
const validUrl = (value: string) => value.startsWith('/') && !value.startsWith('//') || /^https?:\/\//i.test(value);

export function HomepageSlidesAdmin({ token, onToast }: { token: string; onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void }) {
  const [links, setLinks] = useState<HomeLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch(announcementsApiUrl('/api/admin/slides'), { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || 'دریافت لینک‌ها ناموفق بود.');
      const saved = Array.isArray(data.slides) ? data.slides : [];
      setLinks(saved.filter((item: any) => typeof item?.title === 'string' && item.title.trim() && typeof item?.url === 'string' && validUrl(item.url)).map((item: any) => ({ ...emptyLink(), title: item.title, url: item.url })));
    } catch (e) {
      const message = e instanceof Error ? e.message : 'خطا در دریافت لینک‌ها';
      setError(message); onToast(message, 'warn');
    } finally { setLoading(false); }
  }, [token, onToast]);

  useEffect(() => { void load(); }, [load]);

  const updateLink = (index: number, patch: Partial<HomeLink>) => setLinks(current => current.map((item, i) => i === index ? { ...item, ...patch } : item));
  const persist = async (nextLinks: HomeLink[]) => {
    const response = await fetch(announcementsApiUrl('/api/admin/slides'), {
      method: 'PUT',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ slides: nextLinks.map(item => ({ ...emptyLink(), title: item.title.trim(), url: item.url.trim() })) }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || 'ذخیره لینک‌ها ناموفق بود.');
    setLinks(Array.isArray(data.slides) ? data.slides.filter((item: any) => item?.title && item?.url).map((item: any) => ({ ...emptyLink(), title: item.title, url: item.url })) : nextLinks);
  };
  const save = async () => {
    const cleaned = links.filter(item => item.title.trim() && item.url.trim());
    if (cleaned.some(item => !validUrl(item.url.trim()))) { onToast('لینک باید با https:// یا http:// یا مسیر داخلی مثل /flight-domestic/ شروع شود.', 'warn'); return; }
    setSaving(true);
    try { await persist(cleaned); onToast('لینک‌ها ذخیره شدند و برای همه زائران نمایش داده می‌شوند.', 'ok'); }
    catch (e) { onToast(e instanceof Error ? e.message : 'ذخیره لینک‌ها ناموفق بود.', 'warn'); }
    finally { setSaving(false); }
  };

  return <section className="space-y-3 rounded-2xl border border-teal-200 dark:border-teal-900 bg-white dark:bg-slate-900 p-4" dir="rtl">
    <div className="flex items-center justify-between gap-2">
      <div><h2 className="font-black text-sm">مدیریت لینک‌های صفحه اصلی</h2><p className="mt-1 text-xs leading-6 text-slate-500">بدون عکس و اسلاید؛ عنوان و لینک دلخواه را اضافه کنید تا به شکل فهرست در صفحه زائر نمایش داده شود.</p></div>
      <button type="button" onClick={() => void load()} disabled={loading || saving} className="rounded-xl border px-3 py-2 text-xs font-bold">{loading ? 'در حال دریافت...' : 'بازخوانی'}</button>
    </div>
    <div className="space-y-2">
      {links.map((item, index) => <div key={index} className="grid gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
        <label className="block text-xs font-bold">عنوان لینک<input value={item.title} onChange={e => updateLink(index, { title: e.target.value })} maxLength={100} placeholder="مثلاً پروازهای داخلی" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900" /></label>
        <label className="block text-xs font-bold">آدرس لینک<input dir="ltr" type="text" value={item.url} onChange={e => updateLink(index, { url: e.target.value })} maxLength={500} placeholder="https://sadra724.ir/flight-domestic/ یا /flight-domestic/" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900" /></label>
        <button type="button" onClick={() => setLinks(current => current.filter((_, i) => i !== index))} className="justify-self-start rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-600">حذف این لینک</button>
      </div>)}
    </div>
    {links.length === 0 && <p className="rounded-xl bg-slate-50 p-3 text-xs leading-6 text-slate-600 dark:bg-slate-800 dark:text-slate-300">هنوز لینکی ثبت نشده؛ صفحه اصلی بدون این بخش باقی می‌ماند.</p>}
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => setLinks(current => current.length < 6 ? [...current, emptyLink()] : current)} disabled={links.length >= 6 || saving} className="rounded-xl bg-teal-700 px-4 py-3 text-xs font-black text-white disabled:opacity-40">افزودن لینک</button>
      <button type="button" onClick={() => setLinks([])} disabled={!links.length || saving} className="rounded-xl border border-rose-300 px-4 py-3 text-xs font-black text-rose-700 disabled:opacity-40">پاک‌کردن همه لینک‌ها</button>
    </div>
    {error && <p className="text-xs text-rose-600">{error}</p>}
    <button type="button" onClick={() => void save()} disabled={saving || loading} className="w-full rounded-xl bg-amber-500 px-4 py-3 text-xs font-black text-slate-950 disabled:opacity-50">{saving ? 'در حال ذخیره...' : 'ذخیره و نمایش لینک‌ها برای زائران'}</button>
  </section>;
}
