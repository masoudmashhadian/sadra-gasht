import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, Phone, Video, Mic, MicOff, Volume2, VolumeX, PhoneOff,
  ShieldCheck, VideoOff, Users, UserRound, Plus, Search, Clock3,
  PhoneIncoming, PhoneOutgoing, PhoneMissed, ContactRound, Wifi,
  Signal, X, Smartphone, Headphones, Info, CircleHelp, Pencil, Trash2,
} from 'lucide-react';

type CallMode = 'voice' | 'video';
type Screen = 'contacts' | 'dialer' | 'history' | 'active' | 'incoming' | 'invite';
type Contact = { id: string; name: string; relation: string; phone: string; initials: string; };
interface Props { open: boolean; onClose: () => void; }

const STORAGE_KEY = 'sadra_call_contacts_v1';
const readContacts = (): Contact[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) as Contact[] : [];
  } catch { return []; }
};
const formatDuration = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

export function CallCenterPreview({ open, onClose }: Props) {
  const [screen, setScreen] = useState<Screen>('contacts');
  const [contacts, setContacts] = useState<Contact[]>(readContacts);
  const [selected, setSelected] = useState<Contact | null>(null);
  const [mode, setMode] = useState<CallMode>('voice');
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const [camera, setCamera] = useState(true);
  const [query, setQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newRelation, setNewRelation] = useState('مادر');
  const [newPhone, setNewPhone] = useState('');
  const [notice, setNotice] = useState('');
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [callerName, setCallerName] = useState('زائر صدرا گشت گیتی');
  const [inviteLink, setInviteLink] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('callInvite') === '1') {
      const caller = params.get('caller') || 'زائر صدرا گشت گیتی';
      const callMode = params.get('mode') === 'video' ? 'video' : 'voice';
      setSelected({ id: 'invite', name: caller, relation: 'زائر در کشور عراق', phone: '', initials: caller.slice(0, 1) || 'ز' });
      setMode(callMode);
      setScreen('incoming');
    }
  }, []);

  useEffect(() => {
    if (screen !== 'active') return;
    const id = window.setInterval(() => setSeconds(v => v + 1), 1000);
    return () => window.clearInterval(id);
  }, [screen]);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts)); } catch { /* storage may be unavailable */ }
  }, [contacts]);

  useEffect(() => {
    if (!open) {
      setScreen('contacts');
      setSeconds(0);
      setNotice('');
    }
  }, [open]);

  const visibleContacts = useMemo(() => contacts.filter(c =>
    (c.name + ' ' + c.relation + ' ' + c.phone).includes(query.trim())
  ), [contacts, query]);

  if (!open) return null;

  const closeCall = () => { setScreen('contacts'); setSeconds(0); setMuted(false); setSpeaker(false); };
  const requestMedia = async (videoCall: boolean) => {
    try {
      const stream = await navigator.mediaDevices?.getUserMedia({ audio: true, video: videoCall });
      stream?.getTracks().forEach(track => track.stop());
      setPermission('granted');
      setNotice('دسترسی میکروفن و دوربین تأیید شد؛ برای تماس واقعی، سرویس تماس صدرا باید به سرور متصل شود.');
    } catch {
      setPermission('denied');
      setNotice('دسترسی میکروفن یا دوربین داده نشد. از تنظیمات مرورگر مجوز را فعال کنید.');
    }
  };
  const startCall = async (person: Contact, callMode: CallMode) => {
    setSelected(person);
    setMode(callMode);
    setSeconds(0);
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('callInvite', '1');
    url.searchParams.set('caller', callerName.trim() || 'زائر صدرا گشت گیتی');
    url.searchParams.set('mode', callMode);
    setInviteLink(url.toString());
    setScreen('invite');
  };
  const shareInvite = async () => {
    const who = callerName.trim() || 'زائر صدرا گشت گیتی';
    const message = 'درخواست تماس از سوی ' + who + '\n\nاین زائر هم‌اکنون در کشور عراق حضور دارد و درخواست تماس ' + (mode === 'video' ? 'تصویری' : 'صوتی') + ' با شما را ثبت کرده است. برای مشاهده و پاسخ، لینک زیر را باز کنید:\n' + inviteLink + '\n\nمرکز ارتباط زائران صدرا گشت گیتی';
    try {
      if (navigator.share) await navigator.share({ title: 'درخواست تماس صدرا گشت گیتی', text: message, url: inviteLink });
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(message); setNotice('متن دعوت و لینک کپی شد؛ آن را در پیام‌رسان دلخواه ارسال کنید.'); }
      else window.prompt('متن دعوت را کپی کنید:', message);
    } catch { setNotice('ارسال لغو شد؛ می‌توانید لینک را کپی و دستی ارسال کنید.'); }
  };
  const copyInvite = async () => {
    try { await navigator.clipboard.writeText(inviteLink); setNotice('لینک دعوت کپی شد.'); }
    catch { window.prompt('لینک دعوت را کپی کنید:', inviteLink); }
  };
  const resetContactForm = () => {
    setNewName('');
    setNewRelation('مادر');
    setNewPhone('');
    setEditingId(null);
    setShowAdd(false);
  };
  const addContact = () => {
    const name = newName.trim();
    const phone = newPhone.replace(/[^0-9+]/g, '');
    if (!name || phone.length < 8) { setNotice('نام و شماره تلفن معتبر را وارد کنید.'); return; }
    if (editingId) {
      setContacts(old => old.map(c => c.id === editingId
        ? { ...c, name, relation: newRelation, phone, initials: name.slice(0, 1) }
        : c
      ));
      resetContactForm();
      setNotice('اطلاعات مخاطب ویرایش و ذخیره شد.');
      return;
    }
    setContacts(old => [{ id: crypto.randomUUID(), name, relation: newRelation, phone, initials: name.slice(0, 1) }, ...old]);
    resetContactForm();
    setNotice('مخاطب روی همین دستگاه ذخیره شد. تأیید شماره و همگام‌سازی حساب هنوز به سرویس مرکزی نیاز دارد.');
  };
  const editContact = (person: Contact) => {
    setNewName(person.name);
    setNewRelation(person.relation);
    setNewPhone(person.phone);
    setEditingId(person.id);
    setShowAdd(true);
    setNotice('');
  };
  const deleteContact = (person: Contact) => {
    if (!window.confirm('مخاطب «' + person.name + '» حذف شود؟')) return;
    setContacts(old => old.filter(c => c.id !== person.id));
    if (editingId === person.id) resetContactForm();
    if (selected?.id === person.id) setSelected(null);
    setNotice('مخاطب حذف شد.');
  };

  const header = (
    <header className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-7 py-4 border-b border-white/10 bg-[#101d2b] text-white">
      <div className="flex items-center gap-3 min-w-0">
        <button onClick={screen === 'active' || screen === 'incoming' ? closeCall : onClose} className="w-11 h-11 rounded-2xl bg-white/10 hover:bg-white/15 grid place-items-center" aria-label="بازگشت"><ArrowRight className="w-5 h-5"/></button>
        <div className="min-w-0"><div className="font-black text-base sm:text-lg">مرکز تماس صدرا</div><div className="text-xs text-slate-300 mt-1 flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400"/>{screen === 'active' ? 'صفحه تماس' : 'تماس اینترنتی و خانوادگی'}</div></div>
      </div>
      <div className="flex items-center gap-2 rounded-full bg-white/5 border border-white/10 px-3 py-2 text-[11px] text-slate-300"><ShieldCheck className="w-4 h-4 text-emerald-400"/> ارتباط امن</div>
    </header>
  );

  return (
    <div className="fixed inset-0 z-[130] bg-[#08111d] text-white flex flex-col" dir="rtl">
      <section className="w-full h-full flex flex-col overflow-hidden">
        {(screen === 'active' || screen === 'incoming') ? null : header}
        {screen === 'active' || screen === 'incoming' ? (
          <main className="flex-1 min-h-0 h-[100dvh] overflow-y-auto flex flex-col items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)] bg-[radial-gradient(ellipse_at_50%_0%,_#145b61_0%,_#102b3b_38%,_#08111d_78%)]">
            <div className="w-full max-w-3xl flex items-center justify-between text-xs text-slate-300">
              <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"/> آماده‌سازی تماس اینترنتی</span>
              <span className="flex items-center gap-2"><Signal className="w-4 h-4"/> صدرا کال</span>
            </div>
            <div className="flex flex-col items-center text-center gap-4 my-5">
              <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full border-4 border-white/15 bg-gradient-to-br from-teal-500 to-cyan-800 shadow-2xl grid place-items-center text-5xl sm:text-6xl font-black">{selected?.initials || '؟'}</div>
              <div className="text-2xl sm:text-3xl font-black">{selected?.name || 'مخاطب'}</div>
              {screen === 'incoming' ? (
                <>
                  <div className="text-sm text-slate-300">درخواست تماس {mode === 'video' ? 'تصویری' : 'صوتی'} · از کشور عراق</div>
                  <div className="max-w-lg text-sm text-teal-50 leading-7 bg-white/10 border border-white/15 rounded-2xl p-4">با سلام و احترام؛ {selected?.name || 'یکی از زائران صدرا گشت گیتی'} که در حال حاضر در کشور عراق حضور دارد، درخواست برقراری تماس با شما را ثبت کرده است. در صورت تمایل، درخواست را بپذیرید.</div>
                  <div className="flex gap-3 w-full max-w-sm">
                    <button onClick={() => setNotice('درخواست دریافت شد؛ تماس زنده در نسخهٔ آزمایشی هنوز فعال نشده است.')} className="flex-1 rounded-2xl bg-emerald-600 py-4 font-black">پذیرش درخواست</button>
                    <button onClick={() => { window.history.replaceState({}, '', window.location.pathname + window.location.hash); onClose(); }} className="flex-1 rounded-2xl bg-rose-600 py-4 font-black">رد درخواست</button>
                  </div>
                  <div className="text-xs text-amber-200">در این نسخه فقط نمایش و ارسال لینک آزمایش می‌شود؛ تماس صوتی/تصویری هنوز متصل نشده است.</div>
                </>
              ) : (
                <>
                  <div className="text-sm text-slate-300">{selected?.relation} · {selected?.phone}</div>
                  <div className="rounded-full bg-white/10 border border-white/10 px-5 py-2 text-sm">{formatDuration(seconds)}</div>
                  <div className="max-w-lg text-sm text-amber-100/90 leading-7 bg-amber-400/10 border border-amber-300/20 rounded-2xl p-4">این صفحه و کنترل‌های تماس آماده شده‌اند؛ اما تماس زنده هنوز برقرار نمی‌شود، چون سرور صدرا توکن و سیگنالینگ تماس ندارد.</div>
                </>
              )}
            </div>
            {mode === 'video' && <div className="w-full max-w-3xl min-h-28 rounded-3xl border border-white/10 bg-black/20 flex items-center justify-center gap-2 text-sm text-slate-400"><Video className="w-5 h-5"/> تصویر مخاطب پس از اتصال سرویس تماس نمایش داده می‌شود.</div>}
            <div className="w-full max-w-xl grid grid-cols-4 gap-3 mt-5">
              <button onClick={() => setMuted(v => !v)} className="rounded-2xl bg-white/10 py-4 flex flex-col items-center gap-2 text-xs"><span className="w-11 h-11 rounded-full bg-white/10 grid place-items-center">{muted ? <MicOff/> : <Mic/>}</span>{muted ? 'میکروفن خاموش' : 'میکروفن'}</button>
              <button onClick={() => setSpeaker(v => !v)} className="rounded-2xl bg-white/10 py-4 flex flex-col items-center gap-2 text-xs"><span className="w-11 h-11 rounded-full bg-white/10 grid place-items-center">{speaker ? <Volume2/> : <VolumeX/>}</span>بلندگو</button>
              <button onClick={() => setCamera(v => !v)} className="rounded-2xl bg-white/10 py-4 flex flex-col items-center gap-2 text-xs"><span className="w-11 h-11 rounded-full bg-white/10 grid place-items-center">{camera ? <Video/> : <VideoOff/>}</span>دوربین</button>
              <button onClick={closeCall} className="rounded-2xl bg-rose-600 hover:bg-rose-500 py-4 flex flex-col items-center gap-2 text-xs"><span className="w-11 h-11 rounded-full bg-rose-700 grid place-items-center"><PhoneOff/></span>قطع تماس</button>
            </div>
          </main>
        ) : (
          <main className="flex-1 min-h-0 overflow-y-auto bg-[#08111d] text-white">
            <div className="max-w-5xl mx-auto p-4 sm:p-7 space-y-5">
              <div className="rounded-[28px] p-5 sm:p-7 bg-gradient-to-l from-[#075b60] via-[#087e82] to-[#123a55] text-white shadow-xl">
                <div className="flex items-center justify-between gap-4">
                  <div><div className="text-xs text-teal-100">ارتباط امن با عزیزان</div><h2 className="text-2xl sm:text-3xl font-black mt-2">همیشه در دسترس خانواده</h2><p className="text-sm text-teal-50/80 mt-2 leading-7">مخاطبان خانوادگی را ثبت کن و از همین بخش تماس بگیر.</p></div>
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-white/15 grid place-items-center shrink-0"><Phone className="w-9 h-9"/></div>
                </div>
                <div className="grid grid-cols-2 gap-3 mt-5">
                  <div className="rounded-2xl bg-black/15 p-3"><div className="text-xs text-teal-100">مخاطبان ثبت‌شده</div><div className="text-2xl font-black mt-1">{contacts.length.toLocaleString('fa-IR')}</div></div>
                  <div className="rounded-2xl bg-black/15 p-3"><div className="text-xs text-teal-100">وضعیت سرویس زنده</div><div className="text-sm font-bold mt-2 text-amber-200">در انتظار اتصال سرور</div></div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 bg-[#142335] p-1.5 rounded-2xl">
                <button onClick={() => setScreen('contacts')} className="rounded-xl py-3 text-sm font-bold bg-[#1b2b3d] shadow text-teal-700 dark:text-teal-300 flex justify-center gap-2"><Users className="w-4 h-4"/> مخاطبان</button>
                <button onClick={() => setScreen('history')} className="rounded-xl py-3 text-sm font-bold text-slate-500 flex justify-center gap-2"><Clock3 className="w-4 h-4"/> تاریخچه</button>
                <button onClick={() => setScreen('dialer')} className="rounded-xl py-3 text-sm font-bold text-slate-500 flex justify-center gap-2"><Phone className="w-4 h-4"/> شماره‌گیر</button>
              </div>

              {screen === 'contacts' && <>
                <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                  <div><h3 className="font-black text-lg">خانواده من</h3><p className="text-xs text-slate-500 mt-1">می‌توانی چندین شماره از اعضای خانواده را جداگانه ثبت کنی؛ هر مخاطب با نام، نسبت و شماره خودش نمایش داده می‌شود.</p></div>
                  <button onClick={() => { if (showAdd) resetContactForm(); else { setEditingId(null); setNewName(''); setNewRelation('مادر'); setNewPhone(''); setShowAdd(true); } }} className="rounded-2xl bg-teal-700 text-white px-5 py-3 font-bold text-sm flex items-center justify-center gap-2"><Plus className="w-4 h-4"/> افزودن مخاطب</button>
                </div>
                {showAdd && <div className="rounded-3xl bg-[#111d2b] border border-slate-700 p-4 sm:p-5 space-y-3">
                  <h4 className="font-black">{editingId ? 'ویرایش مخاطب' : 'ثبت عضو خانواده'}</h4><p className="text-xs text-slate-400">برای ثبت نفر بعدی دوباره «افزودن مخاطب» را بزن؛ محدودیتی برای دو یا سه شماره وجود ندارد.</p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="نام و نام خانوادگی" className="w-full rounded-xl border border-slate-700 dark:border-slate-700 bg-transparent px-4 py-3 outline-none"/>
                    <select value={newRelation} onChange={e => setNewRelation(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-4 py-3"><option>مادر</option><option>پدر</option><option>همسر</option><option>خواهر</option><option>برادر</option><option>فرزند</option><option>سایر</option></select>
                    <input value={newPhone} onChange={e => setNewPhone(e.target.value)} inputMode="tel" placeholder="شماره موبایل با پیش‌شماره" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-4 py-3 outline-none sm:col-span-2"/>
                  </div>
                  <div className="flex gap-2"><button onClick={addContact} className="rounded-xl bg-teal-700 text-white px-5 py-3 text-sm font-bold">{editingId ? 'ذخیره ویرایش' : 'ذخیره مخاطب'}</button><button onClick={resetContactForm} className="rounded-xl bg-[#1b2b3d] px-5 py-3 text-sm">انصراف</button></div>
                </div>}
                <div className="relative"><Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="جست‌وجوی نام یا شماره" className="w-full rounded-2xl bg-[#111d2b] border border-slate-200 dark:border-slate-800 pr-11 pl-4 py-4 outline-none"/></div>
                {visibleContacts.length ? <div className="grid sm:grid-cols-2 gap-3">{visibleContacts.map(person => <article key={person.id} className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-800 text-white grid place-items-center text-2xl font-black shrink-0">{person.initials}</div>
                  <div className="flex-1 min-w-0"><div className="font-black">{person.name}</div><div className="text-xs text-slate-500 mt-1">{person.relation} · {person.phone}</div><div className="text-[10px] text-amber-600 mt-2">تأیید شماره انجام نشده</div></div>
                  <div className="flex flex-col gap-2"><div className="flex gap-2"><button onClick={() => startCall(person, 'voice')} title="تماس صوتی" aria-label="تماس صوتی" className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 grid place-items-center"><Phone className="w-5 h-5"/></button><button onClick={() => startCall(person, 'video')} title="تماس تصویری" aria-label="تماس تصویری" className="w-10 h-10 rounded-full bg-sky-100 text-sky-800 grid place-items-center"><Video className="w-5 h-5"/></button></div><div className="flex gap-2"><button onClick={() => editContact(person)} title="ویرایش مخاطب" aria-label="ویرایش مخاطب" className="flex-1 rounded-xl border border-sky-200 text-sky-700 dark:text-sky-300 py-2 text-xs font-bold flex items-center justify-center gap-1"><Pencil className="w-3.5 h-3.5"/> ویرایش</button><button onClick={() => deleteContact(person)} title="حذف مخاطب" aria-label="حذف مخاطب" className="flex-1 rounded-xl border border-rose-200 text-rose-700 dark:text-rose-300 py-2 text-xs font-bold flex items-center justify-center gap-1"><Trash2 className="w-3.5 h-3.5"/> حذف</button></div></div>
                </article>)}</div> : <div className="rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-700 p-10 text-center"><ContactRound className="w-10 h-10 mx-auto text-slate-400"/><div className="font-bold mt-3">هنوز مخاطبی ثبت نشده</div><p className="text-xs text-slate-500 mt-2">با دکمهٔ افزودن مخاطب، پدر، مادر یا سایر اعضای خانواده را وارد کن.</p></div>}
              </>}

              {screen === 'invite' && <div className="rounded-3xl bg-[#111d2b] border border-slate-700 p-5 sm:p-7 space-y-4">
                <div><h3 className="text-lg font-black">ساخت لینک دعوت تماس</h3><p className="text-xs text-slate-300 mt-2 leading-6">نام تماس‌گیرنده را وارد کنید و لینک را در پیام‌رسان برای مخاطب بفرستید.</p></div>
                <label className="block text-sm font-bold">نام تماس‌گیرنده</label>
                <input value={callerName} onChange={e => setCallerName(e.target.value)} className="w-full rounded-xl border border-slate-600 bg-[#0b1724] px-4 py-3 text-white outline-none" placeholder="نام زائر یا تماس‌گیرنده"/>
                <div className="rounded-2xl bg-[#0b1724] p-4 text-sm leading-7 text-slate-200">با سلام و احترام؛ <b>{callerName || 'زائر صدرا گشت گیتی'}</b> که در حال حاضر در کشور عراق حضور دارد، درخواست تماس {mode === 'video' ? 'تصویری' : 'صوتی'} با شما را ثبت کرده است. برای مشاهده و پاسخ به درخواست، لینک زیر را باز کنید.</div>
                <div className="rounded-xl border border-slate-600 bg-black/20 p-3 text-xs break-all text-teal-200" dir="ltr">{inviteLink}</div>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={shareInvite} className="rounded-xl bg-teal-700 py-3 font-black text-sm flex items-center justify-center gap-2"><Smartphone className="w-4 h-4"/> ارسال با پیام‌رسان</button>
                  <button onClick={copyInvite} className="rounded-xl border border-teal-500 text-teal-200 py-3 font-bold text-sm">کپی لینک</button>
                </div>
                <p className="text-[11px] text-amber-200 leading-6">فعلاً ارسال از طریق اشتراک‌گذاری گوشی انجام می‌شود؛ پلن پیامکی بعداً به همین بخش متصل خواهد شد. این لینک صفحهٔ دعوت را نمایش می‌دهد و هنوز تماس زنده برقرار نمی‌کند.</p>
                <button onClick={() => setScreen('contacts')} className="w-full rounded-xl bg-[#26384b] py-3 text-sm">بازگشت به مخاطبان</button>
              </div>}
              {screen === 'history' && <div className="rounded-3xl bg-white dark:bg-slate-900 p-8 text-center border border-slate-200 dark:border-slate-800"><Clock3 className="w-10 h-10 mx-auto text-slate-400"/><h3 className="font-black mt-3">تاریخچه تماس‌ها</h3><p className="text-sm text-slate-500 mt-2">پس از راه‌اندازی سرویس تماس، تماس‌های ورودی و خروجی اینجا ثبت می‌شوند.</p></div>}
              {screen === 'dialer' && <div className="rounded-3xl bg-white dark:bg-slate-900 p-6 border border-slate-200 dark:border-slate-800 max-w-md mx-auto"><h3 className="font-black text-center">شماره‌گیر</h3><input value={newPhone} onChange={e => setNewPhone(e.target.value)} inputMode="tel" placeholder="شماره مقصد ایران" className="w-full text-center text-xl tracking-wider rounded-2xl border border-slate-200 dark:border-slate-700 bg-transparent px-4 py-4 mt-4"/><button onClick={() => setNotice('تماس با شماره‌گیری مستقیم پس از اتصال سرویس مرکزی فعال می‌شود.')} className="w-full rounded-2xl bg-emerald-600 text-white py-4 font-black mt-4 flex items-center justify-center gap-2"><Phone className="w-5 h-5"/> تماس</button></div>}
              <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900 p-4 flex gap-3 text-xs leading-6 text-sky-900 dark:text-sky-100"><Info className="w-5 h-5 shrink-0 mt-0.5"/> این نسخه، صفحهٔ کامل مدیریت مخاطب و رابط تماس را دارد؛ تماس واقعی بین دو گوشی هنوز فعال نیست و برای آن باید سرور سیگنالینگ، توکن امن و سرویس WebRTC متصل شود. ذخیرهٔ فعلی مخاطبان فقط محلی است.</div>
              </div>
            </main>
        )}
        {notice && <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-auto sm:w-[min(560px,90vw)] z-[150] rounded-2xl bg-slate-900 text-white shadow-2xl border border-white/10 p-4 flex items-start gap-3"><Info className="w-5 h-5 text-teal-300 shrink-0"/><p className="text-sm leading-6 flex-1">{notice}</p><button onClick={() => setNotice('')} aria-label="بستن"><X className="w-4 h-4"/></button></div>}
      </section>
    </div>
  );
}
