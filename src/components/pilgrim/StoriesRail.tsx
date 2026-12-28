import { useEffect, useMemo, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronRight, Headset, MessageCircle } from 'lucide-react';
import { PilgrimStoryComposer } from './PilgrimStoryComposer';
import { announcementsApiUrl } from '@/src/utils/api';

type Story = { id: string; title: string; images?: string[]; image?: string; createdAt: string; isOfficial?: boolean; authorType?: 'pilgrim' | 'manager' | 'legacy' };
type Profile = { id: string; title: string; isOfficial: boolean; items: Story[] };
const API = announcementsApiUrl('/api');
const OFFICIAL_STORY: Story = { id: 'sadra-official-fixed', title: 'معرفی رسمی صدرا گشت', createdAt: 'always', isOfficial: true };
const storyImages = (story: Story): string[] => Array.isArray(story.images) && story.images.length ? story.images : story.image ? [story.image] : [];

export function StoriesRail() {
  const [stories, setStories] = useState<Story[]>([]);
  const [openedProfiles, setOpenedProfiles] = useState<Profile[] | null>(null);
  const [seenStories, setSeenStories] = useState<Set<string>>(() => {
    try { return new Set<string>(JSON.parse(localStorage.getItem('sadra-story-seen-v1') || '[]')); } catch { return new Set<string>(); }
  });
  const markSeen = (story: Story) => {
    setSeenStories(previous => {
      if (previous.has(story.id)) return previous;
      const next = new Set(previous); next.add(story.id);
      try { localStorage.setItem('sadra-story-seen-v1', JSON.stringify([...next])); } catch { /* storage may be unavailable */ }
      return next;
    });
  };
  const railRef = useRef<HTMLDivElement>(null);
  const [activeProfile, setActiveProfile] = useState(0);
  const [activeStory, setActiveStory] = useState(0);
  const [photo, setPhoto] = useState(0);
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const profiles = useMemo<Profile[]>(() => {
    // Keep the permanent company introduction separate from pilgrim-submitted stories.
    // Public stories are only visible here after admin approval by the announcements API.
    const result: Profile[] = [
      { id: 'sadra-official-profile', title: 'صدرا گشت', isOfficial: true, items: [OFFICIAL_STORY] },
    ];
    const orderedStories = [...stories].sort((a, b) => Number(seenStories.has(a.id)) - Number(seenStories.has(b.id)));
    for (const story of orderedStories) result.push({ id: 'story-profile-' + story.id, title: story.authorType === 'manager' ? 'مدیر' : story.authorType === 'pilgrim' ? 'زائر' : 'استوری', isOfficial: false, items: [story] });
    return open && openedProfiles ? openedProfiles : result;
  }, [stories, seenStories, open, openedProfiles]);

  useEffect(() => {
    let live = true;
    const load = () => fetch(API + '/public/stories', { cache: 'no-store' }).then(r => r.json()).then(d => {
      if (live && Array.isArray(d.stories)) setStories(d.stories.filter((s: Story) => s && typeof s.id === 'string' && storyImages(s).length > 0).slice(0, 8));
    }).catch(() => undefined);
    void load();
    const id = window.setInterval(load, 60000);
    return () => { live = false; window.clearInterval(id); };
  }, []);

  const close = () => { setOpen(false); setOpenedProfiles(null); setProgress(0); };
  useEffect(() => {
    if (!open || !current) return;
    markSeen(current);
  }, [open, activeProfile, activeStory, stories]);
  const next = () => {
    const profile = profiles[activeProfile];
    const current = profile?.items[activeStory];
    const count = current?.isOfficial ? 1 : current ? storyImages(current).length : 0;
    if (photo < count - 1) { setPhoto(v => v + 1); setProgress(0); }
    else if (profile && activeStory < profile.items.length - 1) { setActiveStory(v => v + 1); setPhoto(0); setProgress(0); }
    else if (activeProfile < profiles.length - 1) { setActiveProfile(v => v + 1); setActiveStory(0); setPhoto(0); setProgress(0); }
    else close();
  };
  const previous = () => {
    if (photo > 0) { setPhoto(v => v - 1); setProgress(0); }
    else if (activeStory > 0) {
      const prev = activeStory - 1;
      const previousStory = profiles[activeProfile].items[prev];
      setActiveStory(prev);
      setPhoto(Math.max(0, (previousStory.isOfficial ? 1 : storyImages(previousStory).length) - 1));
      setProgress(0);
    } else if (activeProfile > 0) {
      const prevProfile = activeProfile - 1;
      const profile = profiles[prevProfile];
      const prevStory = profile.items.length - 1;
      const previousStory = profile.items[prevStory];
      setActiveProfile(prevProfile);
      setActiveStory(prevStory);
      setPhoto(Math.max(0, (previousStory.isOfficial ? 1 : storyImages(previousStory).length) - 1));
      setProgress(0);
    } else setProgress(0);
  };

  useEffect(() => {
    if (!open) return;
    const started = Date.now();
    const progressId = window.setInterval(() => setProgress(Math.min(100, ((Date.now() - started) / 5000) * 100)), 100);
    const advanceId = window.setTimeout(next, 5000);
    return () => { window.clearInterval(progressId); window.clearTimeout(advanceId); };
  }, [open, activeProfile, activeStory, photo, stories]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') previous(); if (e.key === 'ArrowLeft') next(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, activeProfile, activeStory, photo, stories]);

  const profile = profiles[activeProfile];
  const current = profile?.items[activeStory];
  const currentImages = current ? storyImages(current) : [];

  return <>
    <section dir="rtl" className="space-y-2 -mt-1">
      <div className="flex items-center justify-between"><h2 className="text-sm font-black text-slate-900 dark:text-white">استوری‌ها و معرفی صدرا گشت</h2><span className="text-[10px] text-slate-500">معرفی رسمی + استوری زائران</span></div>
      <PilgrimStoryComposer />
      <div className="relative">
        <button type="button" aria-label="حرکت استوری‌ها به راست" onClick={() => railRef.current?.scrollBy({ left: 220, behavior: 'smooth' })} className="absolute right-0 top-1/2 z-10 -translate-y-1/2 rounded-full border border-slate-200 bg-white/95 p-1.5 text-slate-700 shadow-md dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"><ChevronRight className="h-4 w-4" /></button>
        <div ref={railRef} dir="rtl" className="flex w-full gap-3 overflow-x-auto overscroll-x-contain touch-pan-x snap-x snap-mandatory scroll-smooth px-1 pb-3 [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700">
        {profiles.map((p, i) => <button key={p.id} type="button" onClick={() => { setOpenedProfiles(profiles); setActiveProfile(i); setActiveStory(0); setPhoto(0); setProgress(0); setOpen(true); }} className="w-[76px] shrink-0 snap-start text-center">
          <span className={`mx-auto grid h-[68px] w-[68px] place-items-center rounded-full p-[3px] shadow-sm ${p.isOfficial ? (seenStories.has(OFFICIAL_STORY.id) ? 'bg-slate-400' : 'bg-gradient-to-tr from-amber-300 via-yellow-500 to-amber-700') : p.items.every(item => seenStories.has(item.id)) ? 'bg-slate-400' : 'bg-gradient-to-tr from-amber-400 via-rose-500 to-fuchsia-600'}`}>
            <span className="grid h-full w-full place-items-center overflow-hidden rounded-full bg-white p-[2px] dark:bg-slate-900">
              <img src={p.isOfficial ? '/pwa-192x192.png' : storyImages(p.items[0])[0]} alt="" className="h-full w-full rounded-full object-cover" />
            </span>
          </span>
          <span className="mt-1 block truncate text-[10px] font-bold text-slate-700 dark:text-slate-200">{p.isOfficial ? 'صدرا گشت' : p.title}</span>
          {p.isOfficial ? <span className="block text-[9px] font-bold text-amber-700 dark:text-amber-400">معرفی رسمی و خدمات</span> : null}
        </button>)}
        </div>
        <button type="button" aria-label="حرکت استوری‌ها به چپ" onClick={() => railRef.current?.scrollBy({ left: -220, behavior: 'smooth' })} className="absolute left-0 top-1/2 z-10 -translate-y-1/2 rounded-full border border-slate-200 bg-white/95 p-1.5 text-slate-700 shadow-md dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"><ChevronLeft className="h-4 w-4" /></button>
      </div>
    </section>
    {open && current && (current.isOfficial || currentImages[photo]) && <div role="dialog" aria-modal="true" aria-label="نمایش استوری" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-2">
      <div className={`relative flex h-[min(94dvh,820px)] w-full max-w-md flex-col overflow-hidden rounded-2xl ${current.isOfficial ? 'bg-gradient-to-b from-teal-900 via-teal-800 to-slate-950' : 'bg-slate-950'}`}>
        <div className="absolute left-3 right-3 top-3 z-20 flex gap-1"><span className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"><span className="block h-full bg-white" style={{ width: progress + '%' }} /></span></div>
        <div className="absolute left-3 right-3 top-7 z-20 flex items-center justify-between text-white"><strong className="text-sm">{current.title}</strong><div className="flex items-center gap-2">{(current.isOfficial || current.authorType === 'pilgrim' || current.authorType === 'manager') && <span className="rounded-full border border-white/30 bg-white/15 px-2 py-1 text-[10px] font-bold">{current.isOfficial ? 'استوری رسمی صدرا گشت' : current.authorType === 'pilgrim' ? 'ارسال زائر' : 'ارسال مدیر'}</span>}<span className="text-[10px]">{current.isOfficial ? 'معرفی شرکت' : `${photo + 1} از ${currentImages.length}`}</span><button type="button" onClick={close} aria-label="بستن" className="rounded-full bg-black/50 p-2"><X className="h-5 w-5" /></button></div></div>
        {current.isOfficial ? (
          <div dir="rtl" className="flex h-full flex-col items-center justify-center px-7 pt-14 pb-8 text-center text-white">
            <div className="mb-6 rounded-[2rem] bg-white p-3 shadow-xl"><img src="/pwa-192x192.png" alt="نشان صدرا گشت گیتی" className="h-28 w-28 rounded-2xl object-contain" /></div>
            <div className="rounded-full border border-amber-200/50 bg-amber-300/15 px-4 py-2 text-xs font-black tracking-wide text-amber-100">استوری معرفی رسمی شرکت</div>
            <div className="mt-4 text-xs font-bold tracking-wide text-amber-200">همیار رسمی زائرین</div>
            <h2 className="mt-2 text-2xl font-black">صدرا گشت گیتی</h2>
            <p className="mt-2 rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-amber-100">این بخش برای آشنایی با شرکت، خدمات سفر و راه‌های تماس با پشتیبانی است.</p>
            <p className="mt-3 text-sm leading-7 text-teal-50">همراه مطمئن شما در سفرهای زیارتی؛ برای سفری آرام‌تر، منظم‌تر و خاطره‌انگیزتر.</p>
            <div className="mt-8 grid w-full gap-3">
              <a href="tel:02174405" className="flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-black text-teal-900"><Headset className="h-4 w-4" /> پشتیبانی: ۰۲۱-۷۴۴۰۵</a>
              <a href="https://ble.ir/sadra724bot" target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-3 text-sm font-bold text-white"><MessageCircle className="h-4 w-4" /> ارتباط در پیام‌رسان بله</a>
            </div>
            <p className="mt-8 text-[10px] text-teal-100/70">معرفی رسمی صدرا گشت گیتی؛ اطلاعات شرکت، خدمات سفر و راه‌های ارتباطی.</p>
          </div>
        ) : (
          <>
            <img src={currentImages[photo]} alt={current.title} className="h-full w-full object-contain" />
            <button type="button" aria-label="عکس قبلی" onClick={previous} className="absolute inset-y-14 right-0 z-10 flex w-[30%] items-center justify-start pr-2 text-white/0 active:text-white/80"><ChevronRight className="h-7 w-7" /></button>
            <button type="button" aria-label="عکس بعدی" onClick={next} className="absolute inset-y-14 left-0 z-10 flex w-[30%] items-center justify-end pl-2 text-white/0 active:text-white/80"><ChevronLeft className="h-7 w-7" /></button>
          </>
        )}
      </div>
    </div>}
  </>;
}
