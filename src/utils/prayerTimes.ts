import { CityInfo, PrayerTimes } from '@/src/types/app';
import { toFaDigits } from './jalali';

const d2r = (deg: number) => (deg * Math.PI) / 180;
const r2d = (rad: number) => (rad * 180) / Math.PI;

export function iraqDateParts(): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Baghdad',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .formatToParts(new Date())
    .reduce<Record<string, string>>((acc, p) => {
      if (p.type !== 'literal') acc[p.type] = p.value;
      return acc;
    }, {});

  return {
    y: Number(parts.year),
    m: Number(parts.month),
    d: Number(parts.day),
  };
}

export function getTimeInTimeZone(timeZone: string): {
  hh: number;
  mm: number;
  ss: number;
  formatted: string;
} {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .formatToParts(new Date())
    .reduce<Record<string, string>>((acc, p) => {
      if (p.type !== 'literal') acc[p.type] = p.value;
      return acc;
    }, {});

  const hh = Number(parts.hour) % 24;
  const mm = Number(parts.minute);
  const ss = Number(parts.second);
  return {
    hh,
    mm,
    ss,
    formatted: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`,
  };
}

export function calcShiaPrayerTimes(
  lat: number,
  lng: number,
  dateOverride?: { y: number; m: number; d: number }
): PrayerTimes {
  const { y, m, d } = dateOverride || iraqDateParts();
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  const jd =
    d +
    Math.floor((153 * mm + 2) / 5) +
    365 * yy +
    Math.floor(yy / 4) -
    Math.floor(yy / 100) +
    Math.floor(yy / 400) -
    32045;
  const D = jd - 2451545.0;
  const g = (357.529 + 0.98560028 * D) % 360;
  const q = (280.459 + 0.98564736 * D) % 360;
  const L =
    (q + 1.915 * Math.sin(d2r(g)) + 0.02 * Math.sin(d2r(2 * g))) % 360;
  const e = 23.439 - 0.00000036 * D;
  let RA =
    r2d(Math.atan2(Math.cos(d2r(e)) * Math.sin(d2r(L)), Math.cos(d2r(L)))) /
    15;
  RA = (RA + 24) % 24;
  let EqT = q / 15 - RA;
  if (EqT > 12) EqT -= 24;
  if (EqT < -12) EqT += 24;
  const decl = r2d(Math.asin(Math.sin(d2r(e)) * Math.sin(d2r(L))));
  const noon = 12 + 3 - lng / 15 - EqT;

  const hourAngle = (alt: number) => {
    const c =
      (Math.sin(d2r(alt)) - Math.sin(d2r(lat)) * Math.sin(d2r(decl))) /
      (Math.cos(d2r(lat)) * Math.cos(d2r(decl)));
    return r2d(Math.acos(Math.max(-1, Math.min(1, c)))) / 15;
  };

  const fajrH = noon - hourAngle(-16);
  const imsakH = fajrH - 10 / 60;
  const sunriseH = noon - hourAngle(-0.833);
  const sunsetH = noon + hourAngle(-0.833);
  const maghribH = noon + hourAngle(-4);
  const ishaH = noon + hourAngle(-14);
  const midnightH = (maghribH + 24 + fajrH) / 2;

  const fmt = (h: number) => {
    const norm = ((h % 24) + 24) % 24;
    const total = Math.round(norm * 60);
    const hh = Math.floor(total / 60) % 24;
    const min = total % 60;
    return `${String(hh).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  };

  return {
    imsak: fmt(imsakH),
    fajr: fmt(fajrH),
    sunrise: fmt(sunriseH),
    dhuhr: fmt(noon),
    sunset: fmt(sunsetH),
    maghrib: fmt(maghribH),
    midnight: fmt(midnightH),
  };
}

export function getNextPrayerCountdown(city: Pick<CityInfo, 'lat' | 'lon'>): {
  label: string;
  time: string;
  remainingLabel: string;
} {
  const pt = calcShiaPrayerTimes(city.lat, city.lon);
  const nowIraq = getTimeInTimeZone('Asia/Baghdad');
  const nowMin = nowIraq.hh * 60 + nowIraq.mm;

  const schedule = [
    { label: 'اذان صبح', time: pt.fajr },
    { label: 'طلوع آفتاب', time: pt.sunrise },
    { label: 'اذان ظهر', time: pt.dhuhr },
    { label: 'غروب آفتاب', time: pt.sunset },
    { label: 'اذان مغرب', time: pt.maghrib },
    { label: 'نیمه‌شب شرعی', time: pt.midnight },
  ].map((item) => {
    const [h, m] = item.time.split(':').map(Number);
    return { ...item, min: h * 60 + m };
  });

  let next = schedule.find((item) => item.min > nowMin);
  let diffMin = 0;
  if (next) {
    diffMin = next.min - nowMin;
  } else {
    next = schedule[0];
    diffMin = 24 * 60 - nowMin + next.min;
  }

  const hh = Math.floor(diffMin / 60);
  const mm = diffMin % 60;
  const remainingLabel =
    hh > 0
      ? `${toFaDigits(hh)} ساعت و ${toFaDigits(mm)} دقیقه مانده`
      : `${toFaDigits(mm)} دقیقه مانده`;

  return {
    label: next.label,
    time: next.time,
    remainingLabel,
  };
}

export function haversineDistanceAndBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): { distanceMeters: number; bearingDeg: number } {
  const R = 6371000;
  const phi1 = d2r(lat1);
  const phi2 = d2r(lat2);
  const dPhi = d2r(lat2 - lat1);
  const dLambda = d2r(lon2 - lon1);

  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceMeters = R * c;

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const bearingDeg = ((r2d(Math.atan2(y, x)) % 360) + 360) % 360;

  return { distanceMeters, bearingDeg };
}

export function playSoftAdhanChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [392, 440, 493.88, 523.25, 440];
    let t = ctx.currentTime + 0.05;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (idx === 4 ? 0.65 : 0.38));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + (idx === 4 ? 0.7 : 0.4));
      t += idx === 4 ? 0.7 : 0.34;
    });
  } catch {
    // Ignore audio context block when user hasn't interacted yet
  }
}
