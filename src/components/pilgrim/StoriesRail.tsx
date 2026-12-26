import { useEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

type Story = { id: string; title: string; images?: string[]; image?: string; createdAt: string };
const API = 'https://sadra-announcements.masoudcloud-ai.workers.dev/api';
const storyImages = (story: Story): string[] => Array.isArray(story.images) && story.images.length ? story.images : story.image ? [story.image] : [];

export function StoriesRail() {
  const [stories, setStories] = useState<Story[]>([]);
  const [active, setActive] = useState(0);
  const [photo, setPhoto] = useState(0);
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let live = true;
    const load = () => fetch(API + '/public/stories', { cache: 'no-store' }).then(r => r.json()).then(d => {
      if (live && Array.isArray(d.stories)) setStories(d.stories.filter((s: Story) => s && typeof s.id === 'string' && storyImages(s).length > 0).slice(0, 8));
    }).catch(() => undefined);
    void load();
    const id = window.setInterval(load, 60000);
    return () => { live = false; window.clearInterval(id); };
  }, []);

  const close = () => { setOpen(false); setProgress(0); };
  const next = () => {
    const currentStory = stories[active];
    const count = currentStory ? storyImages(currentStory).length : 0;
    if (photo < count - 1) { setPhoto(v => v + 1); setProgress(0); }
    else if (active < stories.length - 1) { setActive(v => v + 1); setPhoto(0); setProgress(0); }
    else close();
  };
  const previous = () => {
    if (photo > 0) { setPhoto(v => v - 1); setProgress(0); }
    else if (active > 0) { const prev = active - 1; setActive(prev); setPhoto(Math.max(0, storyImages(stories[prev]).length - 1)); setProgress(0); }
    else setProgress(0);
  };

  useEffect(() => {
    if (!open) return;
    const started = Date.now();
    const progressId = window.setInterval(() => setProgress(Math.min(100, ((Date.now() - started) / 5000) * 100)), 100);
    const advanceId = window.setTimeout(next, 5000);
    return () => { window.clearInterval(progressId); window.clearTimeout(advanceId); };
  }, [open, active, photo, stories]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') previous(); if (e.key === 'ArrowLeft') next(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, active, photo, stories]);

  const current = stories[active];
  const currentImages = current ? storyImages(current) : [];
  if (!stories.length) return null;

  return <>
    <section dir="rtl" className="space-y-2">
      <div className="flex items-center justify-between"><h2 className="text-sm font-black text-slate-900 dark:text-white">استوری‌های صدرا گشت</h2><span className="text-[10px] text-slate-500">ویژه زائران</span></div>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {stories.map((s, i) => <button key={s.id} type="button" onClick={() => { setActive(i); setPhoto(0); setProgress(0); setOpen(true); }} className="w-[76px] shrink-0 text-center">
          <span className="mx-auto block h-[68px] w-[68px] rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-fuchsia-600 p-[3px] shadow-sm"><span className="block h-full w-full rounded-full bg-white p-[2px] dark:bg-slate-900"><img src={storyImages(s)[0]} alt="" className="h-full w-full rounded-full object-cover" /></span></span>
          <span className="mt-1 block truncate text-[10px] font-bold text-slate-700 dark:text-slate-200">{s.title}</span>
        </button>)}
      </div>
    </section>
    {open && current && currentImages[photo] && <div role="dialog" aria-modal="true" aria-label="نمایش استوری" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-2">
      <div className="relative flex h-[min(94dvh,820px)] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-slate-950">
        <div className="absolute left-3 right-3 top-3 z-20 flex gap-1">{currentImages.map((_, i) => <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"><span className="block h-full bg-white" style={{ width: i < photo ? '100%' : i === photo ? progress + '%' : '0%' }} /></span>)}</div>
        <div className="absolute left-3 right-3 top-7 z-20 flex items-center justify-between text-white"><strong className="text-sm">{current.title}</strong><div className="flex items-center gap-2"><span className="text-[10px]">{photo + 1} از {currentImages.length}</span><button type="button" onClick={close} aria-label="بستن" className="rounded-full bg-black/50 p-2"><X className="h-5 w-5" /></button></div></div>
        <img src={currentImages[photo]} alt={current.title} className="h-full w-full object-contain" />
        <button type="button" aria-label="عکس قبلی" onClick={previous} className="absolute inset-y-14 right-0 z-10 flex w-[30%] items-center justify-start pr-2 text-white/0 active:text-white/80"><ChevronRight className="h-7 w-7" /></button>
        <button type="button" aria-label="عکس بعدی" onClick={next} className="absolute inset-y-14 left-0 z-10 flex w-[30%] items-center justify-end pl-2 text-white/0 active:text-white/80"><ChevronLeft className="h-7 w-7" /></button>
      </div>
    </div>}
  </>;
}
