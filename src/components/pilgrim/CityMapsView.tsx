import { useState } from 'react';
import { MapPin, ExternalLink, Compass } from 'lucide-react';
import { SADRA_CITY_MAPS } from '@/src/data/cityMaps';
import { toFaDigits } from '@/src/utils/jalali';

export function CityMapsView() {
  const [city, setCity] = useState<'najaf' | 'karbala' | 'kazemain' | 'samarra'>('najaf');
  const data = SADRA_CITY_MAPS[city];
  const cityQuery = `${data.title}، عراق`;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black">{data.title}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{data.sub}</p>
          </div>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(
              [
                ['najaf', 'نجف'],
                ['karbala', 'کربلا'],
                ['kazemain', 'کاظمین'],
                ['samarra', 'سامرا'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCity(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  city === id
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <a
            href={`https://nshn.ir/?lat=${data.lat}&lng=${data.lon}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold transition"
          >
            <MapPin className="w-4 h-4" />
            مسیریابی شهر در نشان
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cityQuery)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold transition"
          >
            <Compass className="w-4 h-4" />
            مسیریابی در Google Maps
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {data.places.map((p, idx) => (
          <article
            key={p.name}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-black grid place-items-center shrink-0 tabular-nums">
                {toFaDigits(idx + 1)}
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-black leading-6">{p.name}</h3>
                <p className="text-xs leading-6 text-slate-600 dark:text-slate-300 mt-1">{p.desc}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={`https://nshn.ir/?lat=${p.lat}&lng=${p.lon}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-center py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold transition"
              >
                نشان ↗
              </a>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                  `${p.name}، ${cityQuery}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-center py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold transition"
              >
                Google Maps ↗
              </a>
            </div>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div>
          <span className="text-xs font-bold text-amber-600 dark:text-amber-400">روایت تاریخی شهر</span>
          <h3 className="text-base font-black mt-0.5">{data.story_title}</h3>
        </div>
        <div className="space-y-2.5">
          {data.story.map((paragraph, i) => (
            <p
              key={i}
              className="text-xs sm:text-sm leading-7 text-slate-700 dark:text-slate-300 text-justify"
            >
              {paragraph}
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}
