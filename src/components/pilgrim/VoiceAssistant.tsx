import { FormEvent, useEffect, useRef, useState } from 'react';
import { AudioLines, Send } from 'lucide-react';

type RecognitionResult = { 0: { transcript: string }; isFinal: boolean };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type RecognitionErrorEvent = { error: string };
interface PersianRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionConstructor = new () => PersianRecognition;

declare global {
  interface Window {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  }
}

export function VoiceAssistant({ onCommand }: { onCommand: (spoken: string) => string }) {
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState('');
  const [manualMode, setManualMode] = useState(false);
  const [manualCommand, setManualCommand] = useState('');
  const recognitionRef = useRef<PersianRecognition | null>(null);
  const activeRef = useRef(false);

  const runCommand = (spoken: string) => {
    const command = spoken.trim();
    if (!command) return;
    const response = onCommand(command);
    setStatus(response || 'فرمان دریافت شد.');
    setManualCommand('');
    window.setTimeout(() => setStatus(''), 5000);
  };

  const startListening = () => {
    if (activeRef.current) return;
    const Constructor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Constructor) {
      setManualMode(true);
      setStatus('تشخیص گفتار در این نسخه از Safari در دسترس نیست؛ از میکروفون دیکته صفحه‌کلید استفاده کن.');
      return;
    }

    const recognition = new Constructor();
    recognition.lang = 'fa-IR';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 3;
    recognition.onresult = (event) => {
      const transcript = event.results[event.resultIndex]?.[0]?.transcript?.trim() || '';
      if (transcript) runCommand(transcript);
      else setStatus('فرمان شنیده نشد؛ دوباره روی دستیار بزن.');
    };
    recognition.onerror = (event) => {
      activeRef.current = false;
      setListening(false);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setManualMode(true);
        setStatus('دسترسی میکروفون در Safari فعال نیست؛ از دیکته صفحه‌کلید یا تنظیمات میکروفون استفاده کن.');
      } else if (event.error === 'no-speech') {
        setStatus('صدایی نشنیدم؛ دوباره روی دستیار بزن.');
      } else {
        setManualMode(true);
        setStatus('شنود مستقیم در این مرورگر انجام نشد؛ فرمان را با دیکته صفحه‌کلید وارد کن.');
      }
    };
    recognition.onend = () => {
      activeRef.current = false;
      setListening(false);
    };
    recognitionRef.current = recognition;
    try {
      // Start immediately inside the user's tap event. iOS Safari can reject
      // microphone recognition if it is started after an awaited speech intro.
      activeRef.current = true;
      setStatus('گوش می‌دهم؛ خواسته‌ات را بگو…');
      setListening(true);
      recognition.start();
    } catch {
      activeRef.current = false;
      setListening(false);
      setManualMode(true);
      setStatus('میکروفون آماده نشد؛ از دیکته صفحه‌کلید استفاده کن.');
    }
  };

  const submitManualCommand = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    runCommand(manualCommand);
  };

  useEffect(() => {
    const start = () => startListening();
    window.addEventListener('sadra-start-voice', start);
    return () => {
      window.removeEventListener('sadra-start-voice', start);
      recognitionRef.current?.stop();
    };
  }, []);

  return (
    <>
      {(status || manualMode) && (
        <div dir="rtl" role="status" aria-live="polite" className="no-print fixed bottom-[76px] left-1/2 z-[80] w-[min(92vw,440px)] -translate-x-1/2 rounded-2xl border border-teal-200 bg-white/95 p-3 text-xs font-bold text-teal-800 shadow-xl dark:border-teal-800 dark:bg-slate-900 dark:text-teal-200">
          <div className="mb-2 flex items-center gap-2">
            {(listening || manualMode) && <AudioLines className="h-4 w-4 shrink-0 animate-pulse" />}
            <span>{status || 'فرمانت را بگو یا بنویس.'}</span>
          </div>
          {manualMode && (
            <form onSubmit={submitManualCommand} className="flex items-center gap-2">
              <input
                dir="rtl"
                value={manualCommand}
                onChange={(event) => setManualCommand(event.target.value)}
                placeholder="فرمان را بنویس یا با میکروفون کیبورد بگو…"
                aria-label="فرمان دستیار صوتی"
                className="min-w-0 flex-1 rounded-xl border border-teal-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button type="submit" disabled={!manualCommand.trim()} aria-label="اجرای فرمان" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-700 text-white disabled:opacity-40">
                <Send className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
}
