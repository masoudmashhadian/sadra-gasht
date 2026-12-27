import { useEffect, useRef, useState } from 'react';
import { Play, Volume2 } from 'lucide-react';

const ADHAN_AUDIO_URL = 'https://ashora.ir/download/azan/Qalvash.mp3';
const ADHAN_SOURCE_PAGE = 'https://shiamedia.com/play-nmy5f';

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
  const [lastStatus, setLastStatus] = useState('برای پخش خودکار، ابتدا یک‌بار پخش آزمایشی را لمس کنید.');

  const playFullAdhan = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      setAudioError(false);
      audio.currentTime = 0;
      await audio.play();
      setPlaying(true);
      setLastStatus('پخش اذان راغب مصطفی غلوش آغاز شد.');
    } catch {
      setAudioError(true);
      setLastStatus('پخش مستقیم در این مرورگر ممکن نشد؛ پیوند منبع جایگزین را باز کنید.');
    }
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => { setPlaying(false); setLastStatus('پخش اذان به پایان رسید.'); };
    const onError = () => { setAudioError(true); setLastStatus('منبع صوتی پاسخ نداد؛ از پیوند جایگزین استفاده کنید.'); };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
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
      setLastStatus(`${scheduled.label} در ${cityName}: تلاش برای پخش اذان کامل.`);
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
          اذان کامل استاد راغب مصطفی غلوش
        </div>
        <button type="button" onClick={() => void playFullAdhan()} className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800">
          <Play className="h-3.5 w-3.5" />
          {playing ? 'پخش دوباره اذان' : 'پخش آزمایشی اذان'}
        </button>
      </div>
      <audio ref={audioRef} src={ADHAN_AUDIO_URL} preload="none" controls playsInline className="w-full" />
      <p className="text-[11px] leading-5 text-slate-600 dark:text-slate-300">{lastStatus}</p>
      {audioError && <a className="text-xs font-bold text-teal-800 underline dark:text-teal-300" href={ADHAN_SOURCE_PAGE} target="_blank" rel="noopener noreferrer">باز کردن پخش اذان در منبع جایگزین</a>}
      {enabled && <p className="text-[10px] leading-5 text-amber-800 dark:text-amber-300">یادآور فعال است؛ پخش زمان‌بندی‌شده فقط تا وقتی مرورگر اجازه اجرای صفحه را بدهد قابل اتکاست. برای بیدارباش هنگام بسته‌بودن کامل برنامه، نسخه بومی اندروید لازم است.</p>}
    </div>
  );
}
