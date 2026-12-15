import { useState } from 'react';
import { Mic, Volume2, Copy, Eraser, Languages, Search } from 'lucide-react';
import {
  IRAQ_PHRASES,
  IRAQI_EXACT_PAIRS,
  OFFLINE_WORD_MAP,
  colloquializeIraqiArabic,
} from '@/src/data/pilgrimageData';

interface TranslatorViewProps {
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

function cleanText(v: string): string {
  return String(v || '')
    .trim()
    .replace(/[،,.!؟?؛:]/g, '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function detectDirection(text: string, mode: 'auto' | 'fa' | 'ar'): 'fa-ar' | 'ar-fa' {
  if (mode === 'fa') return 'fa-ar';
  if (mode === 'ar') return 'ar-fa';
  if (/[پچژگ]/.test(text)) return 'fa-ar';
  if (/[\u064B-\u065F]|ة|ى|ؤ|ئ/.test(text) || /\b(شنو|وين|بيش|شگد|ماكو|چاي|مي|فندق|آني)\b/.test(text)) {
    return 'ar-fa';
  }
  return 'fa-ar';
}

export function TranslatorView({ onToast }: TranslatorViewProps) {
  const [sourceMode, setSourceMode] = useState<'auto' | 'fa' | 'ar'>('auto');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [sourceBadge, setSourceBadge] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);

  const [phraseCat, setPhraseCat] = useState<'all' | 'taxi' | 'hotel' | 'shop' | 'sos' | 'general'>('all');
  const [phraseSearch, setPhraseSearch] = useState('');

  const speak = (text: string, lang: 'ar-IQ' | 'fa-IR') => {
    if (!('speechSynthesis' in window)) {
      onToast('پخش صوت در این مرورگر پشتیبانی نمی‌شود.', 'warn');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = lang === 'ar-IQ' ? 0.88 : 0.94;
    window.speechSynthesis.speak(utter);
  };

  const runTranslate = async () => {
    const q = input.trim();
    if (!q) {
      onToast('متنی برای ترجمه بنویسید.', 'warn');
      return;
    }

    const dir = detectDirection(q, sourceMode);
    const norm = cleanText(q);

    // 1. Check exact Iraqi pairs first
    for (const pair of IRAQI_EXACT_PAIRS) {
      const list = dir === 'fa-ar' ? pair.fa : pair.back;
      if (list.some((x) => cleanText(x) === norm)) {
        const res = dir === 'fa-ar' ? pair.ar : pair.fa[0];
        setOutput(res);
        setSourceBadge(dir === 'fa-ar' ? 'فرهنگ لهجه عراقی' : 'عربی به فارسی');
        return;
      }
    }

    // 2. Check phrasebook exact match
    const pbMatch = IRAQ_PHRASES.find((p) =>
      dir === 'fa-ar' ? cleanText(p.fa) === norm : cleanText(p.ar) === norm
    );
    if (pbMatch) {
      setOutput(dir === 'fa-ar' ? pbMatch.ar : pbMatch.fa);
      setSourceBadge('عبارت کاربردی عتبات');
      return;
    }

    // 3. Online MyMemory fallback + Offline word replacement
    setLoading(true);
    try {
      const [sl, tl] = dir === 'fa-ar' ? ['fa', 'ar'] : ['ar', 'fa'];
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${sl}|${tl}`,
        { signal: controller.signal }
      );
      clearTimeout(t);
      const data = await res.json();
      let translated = String(data?.responseData?.translatedText || '').trim();
      if (translated && dir === 'fa-ar') {
        translated = colloquializeIraqiArabic(translated);
      }
      if (translated) {
        setOutput(translated);
        setSourceBadge(dir === 'fa-ar' ? 'ترجمه آنلاین + لهجه عراقی' : 'ترجمه آنلاین به فارسی');
        setLoading(false);
        return;
      }
    } catch {
      // Fallback cleanly to offline dictionary
    } finally {
      setLoading(false);
    }

    // 4. Offline word-by-word dictionary
    if (dir === 'fa-ar') {
      const words = q.split(/\s+/).map((w) => OFFLINE_WORD_MAP[cleanText(w)] || w);
      setOutput(words.join(' '));
      setSourceBadge('فرهنگ لغت آفلاین');
    } else {
      const reverseMap = Object.entries(OFFLINE_WORD_MAP).reduce<Record<string, string>>(
        (acc, [faW, arW]) => {
          acc[cleanText(arW)] = faW;
          return acc;
        },
        {}
      );
      const words = q.split(/\s+/).map((w) => reverseMap[cleanText(w)] || w);
      setOutput(words.join(' '));
      setSourceBadge('فرهنگ لغت آفلاین');
    }
  };

  const startVoice = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      onToast('تشخیص گفتار در این مرورگر پشتیبانی نمی‌شود.', 'warn');
      return;
    }

    const rec = new (SpeechRec as new () => {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    })();
    rec.lang = sourceMode === 'ar' ? 'ar-IQ' : 'fa-IR';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript || '';
      if (text) setInput(text);
    };
    rec.onerror = () => {
      setListening(false);
      onToast('دریافت صدا ناموفق بود.', 'warn');
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  const filteredPhrases = IRAQ_PHRASES.filter((p) => {
    if (phraseCat !== 'all' && p.c !== phraseCat) return false;
    if (!phraseSearch.trim()) return true;
    const s = cleanText(phraseSearch);
    return cleanText(`${p.fa} ${p.ar} ${p.pr}`).includes(s);
  });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Languages className="w-4 h-4 text-teal-600" />
              <h2 className="text-sm sm:text-base font-black">مترجم فارسی و عربی عراقی</h2>
            </div>
            <select
              value={sourceMode}
              onChange={(e) => setSourceMode(e.target.value as 'auto' | 'fa' | 'ar')}
              className="p-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
            >
              <option value="auto">تشخیص خودکار</option>
              <option value="fa">فارسی به عربی</option>
              <option value="ar">عربی به فارسی</option>
            </select>
          </div>

          <textarea
            rows={4}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="جمله خود را بنویسید یا ضبط گفتار را بزنید..."
            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-teal-600"
          />

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={startVoice}
              className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-extrabold text-white transition ${
                listening ? 'bg-rose-600' : 'bg-sky-700 hover:bg-sky-800'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              {listening ? 'در حال ضبط...' : 'گفتار'}
            </button>
            <button
              type="button"
              onClick={() => {
                setInput('');
                setOutput('');
              }}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
            >
              <Eraser className="w-3.5 h-3.5" />
              پاک کردن
            </button>
            <button
              type="button"
              onClick={runTranslate}
              disabled={loading}
              className="py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black disabled:opacity-60"
            >
              {loading ? '...' : 'ترجمه'}
            </button>
          </div>

          {output && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                <span>{sourceBadge}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speak(output, detectDirection(input, sourceMode) === 'fa-ar' ? 'ar-IQ' : 'fa-IR')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-700 text-white"
                  >
                    <Volume2 className="w-3 h-3" />
                    پخش
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(output);
                      onToast('ترجمه کپی شد.', 'ok');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    <Copy className="w-3 h-3" />
                    کپی
                  </button>
                </div>
              </div>
              <div className="font-arabic text-2xl font-bold text-slate-900 dark:text-white leading-relaxed">
                {output}
              </div>
            </div>
          )}
        </section>

        {/* Phrasebook */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-black">مکالمات ضروری در عراق (آفلاین)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                با تلفظ فارسی و قابلیت پخش صوتی برای راننده یا فروشنده
              </p>
            </div>
            <div className="relative sm:w-56">
              <input
                type="search"
                value={phraseSearch}
                onChange={(e) => setPhraseSearch(e.target.value)}
                placeholder="جستجو در جملات..."
                className="w-full p-2 pe-8 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'همه'],
                ['taxi', 'تاکسی و حرم'],
                ['hotel', 'هتل'],
                ['shop', 'خرید و غذا'],
                ['sos', 'اضطراری'],
                ['general', 'روزمره'],
              ] as const
            ).map(([cat, label]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPhraseCat(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                  phraseCat === cat
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pe-1">
            {filteredPhrases.map((p) => (
              <div
                key={p.fa}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">{p.fa}</span>
                  <button
                    type="button"
                    onClick={() => speak(p.ar, 'ar-IQ')}
                    aria-label="پخش جمله"
                    className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="font-arabic text-lg font-bold text-teal-800 dark:text-amber-200">
                  {p.ar}
                </div>
                <div className="text-[11px] text-slate-500">تلفظ: {p.pr}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
