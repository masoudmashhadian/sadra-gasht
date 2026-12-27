import { useEffect, useState } from 'react';
import {
  Clock,
  Plane,
  BookOpen,
  MapPin,
  Languages,
  Wallet,
  FileBadge2,
  Compass,
  ShieldAlert,
  Bell,
  Briefcase,
  RotateCcw,
  Plus,
  Phone,
  MessageSquare,
  Megaphone,
  Download,
  Headset,
} from 'lucide-react';
import {
  DAILY_ZEKRS,
  IRAQ_CITIES,
} from '@/src/data/pilgrimageData';
import { FlightGroup, HotelCardInfo, PilgrimTab, PlanItem, StoredAnnouncement } from '@/src/types/app';
import {
  getTodayJalali,
  jalaliDaysBetween,
  toFaDigits,
} from '@/src/utils/jalali';
import {
  calcShiaPrayerTimes,
  getNextPrayerCountdown,
  getTimeInTimeZone,
} from '@/src/utils/prayerTimes';
import { safeReadStorage, safeWriteStorage } from '@/src/utils/cryptoAndStorage';
import { CallCenterPreview } from '@/src/components/pilgrim/CallCenterPreview';
import { StoriesRail } from '@/src/components/pilgrim/StoriesRail';
import { NotificationOptIn } from '@/src/components/shared/NotificationOptIn';
import { AdhanAudioPlayer } from '@/src/components/pilgrim/AdhanAudioPlayer';

interface HomeDashboardProps {
  hotelInfo: HotelCardInfo;
  flightGroup: FlightGroup | null;
  approvedPlans: PlanItem[];
  announcements: StoredAnnouncement[];
  onNavigate: (tab: PilgrimTab) => void;
  onOpenLostCard: (tab: 'card' | 'compass') => void;
  onOpenTravelKit: () => void;
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

const ZEK_TARGET = 33;

function tehranDateKey(offsetDays = 0): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + offsetDays);
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dt);
  } catch {
    return dt.toISOString().slice(0, 10);
  }
}

