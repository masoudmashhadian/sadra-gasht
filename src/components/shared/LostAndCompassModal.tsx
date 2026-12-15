import { useEffect, useState } from 'react';
import { Compass, MapPin, Navigation, Phone, X, Save, LocateFixed, Check } from 'lucide-react';
import { HARAM_COORDS } from '@/src/data/pilgrimageData';
import { HotelCardInfo } from '@/src/types/app';
import { haversineDistanceAndBearing } from '@/src/utils/prayerTimes';
import { toFaDigits } from '@/src/utils/jalali';

interface LostAndCompassModalProps {
  open: boolean;
  initialTab?: 'card' | 'compass';
  hotelInfo: HotelCardInfo;
  onSaveHotelInfo: (info: HotelCardInfo) => void;
  onClose: () => void;
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

export function LostAndCompassModal({
  open,
  initialTab = 'card',
  hotelInfo,
  onSaveHotelInfo,
  onClose,
  onToast,
}: LostAndCompassModalProps) {
  const [mode, setMode] = useState<'card' | 'compass'>(initialTab);
  const [cityKey, setCityKey] = useState<'najaf' | 'karbala' | 'kazemain'>('karbala');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<HotelCardInfo>(hotelInfo);

  // Compass / Radar state
  const [targetKey, setTargetKey] = useState<string>('imam_hussain');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [heading, setHeading] = useState<number>(0);

  useEffect(() => {
    setMode(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    setDraft(hotelInfo);
  }, [hotelInfo]);

  useEffect(() => {
    if (!open || mode !== 'compass') return;
    const onOrient = (e: DeviceOrientationEvent) => {
      const webkitHeading = (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkitHeading === 'number') {
        setHeading(webkitHeading);
      } else if (typeof e.alpha === 'number') {
        setHeading((360 - e.alpha) % 360);
      }
    };
    window.addEventListener('deviceorientation', onOrient);
    return () => window.removeEventListener('deviceorientation', onOrient);
  }, [open, mode]);

  if (!open) return null;

  const activeHotelName =
    cityKey === 'najaf'
      ? hotelInfo.hotelNajaf
      : cityKey === 'kazemain'
        ? hotelInfo.hotelKazemain
        : hotelInfo.hotelKarbala;
  const activeHotelAddr =
    cityKey === 'najaf'
      ? hotelInfo.addrNajaf
      : cityKey === 'kazemain'
        ? hotelInfo.addrKazemain
        : hotelInfo.addrKarbala;

  const captureGps = () => {
    if (!navigator.geolocation) {
      onToast('موقعیت‌یاب در این مرورگر در دسترس نیست.', 'warn');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGpsLoading(false);
        onToast('موقعیت GPS ثبت شد.', 'ok');
      },
      () => {
        setGpsLoading(false);
        onToast('دسترسی به موقعیت مکانی فعال نیست.', 'warn');
      },
      { enableHighAccuracy: true, timeout: 9000 }
    );
  };

  const target = HARAM_COORDS[targetKey] || HARAM_COORDS.imam_hussain;
  const radarCalc = coords
    ? haversineDistanceAndBearing(coords.lat, coords.lng, target.lat, target.lng)
    : null;
  const relativeAngle = radarCalc ? (radarCalc.bearingDeg - heading + 360) % 360 : 0;

  const handleSaveHotel = () => {
    onSaveHotelInfo(draft);
    setEditing(false);
    onToast('کارت هتل و کاروان ذخیره شد.', 'ok');
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <header className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('card')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                mode === 'card'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              کارت گمشدگان (عربی)
            </button>
            <button
              type="button"
              onClick={() => setMode('compass')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                mode === 'compass'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              قطب‌نما و رادار حرم
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 grid place-items-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {mode === 'card' ? (
            <>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(['karbala', 'najaf', 'kazemain'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCityKey(c)}
                    className={`py-2 rounded-lg text-xs font-extrabold transition ${
                      cityKey === c
                        ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {c === 'karbala' ? 'کربلا' : c === 'najaf' ? 'نجف' : 'کاظمین'}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl border-2 border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/20 p-5 text-center space-y-3">
                <p className="text-xs font-bold text-rose-700 dark:text-rose-300">
                  این صفحه را به راننده یا پلیس عراق نشان دهید
                </p>
                <div className="font-arabic text-2xl font-bold text-slate-900 dark:text-white leading-relaxed">
                  أني زائر إيراني وتِيهِت. أرجو إيصالي إلى هذا الفُندُق:
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 p-4 space-y-1.5">
                  <div className="text-base font-black text-slate-900 dark:text-white">
                    {activeHotelName}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {activeHotelAddr}
                  </div>
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-slate-500">
                    <span>{hotelInfo.caravan}</span>
                    <span>·</span>
                    <span>{hotelInfo.guide}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <a
                    href={`tel:${hotelInfo.phone}`}
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-700 text-white text-xs font-extrabold"
                  >
                    <Phone className="w-4 h-4" />
                    تماس با مدیر ({hotelInfo.phone})
                  </a>
                  <a
                    href="tel:02174405"
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-extrabold"
                  >
                    <Phone className="w-4 h-4" />
                    پشتیبانی صدرا (۰۲۱-۷۴۴۰۵)
                  </a>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold">ویرایش اطلاعات هتل و کاروان من</span>
                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    className="text-xs font-bold text-teal-700 dark:text-teal-300"
                  >
                    {editing ? 'انصراف' : 'تغییر مشخصات'}
                  </button>
                </div>

                {editing && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        value={draft.caravan}
                        onChange={(e) => setDraft({ ...draft, caravan: e.target.value })}
                        placeholder="نام کاروان"
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                      <input
                        value={draft.guide}
                        onChange={(e) => setDraft({ ...draft, guide: e.target.value })}
                        placeholder="نام مدیر یا راهنما"
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                    </div>
                    <input
                      value={draft.phone}
                      onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                      placeholder="شماره تماس مدیر"
                      dir="ltr"
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-left"
                    />
                    <input
                      value={draft.hotelKarbala}
                      onChange={(e) => setDraft({ ...draft, hotelKarbala: e.target.value })}
                      placeholder="نام هتل کربلا"
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                    <input
                      value={draft.addrKarbala}
                      onChange={(e) => setDraft({ ...draft, addrKarbala: e.target.value })}
                      placeholder="آدرس هتل کربلا"
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                    <input
                      value={draft.hotelNajaf}
                      onChange={(e) => setDraft({ ...draft, hotelNajaf: e.target.value })}
                      placeholder="نام هتل نجف"
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                    <input
                      value={draft.addrNajaf}
                      onChange={(e) => setDraft({ ...draft, addrNajaf: e.target.value })}
                      placeholder="آدرس هتل نجف"
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleSaveHotel}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-extrabold"
                    >
                      <Save className="w-4 h-4" />
                      ذخیره مشخصات کارت
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  مقصد یا جهت موردنظر را انتخاب کنید
                </label>
                <select
                  value={targetKey}
                  onChange={(e) => setTargetKey(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  {Object.values(HARAM_COORDS).map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.label} ({pt.city})
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-5 flex flex-col items-center gap-4">
                <div className="relative w-44 h-44 rounded-full border-2 border-teal-600/30 bg-white dark:bg-slate-900 grid place-items-center">
                  <span className="absolute top-2 text-[11px] font-black text-slate-400">شمال</span>
                  <span className="absolute bottom-2 text-[11px] font-black text-slate-400">جنوب</span>
                  <span className="absolute right-2.5 text-[11px] font-black text-slate-400">شرق</span>
                  <span className="absolute left-2.5 text-[11px] font-black text-slate-400">غرب</span>
                  <div
                    className="transition-transform duration-300"
                    style={{ transform: `rotate(${relativeAngle}deg)` }}
                  >
                    <Navigation className="w-12 h-12 text-teal-600 dark:text-teal-400 fill-teal-600/20" />
                  </div>
                </div>

                {radarCalc ? (
                  <div className="text-center space-y-1">
                    <div className="text-lg font-black text-teal-700 dark:text-teal-300 tabular-nums">
                      {radarCalc.distanceMeters >= 1000
                        ? `${toFaDigits((radarCalc.distanceMeters / 1000).toFixed(1))} کیلومتر`
                        : `${toFaDigits(Math.round(radarCalc.distanceMeters))} متر`}{' '}
                      تا {target.label}
                    </div>
                    <p className="text-xs text-slate-500 tabular-nums">
                      زاویه جهت: {toFaDigits(Math.round(radarCalc.bearingDeg))} درجه
                    </p>
                  </div>
                ) : (
                  <div className="text-center space-y-1">
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      برای محاسبه فاصله و زاویه دقیق، موقعیت GPS را ثبت کنید
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={captureGps}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-extrabold"
                >
                  {coords ? <Check className="w-4 h-4" /> : <LocateFixed className="w-4 h-4" />}
                  {gpsLoading ? 'در حال دریافت موقعیت...' : 'به‌روزرسانی موقعیت GPS'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`https://nshn.ir/?lat=${target.lat}&lng=${target.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold"
                >
                  <MapPin className="w-4 h-4" />
                  مسیریابی در نشان
                </a>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-800 text-white text-xs font-extrabold"
                >
                  <Compass className="w-4 h-4" />
                  مسیریابی در Google Maps
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
