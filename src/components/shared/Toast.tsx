import { CheckCircle2, Info, AlertTriangle } from 'lucide-react';

export interface ToastItem {
  id: number;
  message: string;
  tone?: 'info' | 'ok' | 'warn';
}

export function ToastBanner({ toast }: { toast: ToastItem | null }) {
  if (!toast) return null;

  const toneStyle =
    toast.tone === 'ok'
      ? 'bg-emerald-700 text-white border-emerald-600'
      : toast.tone === 'warn'
        ? 'bg-amber-700 text-white border-amber-600'
        : 'bg-slate-900 text-white border-slate-700 dark:bg-slate-800';

  const Icon =
    toast.tone === 'ok'
      ? CheckCircle2
      : toast.tone === 'warn'
        ? AlertTriangle
        : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[120] max-w-[92vw] pointer-events-none"
    >
      <div
        className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-xs font-bold shadow-lg ${toneStyle}`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
