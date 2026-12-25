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
  interface Window { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor; }
}

export function VoiceAssistant({ onCommand }: { onCommand: (spoken: string) => string }) {
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState('');
  const recognitionRef = useRef<PersianRecognition | null>(null);

  const startListening = () => {
    if (listening) return;
    const Constructor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Constructor) {
      setStatus('تشخیص گفتار فارسی در این مرورگر پشتیبانی نمی‌شود؛ از Chrome استفاده کنید.');
      window.setTimeout(() => setStatus(''), 3500);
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
        setStatus('فرمان شنیده نشد؛ دوباره لمس کنید.');
        return;
      }
      setStatus('«' + transcript + '»');
      const response = onCommand(transcript);
      if (response) setStatus(response);
      window.setTimeout(() => setStatus(''), 3500);
    };
    recognition.onerror = (event) => {
      const message = event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? 'اجازه میکروفون داده نشد؛ دسترسی سایت را در مرورگر فعال کنید.'
        : event.error === 'no-speech'
          ? 'صدایی نشنیدم؛ دوباره لمس کنید.'
          : 'تشخیص صدا انجام نشد؛ اینترنت و میکروفون را بررسی کنید.';
      setStatus(message);
      window.setTimeout(() => setStatus(''), 3500);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      setStatus('گوش می‌دهم…');
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setStatus('میکروفون آماده نشد؛ دوباره تلاش کنید.');
      window.setTimeout(() => setStatus(''), 3500);
    }
  };

  useEffect(() => {
    const start = () => startListening();
    window.addEventListener('sadra-start-voice', start);
    return () => {
      window.removeEventListener('sadra-start-voice', start);
      recognitionRef.current?.stop();
    };
  });

  return (
    <>
      {status && (
        <div dir="rtl" role="status" aria-live="polite" className="no-print fixed bottom-[76px] left-1/2 z-[80] -translate-x-1/2 max-w-[90vw] rounded-full border border-teal-200 bg-white/95 px-4 py-2 text-xs font-bold text-teal-800 shadow-xl dark:border-teal-800 dark:bg-slate-900 dark:text-teal-200">
          {listening && <AudioLines className="ml-2 inline h-4 w-4 animate-pulse" />}
          {status}
        </div>
      )}
    </>
  );
}