export function HomeDashboard({
  hotelInfo,
  flightGroup,
  approvedPlans,
  announcements,
  onNavigate,
  onOpenLostCard,
  onOpenTravelKit,
  onToast,
}: HomeDashboardProps) {
  const [homeLinks, setHomeLinks] = useState<Array<{ title: string; url: string }>>([]);
  const [voicePlanFilter, setVoicePlanFilter] = useState<{ city: string; dateSuffix?: string } | null>(null);
  useEffect(() => {
    const onVoicePlanSearch = (event: Event) => {
      const detail = (event as CustomEvent<{ city?: string; dateSuffix?: string }>).detail || {};
      if (typeof detail.city === 'string' && detail.city.trim()) {
        setVoicePlanFilter({ city: detail.city.trim(), dateSuffix: typeof detail.dateSuffix === 'string' ? detail.dateSuffix : undefined });
        window.setTimeout(() => document.getElementById('sadra-approved-plans')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 450);
      }
    };
    window.addEventListener('sadra-plan-voice-search', onVoicePlanSearch);
    return () => window.removeEventListener('sadra-plan-voice-search', onVoicePlanSearch);
  }, []);
  const visibleApprovedPlans = voicePlanFilter ? approvedPlans.filter(p => p.city.normalize('NFKC').includes(voicePlanFilter.city) && (!voicePlanFilter.dateSuffix || p.date.replace(/\s/g, '').endsWith(voicePlanFilter.dateSuffix))) : approvedPlans;
  useEffect(() => {
    let active = true;
    fetch('https://sadra-announcements.masoudcloud-ai.workers.dev/api/public/slides', { cache: 'no-store' })
      .then(response => response.json())
      .then(data => {
        if (!active || !Array.isArray(data?.slides)) return;
        const safe = data.slides.filter((item: any) =>
          typeof item?.title === 'string' && item.title.trim() &&
          typeof item?.url === 'string' &&
          ((item.url.startsWith('/') && !item.url.startsWith('//')) || /^https?:\/\//i.test(item.url))
        ).map((item: any) => ({ title: item.title.trim(), url: item.url }));
        setHomeLinks(safe.slice(0, 6));
      }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const [announcementIndex, setAnnouncementIndex] = useState(0);
  const [announcementImageIndex, setAnnouncementImageIndex] = useState(0);
  const currentAnnouncement = announcements.length ? announcements[announcementIndex % announcements.length] : null;
  useEffect(() => {
    if (announcements.length < 2) { setAnnouncementIndex(0); return; }
    const id = window.setInterval(() => setAnnouncementIndex((i) => (i + 1) % announcements.length), 5000);
    return () => window.clearInterval(id);
  }, [announcements.length]);
  useEffect(() => { setAnnouncementImageIndex(0); }, [currentAnnouncement?.id]);
  useEffect(() => {
    const images = currentAnnouncement?.images || [];
    if (images.length < 2) { setAnnouncementImageIndex(0); return; }
    const id = window.setInterval(() => setAnnouncementImageIndex((i) => (i + 1) % images.length), 4000);
    return () => window.clearInterval(id);
  }, [currentAnnouncement?.id, currentAnnouncement?.images?.length]);

  const [cityId, setCityId] = useState<'najaf' | 'karbala' | 'kazemain' | 'samarra'>(() => {
    const saved = safeReadStorage<{ cityId?: string }>('sadra_adhan_prefs_v1', {});
    if (
      saved.cityId === 'najaf' ||
      saved.cityId === 'karbala' ||
      saved.cityId === 'kazemain' ||
      saved.cityId === 'samarra'
    ) {
      return saved.cityId;
    }
    return 'karbala';
  });
  const [iranClock, setIranClock] = useState(() => getTimeInTimeZone('Asia/Tehran').formatted);
  const [iraqClock, setIraqClock] = useState(() => getTimeInTimeZone('Asia/Baghdad').formatted);

  // Tasbih: Free Salawat vs Hazrat Zahra (34 Allahu Akbar, 33 Alhamdulillah, 33 Subhanallah)
  const [tasbihMode, setTasbihMode] = useState<'salawat' | 'zahra' | 'daily'>('salawat');
  const [tasbih, setTasbih] = useState<number>(() =>
    safeReadStorage<number>('sadra_tasbih', 0)
  );
  const [zahraCount, setZahraCount] = useState<number>(() =>
    safeReadStorage<number>('sadra_tasbih_zahra', 0)
  );

  const todayKey = tehranDateKey(0);
  const [dailyZekrCount, setDailyZekrCount] = useState<number>(() => {
    const saved = safeReadStorage<{ date: string; count: number }>('sadra_daily_zekr_v1', {
      date: '',
      count: 0,
    });
    return saved.date === todayKey ? saved.count : 0;
  });
  const todayZekrList = DAILY_ZEKRS[new Date().getDay()] || DAILY_ZEKRS[3];
  const todayZekr = todayZekrList[new Date().getDate() % 2];

  const [callCenterOpen, setCallCenterOpen] = useState(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('callInvite') === '1'
  );
  const [adhanPrefs, setAdhanPrefs] = useState<{
    enabled: boolean;
    fajr: boolean;
    dhuhr: boolean;
    maghrib: boolean;
    cityId?: 'najaf' | 'karbala' | 'kazemain' | 'samarra';
  }>(() =>
    safeReadStorage('sadra_adhan_prefs_v1', {
      enabled: false,
      fajr: true,
      dhuhr: true,
      maghrib: true,
      cityId: 'karbala',
    })
  );

  useEffect(() => {
    const id = setInterval(() => {
      setIranClock(getTimeInTimeZone('Asia/Tehran').formatted);
      setIraqClock(getTimeInTimeZone('Asia/Baghdad').formatted);
    }, 60000);
    return () => clearInterval(id);
  }, []);

  const handleCitySelect = (cid: 'najaf' | 'karbala' | 'kazemain' | 'samarra') => {
    setCityId(cid);
    const nextPrefs = { ...adhanPrefs, cityId: cid };
    setAdhanPrefs(nextPrefs);
    safeWriteStorage('sadra_adhan_prefs_v1', nextPrefs);
  };

  const activeCity = IRAQ_CITIES[cityId];
  const pt = calcShiaPrayerTimes(activeCity.lat, activeCity.lon);
  const nextPrayer = getNextPrayerCountdown(activeCity);

  // Trip Countdown from flightGroup
  const jToday = getTodayJalali();
  let tripText = 'ثبت اطلاعات پرواز کاروان';
  if (flightGroup && flightGroup.jYear && flightGroup.jMonth && flightGroup.jDay) {
    const flightJalali = `${flightGroup.jYear}/${String(flightGroup.jMonth).padStart(2, '0')}/${String(flightGroup.jDay).padStart(2, '0')}`;
    const diff = jalaliDaysBetween(jToday.formatted, flightJalali);
    if (diff !== null) {
      if (diff > 0) tripText = `${toFaDigits(diff)} روز تا پرواز (${flightGroup.flightNo || flightGroup.destCode})`;
      else if (diff === 0) tripText = `امروز زمان پرواز شماست (${flightGroup.flightNo})`;
      else tripText = `${toFaDigits(Math.abs(diff))} روز از تاریخ پرواز گذشته`;
    }
  }

  const enableAdhan = async () => {
    if (adhanPrefs.enabled) {
      const next = { ...adhanPrefs, enabled: false, cityId };
      setAdhanPrefs(next);
      safeWriteStorage('sadra_adhan_prefs_v1', next);
      onToast('یادآور اذان غیرفعال شد.');
      return;
    }

    let granted = false;
    if ('Notification' in window) {
      if (Notification.permission === 'granted') granted = true;
      else if (Notification.permission === 'default') {
        const res = await Notification.requestPermission();
        granted = res === 'granted';
      }
    }
    const next = { ...adhanPrefs, enabled: true, cityId };
    setAdhanPrefs(next);
    safeWriteStorage('sadra_adhan_prefs_v1', next);
    onToast(
      granted
        ? `یادآور اذان برای ${activeCity.shortName} فعال شد.`
        : `یادآور درون‌برنامه‌ای اذان برای ${activeCity.shortName} فعال شد.`,
      'ok'
    );
  };

  useEffect(() => {
    const onVoiceTasbih = (event: Event) => {
      const mode = (event as CustomEvent<'salawat' | 'zahra'>).detail;
      if (mode !== 'salawat' && mode !== 'zahra') return;
      setTasbihMode(mode);
      window.setTimeout(() => document.getElementById('sadra-tasbih-counter')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    };
    window.addEventListener('sadra-voice-tasbih', onVoiceTasbih);
    return () => window.removeEventListener('sadra-voice-tasbih', onVoiceTasbih);
  }, []);
  const bumpTasbih = () => {
    navigator.vibrate?.(10);
    if (tasbihMode === 'salawat') {
      const next = tasbih + 1;
      setTasbih(next);
      safeWriteStorage('sadra_tasbih', next);
      return;
    }
    if (tasbihMode === 'daily') {
      if (dailyZekrCount >= ZEK_TARGET) return;
      const next = dailyZekrCount + 1;
      setDailyZekrCount(next);
      safeWriteStorage('sadra_daily_zekr_v1', { date: todayKey, count: next });
      if (next === ZEK_TARGET) onToast('ذکر امروز کامل شد. التماس دعا', 'ok');
      return;
    }
    if (zahraCount >= 100) {
      setZahraCount(0);
      safeWriteStorage('sadra_tasbih_zahra', 0);
      onToast('تسبیحات حضرت زهرا (س) از ابتدا آغاز شد.', 'info');
      return;
    }
    const next = zahraCount + 1;
    setZahraCount(next);
    safeWriteStorage('sadra_tasbih_zahra', next);
    if (next === 34) onToast('۳۴ الله‌اکبر کامل شد؛ نوبت ۳۳ الحمدلله است.', 'ok');
    else if (next === 67) onToast('۳۳ الحمدلله کامل شد؛ نوبت ۳۳ سبحان‌الله است.', 'ok');
    else if (next === 100) onToast('تسبیحات حضرت زهرا (س) کامل شد. التماس دعا', 'ok');
  };

  const resetTasbih = () => {
    if (tasbihMode === 'daily') {
      setDailyZekrCount(0);
      safeWriteStorage('sadra_daily_zekr_v1', { date: todayKey, count: 0 });
    } else if (tasbihMode === 'salawat') {
      setTasbih(0);
      safeWriteStorage('sadra_tasbih', 0);
    } else {
      setZahraCount(0);
      safeWriteStorage('sadra_tasbih_zahra', 0);
    }
  };

  const zahraPhase =
    zahraCount < 34
      ? { title: 'اللّٰهُ أَکْبَر', cur: zahraCount, max: 34 }
      : zahraCount < 67
        ? { title: 'الْحَمْدُ لِلّٰه', cur: zahraCount - 34, max: 33 }
        : { title: 'سُبْحَانَ اللّٰه', cur: zahraCount - 67, max: 33 };

  return (
    <div className="flex flex-col gap-4">
      <StoriesRail />

      {homeLinks.length > 0 && (
        <section dir="rtl" className="rounded-[1.5rem] border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-black text-slate-900 dark:text-white">پیوندهای کاربردی</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {homeLinks.map((item, index) => (
              <a key={index} href={item.url} target={item.url.startsWith('/') ? undefined : '_blank'} rel={item.url.startsWith('/') ? undefined : 'noopener noreferrer'} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-800 transition hover:border-teal-400 hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700">
                <span>{item.title}</span><span aria-hidden="true" className="text-teal-700 dark:text-teal-300">←</span>
              </a>
            ))}
          </div>
        </section>
      )}

      <section dir="rtl" className="relative z-10 -mt-1 sm:-mt-3 rounded-[1.6rem] border border-slate-200/80 bg-white p-3.5 sm:p-5 shadow-[0_12px_36px_rgba(15,23,42,0.07)] dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3">
          <p className="text-[10px] font-bold text-teal-700 dark:text-teal-300">شروع سریع</p>
          <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">دنبال چه سفری هستی؟</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button type="button" onClick={() => onNavigate('registration')} className="flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-teal-200 bg-gradient-to-l from-teal-50 to-white p-3.5 text-right transition hover:border-teal-400 hover:shadow-md dark:border-teal-900/70 dark:from-teal-950/50 dark:to-slate-900">
            <span className="flex min-w-0 items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-teal-700 text-white shadow-md shadow-teal-900/15"><Compass className="h-5 w-5" /></span>
              <span className="min-w-0"><span className="block text-sm font-black text-slate-900 dark:text-white">عتبات عالیات</span><span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">جست‌وجوی اعزام‌های زیارتی</span></span>
            </span>
            <span className="shrink-0 rounded-xl bg-teal-700 px-3 py-2 text-[11px] font-black text-white">جست‌وجو ←</span>
          </button>
          <div className="rounded-2xl border border-amber-200 bg-gradient-to-l from-amber-50 to-white p-3.5 text-right dark:border-amber-900/70 dark:from-amber-950/40 dark:to-slate-900">
            <div className="mb-2 flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-amber-500 text-white shadow-md shadow-amber-900/15"><Plane className="h-5 w-5" /></span>
              <span><span className="block text-sm font-black text-slate-900 dark:text-white">خدمات سفر داخلی و اقامت</span><span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">انتخاب مستقیم خدمت موردنیاز</span></span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <a href="https://sadra724.ir/flight-domestic/" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-xl bg-white/90 px-3 py-2.5 text-xs font-extrabold text-slate-800 shadow-sm transition hover:bg-amber-100 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"><span>پروازهای داخلی و خارجی</span><span>مشاهده ←</span></a>
              <a href="https://sadra724.ir/hotels/" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-xl bg-white/90 px-3 py-2.5 text-xs font-extrabold text-slate-800 shadow-sm transition hover:bg-amber-100 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"><span>رزرو هتل‌های داخلی</span><span>مشاهده ←</span></a>
              <a href="https://sadra724.ir/atabat-hotels/" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-xl bg-white/90 px-3 py-2.5 text-xs font-extrabold text-slate-800 shadow-sm transition hover:bg-amber-100 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"><span>رزرو هتل عتبات (بدون کاروان)</span><span>مشاهده ←</span></a>
            </div>
          </div>
        </div>
      </section>

      <NotificationOptIn />
      <section dir="rtl" className="space-y-3">
        <div className="flex items-end justify-between gap-2">
          <div><p className="text-[10px] font-bold text-teal-700 dark:text-teal-300">همه‌چیز برای سفر شما</p><h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">خدمات همیار سفر</h2></div>
          <button type="button" onClick={() => onNavigate('guides')} className="text-[10px] font-extrabold text-teal-700 dark:text-teal-300">راهنمای خدمات ←</button>
        </div>
        <div className="grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-8">
          {[
            { label: 'پرونده من', icon: FileBadge2, tab: 'pilgrim' as PilgrimTab, tone: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300' },
            { label: 'پرواز', icon: Plane, tab: 'flights' as PilgrimTab, tone: 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300' },
            { label: 'اعمال زیارت', icon: BookOpen, tab: 'iraq' as PilgrimTab, tone: 'bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300' },
            { label: 'نقشه حرم', icon: MapPin, tab: 'maps' as PilgrimTab, tone: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300' },
            { label: 'ارز و مخارج', icon: Wallet, tab: 'fx' as PilgrimTab, tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
            { label: 'مترجم', icon: Languages, tab: 'translate' as PilgrimTab, tone: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' },
            { label: 'راهنمای سفر', icon: Compass, tab: 'guides' as PilgrimTab, tone: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300' },
            { label: 'پشتیبانی', icon: Headset, tab: 'sos' as PilgrimTab, tone: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300' },
          ].map((service) => {
            const Icon = service.icon;
            return <button key={service.tab} type="button" onClick={() => onNavigate(service.tab)} className="group flex min-w-0 flex-col items-center gap-2 text-center">
              <span className={`sadra-service-icon grid h-12 w-12 place-items-center rounded-[1.15rem] shadow-sm transition duration-200 group-hover:-translate-y-1 group-hover:shadow-md sm:h-14 sm:w-14 ${service.tone} ${service.tab === 'maps' ? 'sadra-service-map' : service.tab === 'flights' ? 'sadra-service-flight' : ''}`}><Icon className="h-5 w-5 sm:h-6 sm:w-6" /></span>
              <span className="text-[10px] font-extrabold leading-4 text-slate-700 dark:text-slate-200">{service.label}</span>
            </button>;
          })}
        </div>
      </section>
      {(() => {
        const hasAnnouncements = announcements.length > 0;
        const item = hasAnnouncements ? announcements[announcementIndex % announcements.length] : null;
        return (
          <section dir="rtl" aria-live="polite" className="order-0 rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200">
              <Megaphone className="w-4 h-4 shrink-0" />
              <h3 className="text-xs sm:text-sm font-black">{voicePlanFilter ? "برنامه‌های تأییدشده مقصد " + voicePlanFilter.city : "برنامه و اطلاعیه‌های فعال کاروان صدرا"}</h3>
              {hasAnnouncements && <span className="mr-auto text-[10px] font-bold tabular-nums">{toFaDigits(announcementIndex + 1)} / {toFaDigits(announcements.length)}</span>}
            </div>
            {item ? (
              <article key={item.id} className="rounded-xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60 p-3 space-y-2 animate-in fade-in duration-300">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <strong className="font-black text-slate-900 dark:text-slate-100">{item.title}</strong>
                  <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 tabular-nums">{toFaDigits(new Date(item.createdAt).toLocaleDateString('fa-IR'))}</span>
                </div>
                {item.images?.length ? (
                  <div className="space-y-1.5">
                    <img src={item.images[announcementImageIndex % item.images.length]} alt={item.title} className="w-full max-h-64 aspect-video object-cover rounded-xl bg-slate-100 dark:bg-slate-800" loading="lazy" />
                    {item.images.length > 1 && <div className="flex justify-center gap-1.5">{item.images.map((_,i)=><button key={i} type="button" aria-label={`عکس ${i+1}`} onClick={()=>setAnnouncementImageIndex(i)} className={`h-1.5 rounded-full transition-all ${i===announcementImageIndex?'w-6 bg-teal-700':'w-1.5 bg-teal-300 dark:bg-teal-800'}`} />)}</div>}
                  </div>
                ) : null}
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{item.message}</p>
              </article>
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                در حال حاضر اطلاعیه‌ای ثبت نشده است.
              </div>
            )}
            {announcements.length > 1 && <div className="flex justify-center gap-1.5 pt-0.5">{announcements.map((a,i)=><button key={a.id} type="button" aria-label={`اطلاعیه ${i+1}`} onClick={()=>setAnnouncementIndex(i)} className={`h-1.5 rounded-full transition-all ${i===announcementIndex ? 'w-6 bg-emerald-700' : 'w-1.5 bg-emerald-300 dark:bg-emerald-800'}`} />)}</div>}
          </section>
        );
      })()}
      {/* Top Hero Row: Next Prayer + Dual Clocks + Trip Countdown */}
      <div className="order-[-1] grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 rounded-2xl border border-teal-800/20 bg-gradient-to-bl from-teal-900 via-teal-800 to-slate-900 text-white p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-teal-200/90">همراه لحظه‌ای سفر عتبات عالیات</span>
              <h2 className="text-lg sm:text-xl font-black mt-0.5">{activeCity.name}</h2>
            </div>
            <div className="flex items-center gap-1 bg-white/10 p-1 rounded-xl">
              {(['najaf', 'karbala', 'kazemain', 'samarra'] as const).map((cid) => (
                <button
                  key={cid}
                  type="button"
                  onClick={() => handleCitySelect(cid)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition ${
                    cityId === cid
                      ? 'bg-white text-teal-900'
                      : 'text-teal-100/80 hover:bg-white/10'
                  }`}
                >
                  {IRAQ_CITIES[cid].shortName.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-white/10 border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-teal-100/80">وقت شرعی پیش‌رو در {activeCity.shortName}</div>
              <div className="text-xl sm:text-2xl font-black mt-0.5 tabular-nums">
                {nextPrayer.label} · {toFaDigits(nextPrayer.time)}
              </div>
            </div>
            <div className="text-left">
              <div className="text-xs font-bold text-amber-300 tabular-nums">
                {nextPrayer.remainingLabel}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('iraq')}
                className="mt-1 text-xs font-extrabold text-white/90 hover:underline"
              >
                اعمال و مفاتیح این شهر ←
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('flights')}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-right transition"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Plane className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="text-xs font-bold truncate">{tripText}</span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onOpenLostCard('compass')}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-right transition"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-teal-200 shrink-0" />
                <span className="text-xs font-bold truncate">قبله‌نما و فاصله تا حرم</span>
              </div>
            </button>
          </div>
        </section>

        {/* Live Tehran / Baghdad Clocks & Quick Actions */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-black">ساعت زنده تهران و کربلا</h3>
            </div>
            <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 tabular-nums">
              {toFaDigits(jToday.formatted)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 p-3 text-center">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">تهران (ایران)</div>
              <div className="text-xl font-black font-mono-num text-slate-900 dark:text-white mt-1">
                {toFaDigits(iranClock)}
              </div>
            </div>
            <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900/60 p-3 text-center">
              <div className="text-[11px] font-bold text-teal-700 dark:text-teal-300">نجف و کربلا (عراق)</div>
              <div className="text-xl font-black font-mono-num text-teal-800 dark:text-teal-200 mt-1">
                {toFaDigits(iraqClock)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onNavigate('pilgrim')}
              className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-teal-500 text-xs font-extrabold transition"
            >
              <FileBadge2 className="w-4 h-4 text-teal-600 shrink-0" />
              <span>پرونده و بیمه من</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenLostCard('card')}
              className="flex items-center gap-2 p-2.5 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/60 dark:bg-rose-950/20 text-rose-700 dark:text-rose-300 text-xs font-extrabold transition"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>کارت گمشدگان</span>
            </button>
          </div>
        </section>
      </div>

      {/* Approved Caravan Dispatches (Synced directly from Admin Plans Tab) */}
      {(approvedPlans.length > 0 || voicePlanFilter) && (
        <section id="sadra-approved-plans" className="rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-white dark:bg-slate-900 p-4 space-y-2.5 shadow-sm">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200">
            <Megaphone className="w-4 h-4 shrink-0" />
            <h3 className="text-xs sm:text-sm font-black">{voicePlanFilter ? "برنامه‌های تأییدشده مقصد " + voicePlanFilter.city : "برنامه و اطلاعیه‌های فعال کاروان صدرا"}</h3>
          </div>
          {voicePlanFilter && <button type="button" onClick={() => setVoicePlanFilter(null)} className="rounded-lg border px-2.5 py-1.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">نمایش همه برنامه‌ها</button>}
          {voicePlanFilter && !visibleApprovedPlans.length && <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500 dark:bg-slate-800">در برنامه‌های تأییدشدهٔ موجود، موردی برای این مقصد و تاریخ پیدا نشد.</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {visibleApprovedPlans.slice(0, 8).map((p) => (
              <div
                key={p.id}
                className="rounded-xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <strong className="font-black text-slate-900 dark:text-slate-100">{p.title}</strong>
                  <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                    {toFaDigits(p.date)}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {p.city} · {p.caravan} ({p.guide})
                </div>
                {p.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
                    {p.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Prayer Schedule + Daily Companion Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Prayer Times Card */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black">اوقات شرعی امروز ({activeCity.shortName})</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">محاسبه دقیق به افق عراق</p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${adhanPrefs.enabled ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{adhanPrefs.enabled ? 'یادآور روشن است' : 'یادآور خاموش است'}</span>
          </div>
          <p className="text-[11px] leading-6 text-slate-600 dark:text-slate-300">برای شنیدن نمونه اذان، «پخش آزمایشی» را بزنید؛ صدا حداکثر ۶۰ ثانیه پخش می‌شود. یادآور زمان اذان مستقل است و با کلید روشن/خاموش می‌شود؛ زمان‌های صبح، ظهر و مغرب را هم می‌توانید جداگانه انتخاب کنید.</p>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2.5 dark:border-teal-900 dark:bg-teal-950/30">
            <div className="min-w-0"><div className="text-xs font-black text-slate-800 dark:text-slate-100">یادآوری خودکار وقت اذان</div><div className="mt-1 text-[10px] leading-5 text-slate-600 dark:text-slate-300">{adhanPrefs.enabled ? 'روشن؛ یادآوری برای اوقات انتخاب‌شده فعال است.' : 'خاموش؛ تا فعال نکنید یادآوری انجام نمی‌شود.'}</div></div>
            <button type="button" role="switch" aria-checked={adhanPrefs.enabled} onClick={enableAdhan} className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-black transition ${adhanPrefs.enabled ? 'bg-rose-600 text-white' : 'bg-teal-700 text-white hover:bg-teal-800'}`}>{adhanPrefs.enabled ? 'غیرفعال کردن' : 'فعال کردن'}</button>
          </div>

          <AdhanAudioPlayer
            enabled={adhanPrefs.enabled}
            fajr={adhanPrefs.fajr}
            dhuhr={adhanPrefs.dhuhr}
            maghrib={adhanPrefs.maghrib}
            cityName={activeCity.shortName}
            times={{ fajr: pt.fajr, dhuhr: pt.dhuhr, maghrib: pt.maghrib }}
          />

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {[
              ['اذان صبح', pt.fajr, false],
              ['طلوع آفتاب', pt.sunrise, false],
              ['اذان ظهر', pt.dhuhr, true],
              ['غروب آفتاب', pt.sunset, false],
              ['اذان مغرب', pt.maghrib, true],
              ['نیمه‌شب شرعی', pt.midnight, false],
            ].map(([label, time, highlight]) => (
              <div
                key={String(label)}
                className={`rounded-xl p-2.5 text-center border ${
                  highlight
                    ? 'bg-teal-50/80 dark:bg-teal-950/40 border-teal-200 dark:border-teal-900'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/60 dark:border-slate-800'
                }`}
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
                <div className="text-sm font-black font-mono-num mt-0.5 text-slate-900 dark:text-white">
                  {toFaDigits(String(time))}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs">
              <Bell className="w-4 h-4 text-teal-600 shrink-0" />
              <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={adhanPrefs.fajr}
                  onChange={(e) => {
                    const n = { ...adhanPrefs, fajr: e.target.checked, cityId };
                    setAdhanPrefs(n);
                    safeWriteStorage('sadra_adhan_prefs_v1', n);
                  }}
                />
                صبح
              </label>
              <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={adhanPrefs.dhuhr}
                  onChange={(e) => {
                    const n = { ...adhanPrefs, dhuhr: e.target.checked, cityId };
                    setAdhanPrefs(n);
                    safeWriteStorage('sadra_adhan_prefs_v1', n);
                  }}
                />
                ظهر
              </label>
              <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={adhanPrefs.maghrib}
                  onChange={(e) => {
                    const n = { ...adhanPrefs, maghrib: e.target.checked, cityId };
                    setAdhanPrefs(n);
                    safeWriteStorage('sadra_adhan_prefs_v1', n);
                  }}
                />
                مغرب
              </label>
            </div>

          </div>
        </section>

      </div>

      {/* Bottom Row: Tasbih (Salawat + Hazrat Zahra) + Caravan Guide + Travel Kit & Support */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section id="sadra-tasbih-counter" className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-extrabold">
              <button
                type="button"
                onClick={() => setTasbihMode('salawat')}
                className={`px-2 py-1 rounded-md transition ${
                  tasbihMode === 'salawat' ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300' : 'text-slate-500'
                }`}
              >
                صلوات‌شمار
              </button>
              <button
                type="button"
                onClick={() => setTasbihMode('zahra')}
                className={`px-2 py-1 rounded-md transition ${
                  tasbihMode === 'zahra' ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300' : 'text-slate-500'
                }`}
              >
                تسبیحات زهرا (س)
              </button>
              <button
                type="button"
                onClick={() => setTasbihMode('daily')}
                className={`px-2 py-1 rounded-md transition ${
                  tasbihMode === 'daily' ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300' : 'text-slate-500'
                }`}
              >
                ذکر امروز
              </button>
            </div>
            <button
              type="button"
              onClick={resetTasbih}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-slate-600"
            >
              <RotateCcw className="w-3 h-3" />
              شروع مجدد
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              {tasbihMode === 'salawat' ? (
                <>
                  <div className="text-xs font-extrabold text-teal-700 dark:text-teal-300">
                    اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَ آلِ مُحَمَّدٍ
                  </div>
                  <div className="text-2xl font-black tabular-nums mt-1">{toFaDigits(tasbih)}</div>
                </>
              ) : tasbihMode === 'daily' ? (
                <>
                  <div className="text-xs font-extrabold text-teal-700 dark:text-teal-300">
                    {todayZekr}
                  </div>
                  <div className="text-sm font-bold text-slate-500 dark:text-slate-400 mt-1">
                    {toFaDigits(Math.min(dailyZekrCount, ZEK_TARGET))} از {toFaDigits(ZEK_TARGET)} مرتبه
                  </div>
                  <div className="w-full max-w-36 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mt-2">
                    <div className="h-full bg-amber-500 rounded-full transition-all" style={{ width: `${Math.min(100, Math.round((dailyZekrCount / ZEK_TARGET) * 100))}%` }} />
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs font-extrabold text-teal-700 dark:text-teal-300">
                    {zahraCount >= 100 ? 'تسبیحات کامل شد ✓' : zahraPhase.title}
                  </div>
                  <div className="text-2xl font-black tabular-nums mt-1">
                    {zahraCount >= 100
                      ? '۱۰۰ / ۱۰۰'
                      : `${toFaDigits(zahraPhase.cur)} از ${toFaDigits(zahraPhase.max)}`}
                  </div>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={bumpTasbih}
              disabled={tasbihMode === 'daily' && dailyZekrCount >= ZEK_TARGET}
              aria-label="افزودن ذکر"
              className="w-14 h-14 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white grid place-items-center active:scale-95 transition shrink-0"
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>
        </section>

        <section className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black">مشخصات کاروان و اقامت شما</span>
            <button
              type="button"
              onClick={() => onOpenLostCard('card')}
              className="text-xs font-bold text-teal-700 dark:text-teal-300 hover:underline"
            >
              ویرایش اطلاعات
            </button>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
            <div>
              <strong>{hotelInfo.caravan}</strong> · {hotelInfo.guide}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              اقامت کربلا: {hotelInfo.hotelKarbala}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              اقامت نجف: {hotelInfo.hotelNajaf}
            </div>
          </div>
        </section>

        <section className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2.5">
          <button
            type="button"
            onClick={onOpenTravelKit}
            className="flex items-center justify-between gap-2 text-right hover:text-teal-700 dark:hover:text-teal-300 transition"
          >
            <div className="flex items-center gap-2.5">
              <Briefcase className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-xs font-black">چک‌لیست وسایل ضروری سفر عراق</span>
            </div>
            <span className="text-xs font-bold">مشاهده ←</span>
          </button>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <a
              href="tel:02174405"
              className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold"
            >
              <Phone className="w-3.5 h-3.5" />
              پشتیبانی ۰۲۱-۷۴۴۰۵
            </a>
            <a
              href="https://ble.ir/sadra724bot"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
            >
              <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
              پیام در بله
            </a>
          </div>
        </section>
      </div>

      <section className="rounded-3xl border border-teal-200 dark:border-teal-900 bg-gradient-to-l from-teal-800 via-teal-700 to-cyan-800 text-white p-4 sm:p-5 shadow-lg shadow-teal-900/10">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-teal-100">ارتباط مستقیم داخل همیار سفر</div>
            <h3 className="text-lg font-black mt-1">تماس با خانواده و زائر</h3>
            <p className="text-xs text-teal-50/80 mt-1 leading-5">تماس صوتی و تصویری از داخل خود پنل صدرا</p>
          </div>
          <div className="w-14 h-14 shrink-0 rounded-2xl bg-white/15 grid place-items-center">
            <Phone className="w-7 h-7" />
          </div>
        </div>
        <button type="button" onClick={() => setCallCenterOpen(true)} className="mt-4 w-full rounded-2xl bg-white text-teal-800 py-3.5 font-black text-sm flex items-center justify-center gap-2 shadow-md active:scale-[.99] transition">
          <Phone className="w-4 h-4" />
          ورود به بخش تماس‌ها
        </button>
      </section>

      <CallCenterPreview open={callCenterOpen} onClose={() => setCallCenterOpen(false)} />
    </div>
  );
}