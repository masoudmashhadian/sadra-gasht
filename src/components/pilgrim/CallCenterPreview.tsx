import { useEffect, useState } from 'react';
import {
  ArrowRight, Phone, Video, Mic, MicOff, Volume2, VolumeX,
  PhoneOff, ShieldCheck, VideoOff, Users, UserRound, MoreVertical,
} from 'lucide-react';

type CallMode = 'voice' | 'video';
type CallState = 'idle' | 'calling' | 'incoming' | 'active';
interface Props { open: boolean; onClose: () => void; }
interface Contact { id: string; name: string; detail: string; initials: string; color: string; }

const family: Contact[] = [
  { id: 'family-1', name: 'عضو خانواده', detail: 'شماره تأییدشده', initials: 'خ', color: 'from-rose-400 to-orange-500' },
  { id: 'family-2', name: 'عضو خانواده', detail: 'شماره تأییدشده', initials: 'خ', color: 'from-sky-400 to-blue-600' },
];
const pilgrims: Contact[] = [
  { id: 'pilgrim-1', name: 'زائر مجاز', detail: 'مخاطب مرتبط با کاروان شما', initials: 'ز', color: 'from-teal-400 to-emerald-600' },
];

export function CallCenterPreview({ open, onClose }: Props) {
  const [direction, setDirection] = useState<'family' | 'pilgrim'>('family');
  const [callState, setCallState] = useState<CallState>('idle');
  const [mode, setMode] = useState<CallMode>('voice');
  const [contact, setContact] = useState<Contact>(family[0]);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const [camera, setCamera] = useState(true);

  useEffect(() => {
    if (callState !== 'active') return;
    const timer = window.setInterval(() => setSeconds(value => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [callState]);

  useEffect(() => {
    if (!open) { setCallState('idle'); setSeconds(0); }
  }, [open]);

  if (!open) return null;
  const duration = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const startCall = (person: Contact, callMode: CallMode) => {
    setContact(person);
    setMode(callMode);
    setCallState('calling');
    setSeconds(0);
  };
  const endCall = () => { setCallState('idle'); setSeconds(0); };

  return (
    <div className="fixed inset-0 z-[130] bg-slate-950/70 backdrop-blur-md flex items-end sm:items-center justify-center" dir="rtl">
      <section className="w-full sm:max-w-lg h-[min(94dvh,820px)] sm:h-[min(88vh,780px)] rounded-t-[30px] sm:rounded-[30px] overflow-hidden bg-[#f6f8fc] dark:bg-slate-950 shadow-2xl flex flex-col">
        <header className="px-5 pt-4 pb-4 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 grid place-items-center" aria-label="بازگشت"><ArrowRight className="w-5 h-5"/></button>
            <div><div className="font-black text-base">تماس‌های صدرا</div><div className="text-[11px] text-emerald-600 flex items-center gap-1 mt-1"><span className="w-2 h-2 rounded-full bg-emerald-500"/> ارتباط درون‌برنامه‌ای</div></div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 grid place-items-center"><ShieldCheck className="w-5 h-5"/></div>
        </header>

        {callState !== 'idle' ? (
          <div className="relative flex-1 flex flex-col items-center justify-between px-6 py-9 text-white bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-teal-800 via-[#102f39] to-[#0b1422]">
            <div className="absolute top-6 left-6 flex gap-2 opacity-70"><span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"/><span className="text-[10px]">صدرا کال</span></div>
            <div className="text-center space-y-3 mt-7">
              <div className="text-xs text-teal-100/75">{callState === 'incoming' ? 'تماس ورودی' : callState === 'calling' ? 'در حال برقراری تماس…' : mode === 'video' ? 'تماس تصویری' : 'تماس صوتی'}</div>
              <div className={'mx-auto w-32 h-32 rounded-full p-[3px] bg-gradient-to-br ' + contact.color + ' shadow-2xl shadow-black/30'}>
                <div className="w-full h-full rounded-full bg-slate-800 grid place-items-center text-5xl font-black">{contact.initials}</div>
              </div>
              <div className="text-2xl font-black">{contact.name}</div>
              <div className="text-sm text-teal-100/75">{callState === 'active' ? duration : callState === 'incoming' ? 'برای پاسخ دادن، دکمه سبز را بزنید' : 'منتظر پاسخ مخاطب…'}</div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs"><span className="w-2 h-2 rounded-full bg-emerald-400"/>{mode === 'video' ? 'تماس تصویری' : 'تماس صوتی'}</div>
            </div>
            {mode === 'video' && <div className="w-full max-w-sm aspect-[4/3] rounded-[28px] border border-white/15 bg-white/5 backdrop-blur flex flex-col items-center justify-center gap-3"><Video className="w-10 h-10 text-teal-200"/><span className="text-xs text-white/65">پیش‌نمایش تصویر در نسخه متصل به تماس زنده</span></div>}
            <div className="w-full max-w-sm">
              {callState === 'incoming' ? (
                <div className="flex items-center justify-around">
                  <button onClick={endCall} className="flex flex-col items-center gap-2"><span className="w-[68px] h-[68px] rounded-full bg-rose-600 grid place-items-center shadow-lg shadow-rose-950/40"><PhoneOff className="w-7 h-7"/></span><span className="text-xs">رد تماس</span></button>
                  <button onClick={() => setCallState('active')} className="flex flex-col items-center gap-2"><span className="w-[68px] h-[68px] rounded-full bg-emerald-500 grid place-items-center shadow-lg shadow-emerald-950/40"><Phone className="w-7 h-7"/></span><span className="text-xs">پاسخ</span></button>
                </div>
              ) : callState === 'active' ? (
                <div className="grid grid-cols-4 gap-2">
                  <button onClick={() => setMuted(!muted)} className="rounded-2xl py-3 bg-white/10 flex flex-col items-center gap-2 text-[10px]">{muted ? <MicOff/> : <Mic/>}{muted ? 'میکروفن خاموش' : 'میکروفن'}</button>
                  <button onClick={() => setSpeaker(!speaker)} className="rounded-2xl py-3 bg-white/10 flex flex-col items-center gap-2 text-[10px]">{speaker ? <Volume2/> : <VolumeX/>}بلندگو</button>
                  {mode === 'video' && <button onClick={() => setCamera(!camera)} className="rounded-2xl py-3 bg-white/10 flex flex-col items-center gap-2 text-[10px]">{camera ? <Video/> : <VideoOff/>}دوربین</button>}
                  <button onClick={endCall} className="rounded-2xl py-3 bg-rose-600 flex flex-col items-center gap-2 text-[10px]"><PhoneOff/>پایان تماس</button>
                </div>
              ) : (
                <button onClick={endCall} className="mx-auto flex flex-col items-center gap-2"><span className="w-[68px] h-[68px] rounded-full bg-rose-600 grid place-items-center shadow-lg"><PhoneOff className="w-7 h-7"/></span><span className="text-xs">لغو تماس</span></button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="relative overflow-hidden rounded-[28px] p-5 text-white bg-gradient-to-br from-[#073f45] via-[#087e78] to-[#0e9b9a] shadow-xl shadow-teal-900/15">
              <div className="absolute -left-8 -top-10 w-40 h-40 rounded-full border-[22px] border-white/5"/>
              <div className="relative flex items-center justify-between">
                <div><div className="text-xs text-teal-100">همیشه نزدیک، حتی از راه دور</div><div className="font-black text-xl mt-2">صدای عزیزانت را بشنو</div><p className="text-xs text-teal-50/80 mt-2 leading-6">تماس امن با خانواده و زائر، از داخل پنل صدرا</p></div>
                <div className="w-16 h-16 rounded-[22px] bg-white/15 border border-white/15 grid place-items-center"><Phone className="w-8 h-8"/></div>
              </div>
              <div className="relative flex items-center gap-2 mt-4 text-[10px] text-teal-50/80"><ShieldCheck className="w-4 h-4"/> فقط مخاطبان مجاز و تأییدشده</div>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-800">
              <button onClick={() => setDirection('family')} className={'py-3 rounded-xl text-sm font-black flex items-center justify-center gap-2 transition ' + (direction === 'family' ? 'bg-white dark:bg-slate-700 shadow text-teal-700 dark:text-teal-200' : 'text-slate-500')}><Users className="w-4 h-4"/> تماس با خانواده</button>
              <button onClick={() => setDirection('pilgrim')} className={'py-3 rounded-xl text-sm font-black flex items-center justify-center gap-2 transition ' + (direction === 'pilgrim' ? 'bg-white dark:bg-slate-700 shadow text-teal-700 dark:text-teal-200' : 'text-slate-500')}><UserRound className="w-4 h-4"/> تماس با زائر</button>
            </div>

            <div className="flex items-center justify-between px-1"><div className="font-black text-sm">{direction === 'family' ? 'اعضای خانواده' : 'زائران مرتبط'}</div><span className="text-[10px] text-slate-400">انتخاب نوع تماس با آیکن</span></div>
            {(direction === 'family' ? family : pilgrims).map(person => (
              <div key={person.id} className="flex items-center gap-3 p-3.5 rounded-[22px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                <div className={'w-12 h-12 shrink-0 rounded-2xl bg-gradient-to-br ' + person.color + ' text-white grid place-items-center text-xl font-black shadow-md'}>{person.initials}</div>
                <div className="flex-1 min-w-0"><div className="font-black text-sm">{person.name}</div><div className="text-[11px] text-slate-500 mt-1">{person.detail}</div></div>
                <div className="flex items-center gap-2">
                  <button title="تماس صوتی" aria-label={'تماس صوتی با ' + person.name} onClick={() => startCall(person, 'voice')} className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 grid place-items-center hover:scale-105 active:scale-95 transition"><Phone className="w-[18px] h-[18px]"/></button>
                  <button title="تماس تصویری" aria-label={'تماس تصویری با ' + person.name} onClick={() => startCall(person, 'video')} className="w-10 h-10 rounded-full bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 grid place-items-center hover:scale-105 active:scale-95 transition"><Video className="w-[18px] h-[18px]"/></button>
                </div>
              </div>
            ))}
            <div className="rounded-2xl bg-slate-100 dark:bg-slate-900/80 p-3 flex gap-2 text-[10px] leading-5 text-slate-500"><ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-teal-600"/> با انتخاب آیکن تلفن تماس صوتی و با انتخاب آیکن دوربین تماس تصویری شروع می‌شود؛ دیگر منوی انتخاب جداگانه نمایش داده نمی‌شود.</div>
          </div>
        )}
      </section>
    </div>
  );
}
