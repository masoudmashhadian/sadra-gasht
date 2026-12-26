import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { CalendarDays, Landmark } from 'lucide-react';

interface SadraBrandCarouselProps {
  onSearch?: () => void;
  admin?: boolean;
}

export function SadraBrandCarousel({ onSearch, admin = false }: SadraBrandCarouselProps) {
  // The homepage intentionally starts without decorative photos. The separate
  // image on the travel-search page is retained.
  const [slides, setSlides] = useState<Array<{ src: string; alt: string; title?: string; url?: string }>>([]);
  const [index, setIndex] = useState(0);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const lastChange = useRef(0);

  useEffect(() => {
    let alive = true;
    fetch('https://sadra-announcements.masoudcloud-ai.workers.dev/api/public/slides', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => {
        if (!alive || !Array.isArray(data?.slides)) return;
        const valid = data.slides
          .filter((slide: any) => typeof slide?.src === 'string' && slide.src.startsWith('data:image/webp;base64,'))
          .map((slide: any) => ({ src: slide.src, alt: typeof slide.alt === 'string' ? slide.alt : 'تصویر اسلاید صدرا گشت', title: typeof slide.title === 'string' ? slide.title : '', url: typeof slide.url === 'string' && (slide.url.startsWith('/') && !slide.url.startsWith('//') || slide.url.startsWith('https://') || slide.url.startsWith('http://')) ? slide.url : '' }));
        setSlides(valid.slice(0, 6));
        setIndex(0);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (slides.length > 1 && document.visibilityState === 'visible' && Date.now() - lastChange.current > 900) {
        setIndex((current) => (current + 1) % slides.length);
      }
    }, 6500);
    return () => window.clearInterval(id);
  }, [slides.length]);

  const change = (next: number) => {
    lastChange.current = Date.now();
    if (!slides.length) return;
    setIndex((next + slides.length) % slides.length);
  };

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointerStart.current = { x: event.clientX, y: event.clientY };
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  };

  const handlePointerUp = (event: PointerEvent<HTMLElement>) => {
    if (!pointerStart.current) return;
    const dx = event.clientX - pointerStart.current.x;
    const dy = event.clientY - pointerStart.current.y;
    pointerStart.current = null;
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      change(index + (dx < 0 ? 1 : -1));
    }
  };

  const activeSlide = slides[index];

  return (
    <section
      dir="rtl"
      aria-label="همیار سفر صدرا گشت گیتی"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => { pointerStart.current = null; }}
      className="relative isolate overflow-hidden rounded-[2rem] min-h-[260px] sm:min-h-[330px] border border-teal-900/10 shadow-[0_18px_48px_rgba(15,118,110,0.16)] select-none"
      style={{ touchAction: 'pan-y' }}
    >
      {activeSlide ? (
        <>
          <img
            src={activeSlide.src}
            alt={activeSlide.alt}
            draggable={false}
            className="absolute inset-0 -z-20 h-full w-full object-cover"
            loading="eager"
            decoding="async"
          />
          {activeSlide.url && <a href={activeSlide.url} target={activeSlide.url.startsWith('/') ? undefined : '_blank'} rel={activeSlide.url.startsWith('/') ? undefined : 'noopener noreferrer'} aria-label={activeSlide.title || 'باز کردن لینک اسلاید'} className="absolute inset-0 z-0" />}
        </>
      ) : (
        <div className="absolute inset-0 -z-20 bg-gradient-to-br from-teal-950 via-slate-900 to-slate-800" />
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-l from-slate-950/90 via-slate-950/55 to-slate-950/5 pointer-events-none" />
      <div className="relative z-10 flex min-h-[260px] sm:min-h-[330px] flex-col justify-between p-5 sm:p-8 text-white pointer-events-none">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold text-white/90">
            <span className="grid h-9 w-9 place-items-center rounded-2xl bg-white/15 backdrop-blur"><Landmark className="h-5 w-5" /></span>
            <span><span className="block text-white/70 text-[10px]">همیار رسمی زائرین</span>صدرا گشت گیتی</span>
          </div>
          <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[10px] font-bold backdrop-blur">{admin ? 'پنل مدیریت و همراهی سفر' : 'همراه سفرهای زیارتی'}</span>
        </div>
        <div className="max-w-xl space-y-3">
          <p className="text-xs sm:text-sm font-bold text-amber-200">{admin ? 'مدیریت یکپارچه خدمات و سفرهای صدرا' : 'از انتخاب سفر تا همراهی در مسیر زیارت'}</p>
          <h2 className="text-3xl sm:text-4xl font-black leading-[1.35]">{admin ? <>همراه و راهبر<br className="sm:hidden" /> سفرهای صدرا گشت</> : <>سفر زیارتی‌ات را<br className="sm:hidden" /> با خیال آسوده آغاز کن</>}</h2>
          <p className="max-w-md text-xs sm:text-sm leading-6 text-white/85">{admin ? 'اطلاعیه‌ها، برنامه‌ها و امور کاروان را از یک پنل یکپارچه مدیریت کنید.' : 'جست‌وجوی اعزام، برنامه کاروان و خدمات موردنیاز زائر؛ یکجا و همیشه همراه شما.'}</p>
          {activeSlide?.title && activeSlide.url && <a href={activeSlide.url} target={activeSlide.url.startsWith('/') ? undefined : '_blank'} rel={activeSlide.url.startsWith('/') ? undefined : 'noopener noreferrer'} className="pointer-events-auto inline-flex w-fit rounded-xl border border-white/40 bg-white/15 px-4 py-2 text-sm font-black text-white backdrop-blur">{activeSlide.title} ←</a>}
          {onSearch && (
            <button type="button" onClick={onSearch} className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-5 py-3 text-sm font-black text-slate-950 shadow-xl shadow-black/20 transition hover:bg-amber-300 active:scale-[0.98]">
              <CalendarDays className="h-5 w-5" /> جست‌وجوی سفرهای زیارتی
            </button>
          )}
        </div>
        {slides.length > 1 && (
          <div className="flex items-center gap-1.5 self-end pointer-events-auto" aria-label="انتخاب تصویر">
            {slides.map((slide, i) => (
              <button key={slide.src} type="button" aria-label={`نمایش تصویر ${i + 1}`} onClick={() => change(i)} className={`h-1.5 rounded-full transition-all ${i === index ? 'w-7 bg-amber-300' : 'w-1.5 bg-white/65'}`} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
