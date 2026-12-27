import { useEffect, useRef, useState } from 'react';
import { Play, Square, Volume2 } from 'lucide-react';

const ADHAN_AUDIO_URL = 'https://ashora.ir/download/azan/Qalvash.mp3';
const MAX_PLAY_SECONDS = 60;

type Props = {
  enabled: boolean;
  fajr: boolean;
  dhuhr: boolean;
  maghrib: boolean;
  cityName: string;
  times: { fajr: string; dhuhr: string; maghrib: string };
};

function baghdadClock() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Baghdad',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date()).reduce<Record<string, string>>((acc, p) => {
    if (p.type !== 'literal') acc[p.type] = p.value;
    return acc;
  }, {});
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

export function AdhanAudioPlayer({ enabled, fajr, dhuhr, maghrib, cityName, times }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [lastStatus, setLastStatus] = useState('برای پخش آزمایشی، دکمه پخش را لمس کنید.');

  const stopAdhan = (automatic = false) => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setPlaying(false);
    setLastStatus(automatic
      ? 'پخش اذان پس از ۶۰ ثانیه به‌طور خودکار متوقف شد.'
      : 'پخش اذان متوقف شد.');
  };

  const playShortAdhan = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      setAudioError(false);
      audio.currentTime = 0;
      await audio.play();
      setPlaying(true);
      setLastStatus('پخش کوتاه اذان آغاز شد؛ حداکثر زمان پخش ۶۰ ثانیه است.');
    } catch {
      setAudioError(true);
      setLastStatus('پخش آنلاین اذان در این لحظه ممکن نشد؛ اتصال اینترنت را بررسی کنید.');
    }
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      setPlaying(false);
      setLastStatus('پخش اذان به پایان رسید.');
    };
    const onTimeUpdate = () => {
      if (audio.currentTime >= MAX_PLAY_SECONDS) {
        audio.pause();
        audio.currentTime = 0;
        setPlaying(false);
        setLastStatus('پخش اذان پس از ۶۰ ثانیه به‌طور خودکار متوقف شد.');
      }
    };
    const onError = () => {
      setAudioError(true);
      setPlaying(false);
      setLastStatus('منبع پخش آنلاین اذان پاسخ نداد؛ کمی بعد دوباره تلاش کنید.');
    };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('error', onError);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('error', onError);
      audio.pause();
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const check = async () => {
      const now = baghdadClock();
      const scheduled = [
        { key: 'fajr', label: 'اذان صبح', time: times.fajr, active: fajr },
        { key: 'dhuhr', label: 'اذان ظهر', time: times.dhuhr, active: dhuhr },
        { key: 'maghrib', label: 'اذان مغرب', time: times.maghrib, active: maghrib },
      ].find(item => item.active && item.time === now.time);
      if (!scheduled) return;
      const playedKey = `sadra_adhan_played_${now.date}_${scheduled.key}_${now.time}`;
      if (localStorage.getItem('sadra_adhan_last_played') === playedKey) return;
      localStorage.setItem('sadra_adhan_last_played', playedKey);
      setLastStatus(`${scheduled.label} در ${cityName}: پخش کوتاه اذان.`);
      const audio = audioRef.current;
      if (audio) {
        try {
          audio.currentTime = 0;
          await audio.play();
          setPlaying(true);
          return;
        } catch { /* browser may block scheduled playback without a prior user gesture */ }
      }
      if ('Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator) {
        void navigator.serviceWorker.ready.then(reg => reg.showNotification('وقت اذان', {
          body: `${scheduled.label} به افق ${cityName}. برای شنیدن اذان، همیار سفر را باز کنید.`,
          icon: '/pwa-192x192.png',
          tag: playedKey,
          data: { url: '/sadra-gasht/' },
        })).catch(() => undefined);
      }
      setLastStatus('مرورگر اجازه پخش خودکار نداد؛ اعلان یادآوری نمایش داده شد.');
    };
    void check();
    const timer = window.setInterval(() => { void check(); }, 15000);
    return () => window.clearInterval(timer);
  }, [enabled, fajr, dhuhr, maghrib, cityName, times.fajr, times.dhuhr, times.maghrib]);

  return (
    <div dir="rtl" className="space-y-2 rounded-xl border border-teal-200 bg-teal-50/70 p-3 dark:border-teal-900 dark:bg-teal-950/30">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-100">
          <Volume2 className="h-4 w-4 text-teal-700 dark:text-teal-300" />
          پخش آنلاین اذان استاد راغب مصطفی غلوش
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void playShortAdhan()} disabled={playing} className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50">
            <Play className="h-3.5 w-3.5" />
            پخش آزمایشی
          </button>
          {playing && (
            <button type="button" onClick={() => stopAdhan(false)} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-300">
              <Square className="h-3.5 w-3.5" />
              قطع اذان
            </button>
          )}
        </div>
      </div>
      <audio
        ref={audioRef}
        src={ADHAN_AUDIO_URL}
        preload="none"
        playsInline
        controls={false}
        controlsList="nodownload noplaybackrate"
        onContextMenu={event => event.preventDefault()}
      />
      <p className="text-[11px] leading-5 text-slate-600 dark:text-slate-300">{lastStatus}</p>
      <p className="text-[10px] leading-5 text-slate-500 dark:text-slate-400">این فقط پیش‌شنوای آنلاین اذان است، نه پخش کامل. برای شنیدن نمونه، دکمه بالا را بزنید؛ صدا حداکثر پس از ۶۰ ثانیه خودکار قطع می‌شود و با «قطع اذان» هم می‌توانید زودتر متوقفش کنید. برای یادآوری زمان اذان، کلید جداگانه «فعال کردن / غیرفعال کردن» را در همین بخش تنظیم کنید.</p>
      {audioError && <p className="text-xs font-bold text-rose-700 dark:text-rose-300">پخش‌کننده به فایل صوتی دسترسی پیدا نکرد.</p>}
      {enabled && <p className="text-[10px] leading-5 text-amber-800 dark:text-amber-300">یادآور فعال است؛ پخش زمان‌بندی‌شده فقط تا وقتی مرورگر اجازه اجرای صفحه را بدهد قابل اتکاست. برای بیدارباش هنگام بسته‌بودن کامل برنامه، نسخه بومی اندروید لازم است.</p>}
    </div>
  );
}
