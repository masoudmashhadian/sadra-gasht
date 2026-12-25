import { useEffect, useRef, useState } from 'react';
import { AudioLines } from 'lucide-react';

type RecognitionResult = { 0: { transcript: string }; isFinal: boolean };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type RecognitionErrorEvent = { error: string };
interface PersianRecognition {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null; start(): void; stop(): void;
}
type RecognitionConstructor = new () => PersianRecognition;
declare global {
  interface Window {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  }
}

const INTRO_TEXT =
  'سلام! من دستیار هوشمند همیار سفر صدرا گشت هستم. هر چیزی بگی، من همون رو برات پیدا می‌کنم و میارم. مثلاً بگو ثبت‌نام سفر، ارز مسافرتی، پرونده، پرواز یا زیارت عاشورا. حالا بگو دنبال چی می‌گردی.';

function choosePersianVoice(): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const persian = voices.filter((voice) => voice.lang.toLowerCase().startsWith('fa'));
  const femaleHint = /female|woman|zira|aria|jenny|sara|salli|susan|ava|hazel|heera|google.*female|dilara/i;
  return persian.find((voice) => femaleHint.test(voice.name)) || persian[0] || null;
}

export function VoiceAssistant({ onCommand }: { onCommand: (spoken: string) => string }) {
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [status, setStatus] = useState('');
  const recognitionRef = useRef<PersianRecognition | null>(null);
  const introPlayedRef = useRef(false);
  const activeRef = useRef(false);

  const startListening = () => {
    if (activeRef.current) return;
    const Constructor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Constructor) {
      setStatus('تشخیص گفتار فارسی در این مرورگر پشتیبانی نمی‌شود؛ لطفاً با Chrome امتحان کنید.');
      window.setTimeout(() => setStatus(''), 4500);
      return;
    }
    const recognition = new Constructor();
    recognition.lang = 'fa-IR';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 5;
    recognition.onresult = (event) => {
      const transcript = event.results[event.resultIndex]?.[0]?.transcript?.trim() || '';
      if (!transcript) {
        setStatus('فرمان شنیده نشد؛ دوباره روی دستیار بزنید.');
        return;
      }
      setStatus('«' + transcript + '»');
      const response = onCommand(transcript);
      if (response) setStatus(response);
      window.setTimeout(() => setStatus(''), 4500);
    };
    recognition.onerror = (event) => {
      const message = event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? 'اجازه میکروفون داده نشد؛ دسترسی سایت را در مرورگر فعال کنید.'
        : event.error === 'no-speech'
          ? 'صدایی نشنیدم؛ دوباره روی دستیار بزنید.'
          : 'تشخیص صدا انجام نشد؛ اینترنت و میکروفون را بررسی کنید.';
      setStatus(message);
      window.setTimeout(() => setStatus(''), 4500);
    };
    recognition.onend = () => { activeRef.current = false; setListening(false); };
    recognitionRef.current = recognition;
    try {
      activeRef.current = true;
      setStatus('گوش می‌دهم؛ خواسته‌ات را بگو…');
      setListening(true);
      recognition.start();
    } catch {
      activeRef.current = false;
      setListening(false);
      setStatus('میکروفون آماده نشد؛ دوباره تلاش کنید.');
      window.setTimeout(() => setStatus(''), 3500);
    }
  };

  const startWithIntroduction = () => {
    if (activeRef.current || speaking) return;
    if (introPlayedRef.current || !('speechSynthesis' in window)) {
      startListening();
      return;
    }
    introPlayedRef.current = true;
    activeRef.current = true;
    const speak = () => {
      const utterance = new SpeechSynthesisUtterance(INTRO_TEXT);
      utterance.lang = 'fa-IR';
      utterance.rate = 0.94;
      utterance.pitch = 1.12;
      const voice = choosePersianVoice();
      if (voice) utterance.voice = voice;
      utterance.onstart = () => {
        activeRef.current = true;
        setSpeaking(true);
        setStatus('دستیار صوتی در حال معرفی خودش است…');
      };
      utterance.onend = () => {
        activeRef.current = false;
        setSpeaking(false);
        startListening();
      };
      utterance.onerror = () => {
        activeRef.current = false;
        setSpeaking(false);
        startListening();
      };
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    };
    if (window.speechSynthesis.getVoices().length) speak();
    else {
      let started = false;
      const onVoices = () => {
        if (started) return;
        started = true;
        window.speechSynthesis.removeEventListener('voiceschanged', onVoices);
        speak();
      };
      window.speechSynthesis.addEventListener('voiceschanged', onVoices);
      window.setTimeout(() => {
        if (started) return;
        started = true;
        window.speechSynthesis.removeEventListener('voiceschanged', onVoices);
        speak();
      }, 700);
    }
  };

  useEffect(() => {
    const start = () => startWithIntroduction();
    window.addEventListener('sadra-start-voice', start);
    return () => {
      window.removeEventListener('sadra-start-voice', start);
      recognitionRef.current?.stop();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  return (
    <>
      {status && (
        <div dir="rtl" role="status" aria-live="polite" className="no-print fixed bottom-[76px] left-1/2 z-[80] -translate-x-1/2 max-w-[90vw] rounded-full border border-teal-200 bg-white/95 px-4 py-2 text-xs font-bold text-teal-800 shadow-xl dark:border-teal-800 dark:bg-slate-900 dark:text-teal-200">
          {(listening || speaking) && <AudioLines className="ml-2 inline h-4 w-4 animate-pulse" />}
          {status}
        </div>
      )}
    </>
  );
}
