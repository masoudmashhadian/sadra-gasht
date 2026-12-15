import { useState } from 'react';
import { Headset, Send, CheckCircle2, Trash2, Phone, ExternalLink } from 'lucide-react';
import { SupportTicket } from '@/src/types/app';
import { toFaDigits } from '@/src/utils/jalali';

interface SupportDeskTabProps {
  tickets: SupportTicket[];
  onReplyTicket: (id: string, reply: string, status: SupportTicket['status']) => void;
  onDeleteTicket: (id: string) => void;
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

export function SupportDeskTab({
  tickets,
  onReplyTicket,
  onDeleteTicket,
  onToast,
}: SupportDeskTabProps) {
  const [filter, setFilter] = useState<'all' | SupportTicket['status']>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const visible = tickets.filter((t) => filter === 'all' || t.status === filter);

  const handleSendReply = (id: string) => {
    const reply = (replyDrafts[id] || '').trim();
    if (!reply) {
      onToast('متن پاسخ را وارد کنید.', 'warn');
      return;
    }
    onReplyTicket(id, reply, 'answered');
    setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
    onToast('پاسخ پشتیبانی ثبت شد.', 'ok');
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 grid place-items-center">
            <Headset className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black">مرکز پاسخگویی و تیکت‌های زائرین</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              پیام‌های ارسالی زائرین از بخش «کمک فوری» در اینجا مدیریت و پاسخ‌داده می‌شود.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="tel:02174405"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold"
          >
            <Phone className="w-3.5 h-3.5" />
            خط ویژه ۰۲۱-۷۴۴۰۵
          </a>
          <a
            href="https://ble.ir/sadra724bot"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
          >
            بازوی بله
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      <div className="flex gap-1.5">
        {(
          [
            ['all', 'همه پیام‌ها'],
            ['open', 'باز / در انتظار'],
            ['answered', 'پاسخ‌داده‌شده'],
            ['closed', 'مختومه'],
          ] as const
        ).map(([st, label]) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
              filter === st
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
            پیام پشتیبانی در این وضعیت وجود ندارد.
          </div>
        ) : (
          visible.map((t) => (
            <article
              key={t.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-black">
                    {t.senderName}{' '}
                    <span className="text-xs font-bold text-teal-700 dark:text-teal-300">
                      · {t.category}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {t.phone ? `تماس: ${toFaDigits(t.phone)} · ` : ''}
                    {new Date(t.createdAt).toLocaleString('fa-IR')}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onReplyTicket(t.id, t.reply || '', 'closed')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    مختومه‌کردن
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTicket(t.id)}
                    className="p-1.5 text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-xs leading-6 text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl">
                {t.message}
              </p>

              {t.reply && (
                <div className="text-xs leading-6 text-emerald-800 dark:text-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 rounded-xl">
                  <strong>پاسخ پشتیبانی:</strong> {t.reply}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  value={replyDrafts[t.id] || ''}
                  onChange={(e) =>
                    setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                  }
                  placeholder="نوشتن پاسخ برای زائر..."
                  className="flex-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleSendReply(t.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold"
                >
                  <Send className="w-3.5 h-3.5" />
                  ارسال پاسخ
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
