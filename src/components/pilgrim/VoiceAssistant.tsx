import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, X, Sparkles } from 'lucide-react';

type RecognitionResult = { 0: { transcript: string }; isFinal: boolean };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type RecognitionErrorEvent = { error: string };
interface PersianRecognition { lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number; onresult: ((event: RecognitionEvent) => void) | null; onerror: ((event: RecognitionErrorEvent) => void) | null; onend: (() => void) | null; start(): void; stop(): void; }
type RecognitionConstructor = new () => PersianRecognition;
declare global { interface Window { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor; } }

export function VoiceAssistant({ onCommand }: { onCommand: (spoken: string) => string }) {
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [reply, setReply] = useState('سلام! نام یکی از بخش‌های اپ را بگویید.');
  const recognitionRef = useRef<PersianRecognition | null>(null);
  useEffect(() => () => { recognitionRef.current?.stop(); window.speechSynthesis?.cancel(); }, []);
  const speak = (text: string) => {
    setReply(text);
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'fa-IR'; utterance.rate = 0.94;
    window.speechSynthesis.speak(utterance);
  };
  const startListening = () => {
    const Constructor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Constructor) { speak('تشخیص گفتار فارسی در این مرورگر پشتیبانی نمی‌شود. لطفاً اپ را با کروم باز کنید.'); return; }
    window.speechSynthesis?.cancel();
    const recognition = new Constructor();
    recognition.lang = 'fa-IR'; recognition.interimResults = false; recognition.continuous = false; recognition.maxAlternatives = 3;
    recognition.onresult = (event) => {
      const transcript = event.results[event.resultIndex]?.[0]?.transcript?.trim() || '';
      setHeard(transcript);
      if (transcript) speak(onCommand(transcript)); else speak('متوجه فرمان نشدم؛ دوباره بگویید.');
    };
    recognition.onerror = (event) => {
      const message = event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'اجازه میکروفون داده نشد. از تنظیمات مرورگر، دسترسی میکروفون این سایت را فعال کنید.' : event.error === 'no-speech' ? 'صدایی نشنیدم؛ دوباره روی میکروفون بزنید.' : 'تشخیص صدا انجام نشد. اتصال اینترنت و اجازه میکروفون را بررسی کنید.';
      speak(message); setListening(false);
    };
    recognition.onend = () => setListening(false); recognitionRef.current = recognition;
    try { setListening(true); setHeard(''); speak('گوش می‌دهم؛ فرمانتان را بگویید.'); recognition.start(); }
    catch { setListening(false); speak('میکروفون آماده نشد. یک‌بار دیگر تلاش کنید.'); }
  };
  return (
    <div className="no-print fixed bottom-20 left-3 z-[70] flex flex-col items-start gap-2 sm:bottom-6 sm:left-6">
      {open && <section dir="rtl" className="w-[min(88vw,330px)] rounded-2xl border border-teal-200 dark:border-teal-800 bg-white dark:bg-slate-900 p-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2 text-sm font-black"><Sparkles className="h-4 w-4 text-teal-600" /> دستیار صوتی همیار سفر</div><button type="button" onClick={() => { recognitionRef.current?.stop(); setListening(false); setOpen(false); }} aria-label="بستن دستیار" className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button></div>
        <p className="mt-2 text-xs leading-6 text-slate-600 dark:text-slate-300">{reply}</p>
        {heard && <p className="mt-2 rounded-lg bg-slate-50 dark:bg-slate-800 p-2 text-xs">شنیدم: «{heard}»</p>}
        <div className="mt-3 flex items-center gap-2"><button type="button" onClick={startListening} disabled={listening} className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-3 py-3 text-xs font-black text-white disabled:opacity-60"><Mic className="h-4 w-4" /> {listening ? 'در حال شنیدن…' : 'صحبت کنید'}</button><button type="button" onClick={() => { recognitionRef.current?.stop(); setListening(false); }} disabled={!listening} aria-label="توقف میکروفون" className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 disabled:opacity-40"><MicOff className="h-4 w-4" /></button><button type="button" onClick={() => window.speechSynthesis?.cancel()} aria-label="قطع صدای دستیار" className="rounded-xl border border-slate-200 dark:border-slate-700 p-3"><Volume2 className="h-4 w-4" /></button></div>
        <p className="mt-2 text-[10px] leading-5 text-slate-400">برای استفاده، دکمه میکروفون را بزنید و اجازه دسترسی را همان موقع تأیید کنید. فرمان‌ها داخل خود اپ اجرا می‌شوند.</p>
      </section>}
      <button type="button" onClick={() => setOpen((value) => !value)} aria-label="باز کردن دستیار صوتی" className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-4 py-3 text-xs font-black text-white shadow-xl hover:bg-teal-800"><Mic className="h-5 w-5" /> دستیار صوتی</button>
    </div>
  );
}
