import { useEffect, useState } from 'react';
import {
  ArrowRight, Phone, Video, Mic, MicOff, VideoOff, Volume2, VolumeX,
  PhoneOff, X, Users, UserRound, ShieldCheck, Clock3, Signal,
} from 'lucide-react';

type CallMode = 'voice' | 'video';
type CallState = 'idle' | 'calling' | 'incoming' | 'active';

interface Props { open: boolean; onClose: () => void; }

interface Contact { id: string; name: string; detail: string; initials: string; color: string; }\n\nconst family: Contact[] = [
  { id: 'wife', name: 'همسر', detail: 'شماره تأییدشده · ۰۹۱۲ *** ۴۵۶۷', initials: 'هـ', color: 'from-rose-400 to-orange-500' },
  { id: 'son', name: 'فرزند', detail: 'شماره تأییدشده · ۰۹۳۵ *** ۱۲۳۴', initials: 'ف', color: 'from-sky-400 to-blue-600' },
];

export function CallCenterPreview({ open, onClose }: Props) {
  const [direction, setDirection] = useState<'family' | 'pilgrim'>('family');
  const [callState, setCallState] = useState<CallState>('idle');
  const [mode, setMode] = useState<CallMode>('voice');
  const [contact, setContact] = useState<Contact>(family[0]);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [camera, setCamera] = useState(true);

  useEffect(() => {
    if (callState !== 'active') return;
    const id = window.setInterval(() => setSeconds((v) => v + 1), 1000);
    return () => window.clearInterval(id);
  }, [callState]);

  useEffect(() => {
    if (!open) {
      setCallState('idle');
      setSeconds(0);
    }
  }, [open]);

  if (!open) return null;
  const time = (Math.floor(seconds / 60)).toString().padStart(2, '0') + ':' + (seconds % 60).toString().padStart(2, '0');
  const startCall = (nextMode: CallMode) => {
    setMode(nextMode);
    setCallState('calling');
    setSeconds(0);
  };
  const closeCall = () => {
    setCallState('idle');
    setSeconds(0);
  };

  return (
    <div className="fixed inset-0 z-[130] bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center" dir="rtl">
      <section className="w-full sm:max-w-lg h-[min(92dvh,780px)] sm:h-[ min(86vh,760px)] rounded-t-[28px] sm:rounded-[28px] overflow-hidden bg-[#f7faf9] dark:bg-slate-950 shadow-2xl flex flex-col">
        <header className="px-5 pt-4 pb-3 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 grid place-items-center" aria-label="بستن"><ArrowRight className="w-4 h-4"/></button>
            <div><div className="font-black text-sm">تماس‌های صدرا</div><div className="text-[11px] text-emerald-600 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"/> ارتباط امن داخل همیار سفر</div></div>
          </div>
          <div className="text-[10px] text-slate-400 flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5"/> نسخه نمایشی</div>
        </header>

        {callState === 'calling' || callState === 'incoming' || callState === 'active' ? (
          <div className="flex-1 flex flex-col items-center justify-between px-6 py-8 text-white bg-gradient-to-b from-[#123f45] via-[#102f39] to-[#101827]">
            <div className="text-center space-y-2">
              <div className="text-xs text-teal-100/70">{callState === 'incoming' ? 'تماس ورودی' : callState === 'calling' ? 'در حال تماس…' : mode === 'video' ? 'تماس تصویری' : 'تماس صوتی'}</div>
              <div className={'mx-auto w-28 h-28 rounded-full p-1 bg-gradient-to-br ' + contact.color}>
                <div className="w-full h-full rounded-full bg-slate-800 grid place-items-center text-4xl font-black">{contact.initials}</div>
              </div>
              <div className="text-2xl font-black">{contact.name}</div>
              <div className="text-sm text-teal-100/70">{callState === 'active' ? time : callState === 'incoming' ? 'در حال تماس با شماست' : 'منتظر پاسخ مخاطب…'}</div>
            </div>
            {mode === 'video' && <div className="w-full max-w-xs aspect-[4/3] rounded-3xl border border-white/15 bg-slate-800/60 flex flex-col items-center justify-center gap-2"><Video className="w-9 h-9 text-teal-200"/><span className="text-xs text-white/60">تصویر دوربین در تماس واقعی نمایش داده می‌شود</span></div>}
            <div className="w-full max-w-sm">
              {callState === 'incoming' ? (
                <div className="flex items-center justify-around">
                  <button onClick={closeCall} className="flex flex-col items-center gap-2"><span className="w-16 h-16 rounded-full bg-rose-600 grid place-items-center"><PhoneOff/></span><span className="text-xs">رد تماس</span></button>
                  <button onClick={() => setCallState('active')} className="flex flex-col items-center gap-2"><span className="w-16 h-16 rounded-full bg-emerald-500 grid place-items-center"><Phone/></span><span className="text-xs">پاسخ</span></button>
                </div>
              ) : callState === 'active' ? (
                <div className="flex items-center justify-between gap-2">
                  <button onClick={() => setMuted(!muted)} className="flex-1 py-3 rounded-2xl bg-white/10 flex flex-col items-center gap-1 text-xs">{muted ? <MicOff/> : <Mic/>}{muted ? 'میکروفن خاموش' : 'میکروفن'}</button>
                  <button onClick={() => setSpeaker(!speaker)} className="flex-1 py-3 rounded-2xl bg-white/10 flex flex-col items-center gap-1 text-xs">{speaker ? <Volume2/> : <VolumeX/>}بلندگو</button>
                  {mode === 'video' && <button onClick={() => setCamera(!camera)} className="flex-1 py-3 rounded-2xl bg-white/10 flex flex-col items-center gap-1 text-xs">{camera ? <Video/> : <VideoOff/>}دوربین</button>}
                  <button onClick={closeCall} className="flex-1 py-3 rounded-2xl bg-rose-600 flex flex-col items-center gap-1 text-xs"><PhoneOff/>پایان</button>
                </div>
              ) : (
                <button onClick={closeCall} className="mx-auto flex flex-col items-center gap-2"><span className="w-16 h-16 rounded-full bg-rose-600 grid place-items-center"><PhoneOff/></span><span className="text-xs">لغو تماس</span></button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="rounded-3xl p-4 text-white bg-gradient-to-l from-teal-800 to-cyan-700">
              <div className="flex items-center justify-between"><div><div className="text-xs text-teal-100">ارتباط خانوادگی</div><div className="font-black text-lg mt-1">همیشه در کنار هم</div></div><div className="w-12 h-12 rounded-2xl bg-white/15 grid place-items-center"><Phone className="w-6 h-6"/></div></div>
              <p className="text-xs text-teal-50/80 mt-3 leading-6">تماس صوتی و تصویری با خانواده یا زائر، مستقیم از داخل پنل صدرا.</p>
            </div>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800">
              <button onClick={() => setDirection('family')} className={'py-3 rounded-xl text-xs font-black ' + (direction === 'family' ? 'bg-white dark:bg-slate-700 shadow text-teal-700 dark:text-teal-200' : 'text-slate-500')}>تماس با خانواده</button>
              <button onClick={() => setDirection('pilgrim')} className={'py-3 rounded-xl text-xs font-black ' + (direction === 'pilgrim' ? 'bg-white dark:bg-slate-700 shadow text-teal-700 dark:text-teal-200' : 'text-slate-500')}>تماس با زائر</button>
            </div>
            <div className="flex items-center justify-between"><div className="font-black text-sm">{direction === 'family' ? 'اعضای خانواده' : 'زائران مجاز'}</div><span className="text-[10px] text-slate-400">مخاطبان تأییدشده</span></div>
            {(direction === 'family' ? family : [{ id: 'pilgrim', name: 'زائر کاروان', detail: 'زائر تأییدشده · گروه ۱۲۳۴', initials: 'ز', color: 'from-teal-400 to-emerald-600' }]).map((item) => (
              <button key={item.id} onClick={() => setContact(item)} className={'w-full flex items-center gap-3 p-3 rounded-2xl border text-right ' + (contact.id === item.id ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/30' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900')}>
                <span className={'w-12 h-12 rounded-full bg-gradient-to-br ' + item.color + ' text-white grid place-items-center text-lg font-black'}>{item.initials}</span>
                <span className="flex-1 min-w-0"><span className="block text-sm font-black">{item.name}</span><span className="block text-[11px] text-slate-500 mt-1">{item.detail}</span></span>
                {contact.id === item.id && <span className="w-2.5 h-2.5 rounded-full bg-teal-600"/>}
              </button>
            ))}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button onClick={() => startCall('voice')} className="rounded-2xl py-4 bg-emerald-600 hover:bg-emerald-700 text-white flex flex-col items-center gap-2 shadow-lg shadow-emerald-600/15"><Phone className="w-6 h-6"/><span className="text-sm font-black">تماس صوتی</span></button>
              <button onClick={() => startCall('video')} className="rounded-2xl py-4 bg-sky-600 hover:bg-sky-700 text-white flex flex-col items-center gap-2 shadow-lg shadow-sky-600/15"><Video className="w-6 h-6"/><span className="text-sm font-black">تماس تصویری</span></button>
            </div>
            <button onClick={() => { setDirection('family'); setContact(family[0]); setCallState('incoming'); setMode('video'); }} className="w-full rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-3 text-xs font-bold text-slate-500">پیش‌نمایش صفحه تماس ورودی (نمونه)</button>
            <div className="flex gap-2 text-[10px] text-slate-400 leading-5"><ShieldCheck className="w-4 h-4 shrink-0 mt-0.5"/> تماس واقعی فقط پس از اتصال سرویس تماس و احراز هویت مخاطبان فعال می‌شود؛ این صفحه پیش‌نمایش ظاهر و مسیر کار است.</div>
          </div>
        )}
      </section>
    </div>
  );
}
