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
  Volume2,
  Check,
  Briefcase,
  RotateCcw,
  Plus,
  Phone,
  MessageSquare,
  CalendarClock,
  Megaphone,
  X,
  Download,
} from 'lucide-react';
import {
  DAILY_LEVELS,
  DAILY_TASKS,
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
  playSoftAdhanChime,
} from '@/src/utils/prayerTimes';
import { safeReadStorage, safeWriteStorage } from '@/src/utils/cryptoAndStorage';
import { CallCenterPreview } from '@/src/components/pilgrim/CallCenterPreview';
import { PWAInstallButton } from '@/src/components/shared/PWAInstallButton';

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

interface DailyState {
  days: Record<string, string[]>;
  streak: number;
  last: string;
}

interface DailyReminderPrefs {
  enabled: boolean;
  time: string;
}

const ZEK_TARGET = 33;
const FA_WEEKDAYS_SHORT = ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش']; // getDay() 0=Sun..6=Sat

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
  const [announcementIndex, setAnnouncementIndex] = useState(0);
  const [announcementImageIndex, setAnnouncementImageIndex] = useState(0);
  const [shrineSlideIndex, setShrineSlideIndex] = useState(0);
  const shrineSlides = [
    { src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Karbala.j.jpg/1280px-Karbala.j.jpg', alt: 'حرم مطهر امام حسین علیه‌السلام در کربلا' },
    { src: 'https://alkafeel.net/news/images/main/e3213abfad3c7f348bb7225dd00226f0.jpg', alt: 'حرم مطهر حضرت ابوالفضل العباس علیه‌السلام در کربلا' },
    { src: 'https://iraq.shafaqna.com/wp-content/uploads/2016/08/p-hps-abolfazl-al-abbas-as-shrine-0000079.jpg', alt: 'نمایی دیگر از حرم حضرت عباس علیه‌السلام' },
    { src: 'https://alkafeel.net/news/images/main/63c2d673a4a7637722831e53aaea703c.jpg', alt: 'نمایی از گنبد و گلدسته‌های حرم حضرت عباس علیه‌السلام' },
  ];
  useEffect(() => {
    const id = window.setInterval(() => setShrineSlideIndex((i) => (i + 1) % shrineSlides.length), 4500);
    return () => window.clearInterval(id);
  }, []);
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
  const [tasbihMode, setTasbihMode] = useState<'salawat' | 'zahra'>('salawat');
  const [tasbih, setTasbih] = useState<number>(() =>
    safeReadStorage<number>('sadra_tasbih', 0)
  );
  const [zahraCount, setZahraCount] = useState<number>(() =>
    safeReadStorage<number>('sadra_tasbih_zahra', 0)
  );

  const todayKey = tehranDateKey(0);
  const [dailyState, setDailyState] = useState<DailyState>(() =>
    safeReadStorage<DailyState>('sadra_daily_v1', { days: {}, streak: 0, last: '' })
  );
  const [zekrCount, setZekrCount] = useState<number>(() => {
    const saved = safeReadStorage<{ date: string; count: number }>('sadra_daily_zekr_v1', {
      date: '',
      count: 0,
    });
    return saved.date === todayKey ? saved.count : 0;
  });

  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [callCenterOpen, setCallCenterOpen] = useState(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('callInvite') === '1'
  );
  const [dailyReminder, setDailyReminder] = useState<DailyReminderPrefs>(() =>
    safeReadStorage<DailyReminderPrefs>('sadra_daily_reminder', {
      enabled: false,
      time: '08:00',
    })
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
    }, 1000);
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

  const todayDone = dailyState.days[todayKey] || [];
  const pct = Math.round((todayDone.length / DAILY_TASKS.length) * 100);
  const ringOffset = 113.1 - (113.1 * pct) / 100;

  const currentLevel =
    DAILY_LEVELS.find((l) => dailyState.streak >= l.min) || DAILY_LEVELS[DAILY_LEVELS.length - 1];
  const todayZekrList = DAILY_ZEKRS[new Date().getDay()] || DAILY_ZEKRS[3];
  const todayZekr = todayZekrList[new Date().getDate() % 2];

  // Last 7 days dot strip
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const offset = -(6 - i);
    const dt = new Date();
    dt.setDate(dt.getDate() + offset);
    const key = tehranDateKey(offset);
    const doneCount = (dailyState.days[key] || []).length;
    return {
      key,
      label: FA_WEEKDAYS_SHORT[dt.getDay()],
      isToday: offset === 0,
      doneCount,
    };
  });

  const markAttendance = (nextDays: Record<string, string[]>, current: DailyState): DailyState => {
    if (current.last === todayKey) {
      return { ...current, days: nextDays };
    }
    const yesterday = tehranDateKey(-1);
    const nextStreak = current.last === yesterday ? current.streak + 1 : 1;
    return {
      days: nextDays,
      streak: nextStreak,
      last: todayKey,
    };
  };

  const toggleDailyTask = (taskId: string) => {
    const cur = dailyState.days[todayKey] || [];
    const exists = cur.includes(taskId);
    const updatedList = exists ? cur.filter((x) => x !== taskId) : [...cur, taskId];
    const nextDays = { ...dailyState.days, [todayKey]: updatedList };
    const next = exists ? { ...dailyState, days: nextDays } : markAttendance(nextDays, dailyState);
    setDailyState(next);
    safeWriteStorage('sadra_daily_v1', next);
    navigator.vibrate?.(8);
  };

  const bumpDailyZekr = () => {
    if (zekrCount >= ZEK_TARGET) return;
    const nextCount = zekrCount + 1;
    setZekrCount(nextCount);
    safeWriteStorage('sadra_daily_zekr_v1', { date: todayKey, count: nextCount });
    navigator.vibrate?.(10);
    if (nextCount === ZEK_TARGET) {
      if (!todayDone.includes('zekr')) {
        toggleDailyTask('zekr');
      }
      onToast('ذکر روزانه ۳۳ مرتبه کامل شد.', 'ok');
    }
  };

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

  const saveDailyReminder = async (enabled: boolean) => {
    if (enabled && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    const next: DailyReminderPrefs = { enabled, time: dailyReminder.time || '08:00' };
    setDailyReminder(next);
    safeWriteStorage('sadra_daily_reminder', next);
    setReminderModalOpen(false);
    onToast(
      enabled
        ? `یادآور روزانه برای ساعت ${toFaDigits(next.time)} ذخیره شد.`
        : 'یادآور روزانه خاموش شد.',
      enabled ? 'ok' : 'info'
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
    if (tasbihMode === 'salawat') {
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
    <div className="flex flex-col gap-5">
      <div className="flex justify-center" dir="rtl">
        <PWAInstallButton />
      </div>
      {(() => {
        const hasAnnouncements = announcements.length > 0;
        const item = hasAnnouncements ? announcements[announcementIndex % announcements.length] : null;
        return (
          <section dir="rtl" aria-live="polite" className="order-0 rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200">
              <Megaphone className="w-4 h-4 shrink-0" />
              <h3 className="text-xs sm:text-sm font-black">برنامه و اطلاعیه‌های فعال کاروان صدرا</h3>
              {hasAnnouncements && <span className="mr-auto text-[10px] font-bold tabular-nums">{toFaDigits(announcementIndex + 1)} / {toFaDigits(announcements.length)}</span>}
            </div>
            <div className="relative overflow-hidden rounded-xl border border-emerald-200/80 dark:border-emerald-900/60">
              <img
                key={shrineSlideIndex}
                src={shrineSlides[shrineSlideIndex].src}
                alt={shrineSlides[shrineSlideIndex].alt}
                className="w-full aspect-[16/9] object-cover transition-opacity duration-700 ease-in-out"
                loading="lazy"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 to-transparent px-3 pt-8 pb-3 flex items-end justify-between gap-2">
                <span className="text-xs font-bold text-white">{shrineSlides[shrineSlideIndex].alt}</span>
                <span className="shrink-0 text-[10px] text-white/90">{toFaDigits(shrineSlideIndex + 1)} / {toFaDigits(shrineSlides.length)}</span>
              </div>
              <div className="absolute top-3 left-3 flex gap-1.5">
                {shrineSlides.map((slide, i) => <button key={slide.src} type="button" aria-label={`نمایش تصویر ${i + 1}`} onClick={() => setShrineSlideIndex(i)} className={`h-1.5 rounded-full transition-all ${i === shrineSlideIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/60'}`} />)}
              </div>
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
      {approvedPlans.length > 0 && (
        <section className="rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200">
            <Megaphone className="w-4 h-4 shrink-0" />
            <h3 className="text-xs sm:text-sm font-black">برنامه و اطلاعیه‌های فعال کاروان صدرا</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {approvedPlans.slice(0, 4).map((p) => (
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

      {/* Quick Tools Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {(
          [
            { id: 'iraq', label: 'اعمال و مفاتیح', sub: 'زیارات کامل حرم‌ها', icon: BookOpen },
            { id: 'maps', label: 'نقشه اماکن', sub: 'مسیریاب نشان و گوگل', icon: MapPin },
            { id: 'flights', label: 'پرواز من', sub: 'ثبت گروهی و تابلو', icon: Plane },
            { id: 'translate', label: 'مترجم عراقی', sub: 'گفتگو و تلفظ صوتی', icon: Languages },
            { id: 'fx', label: 'ارز و مخارج', sub: 'دینار، تومان و هزینه', icon: Wallet },
            { id: 'guides', label: 'راهنمای سفر', sub: 'گذرنامه و عوارض', icon: Compass },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-right hover:border-teal-600 transition flex flex-col gap-2"
            >
              <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 grid place-items-center group-hover:bg-teal-700 group-hover:text-white transition">
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-black">{item.label}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.sub}</div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Prayer Schedule + Daily Companion Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Prayer Times Card */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black">اوقات شرعی امروز ({activeCity.shortName})</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">محاسبه دقیق به افق عراق</p>
            </div>
            <button
              type="button"
              onClick={() => {
                playSoftAdhanChime();
                onToast('پخش آزمایشی نوای یادآور اذان انجام شد.', 'info');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Volume2 className="w-3.5 h-3.5 text-teal-600" />
              تست صدا
            </button>
          </div>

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
            <button
              type="button"
              onClick={enableAdhan}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                adhanPrefs.enabled
                  ? 'bg-emerald-700 text-white'
                  : 'bg-teal-700 hover:bg-teal-800 text-white'
              }`}
            >
              {adhanPrefs.enabled ? 'یادآور فعال است ✓' : 'فعال‌سازی یادآور'}
            </button>
          </div>
        </section>

        {/* Daily Pilgrim Companion ("برنامه روزانه زائر") */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black">همراه روزانه زائر</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {currentLevel.name} ·{' '}
                <strong className="text-teal-700 dark:text-teal-300 tabular-nums">
                  {toFaDigits(dailyState.streak)} روز پیاپی
                </strong>
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setReminderModalOpen(true)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold transition ${
                  dailyReminder.enabled
                    ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span>{dailyReminder.enabled ? toFaDigits(dailyReminder.time) : 'یادآور روزانه'}</span>
              </button>
              <div className="relative w-12 h-12 grid place-items-center shrink-0">
                <svg viewBox="0 0 44 44" className="w-12 h-12 -rotate-90">
                  <circle
                    cx="22"
                    cy="22"
                    r="18"
                    fill="none"
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeWidth="4"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r="18"
                    fill="none"
                    stroke="currentColor"
                    className="text-amber-500 transition-all duration-300"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray="113.1"
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <span className="absolute text-[11px] font-black tabular-nums">
                  {toFaDigits(todayDone.length)}/{toFaDigits(DAILY_TASKS.length)}
                </span>
              </div>
            </div>
          </div>

          {/* 7-Day Attendance Strip */}
          <div className="grid grid-cols-7 gap-1.5">
            {last7Days.map((d) => {
              const allDone = d.doneCount >= DAILY_TASKS.length;
              const partial = d.doneCount > 0 && !allDone;
              return (
                <div
                  key={d.key}
                  className={`rounded-xl py-1.5 text-center border text-[11px] font-extrabold ${
                    allDone
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : partial
                        ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-800'
                        : d.isToday
                          ? 'bg-teal-50 dark:bg-teal-950/30 border-teal-300 dark:border-teal-800 text-teal-800 dark:text-teal-200'
                          : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/60 dark:border-slate-800 text-slate-400'
                  }`}
                >
                  <div>{d.label}</div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {DAILY_TASKS.map((t) => {
              const checked = todayDone.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleDailyTask(t.id)}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-right text-xs font-bold transition ${
                    checked
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-md grid place-items-center shrink-0 ${
                      checked
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <span className={checked ? 'line-through opacity-75' : ''}>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-500 dark:text-slate-400">ذکر امروز: {todayZekr}</span>
              <span className="font-black text-amber-600 dark:text-amber-400 tabular-nums">
                {toFaDigits(Math.min(zekrCount, ZEK_TARGET))} از {toFaDigits(ZEK_TARGET)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all"
                  style={{ width: `${Math.min(100, Math.round((zekrCount / ZEK_TARGET) * 100))}%` }}
                />
              </div>
              <button
                type="button"
                onClick={bumpDailyZekr}
                disabled={zekrCount >= ZEK_TARGET}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-slate-950 text-xs font-black"
              >
                {zekrCount >= ZEK_TARGET ? 'تکمیل شد' : 'ذکر گفتم +'}
              </button>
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

      {/* Daily Reminder Time Picker Modal */}
      {reminderModalOpen && (
        <div
          className="fixed inset-0 z-[105] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReminderModalOpen(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black">تنظیم یادآور روزانه اعمال</h4>
              <button type="button" onClick={() => setReminderModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-5">
              ساعت دلخواه را انتخاب کنید تا هر روز (به وقت تهران) یادآوری قرائت ذکر و زیارت روزانه نمایش داده شود.
            </p>
            <input
              type="time"
              value={dailyReminder.time}
              onChange={(e) =>
                setDailyReminder({ ...dailyReminder, time: e.target.value })
              }
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num text-center"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => saveDailyReminder(true)}
                className="flex-1 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-black"
              >
                ذخیره و فعال‌سازی
              </button>
              {dailyReminder.enabled && (
                <button
                  type="button"
                  onClick={() => saveDailyReminder(false)}
                  className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-extrabold"
                >
                  خاموش
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <CallCenterPreview open={callCenterOpen} onClose={() => setCallCenterOpen(false)} />
    </div>
  );
}
