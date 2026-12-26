import { useState } from 'react';
import { BellRing, BellOff } from 'lucide-react';
const KEY='sadra_notice_notifications_v1';
export function NotificationOptIn(){
 const [enabled,setEnabled]=useState(()=>{try{return localStorage.getItem(KEY)==='1'&&'Notification'in window&&Notification.permission==='granted';}catch{return false;}});
 const [message,setMessage]=useState('');
 const activate=async()=>{
  if(!('Notification'in window)){setMessage('این مرورگر از اعلان پشتیبانی نمی‌کند.');return;}
  try{
   const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
   if(permission!=='granted'){setMessage('اجازه اعلان داده نشد. از تنظیمات مرورگر آن را فعال کنید.');return;}
   localStorage.setItem(KEY,'1');setEnabled(true);setMessage('اعلان اطلاعیه‌ها فعال شد؛ هنگام بازبودن برنامه، اطلاعیه جدید را خبر می‌دهیم.');
  }catch{setMessage('فعال‌سازی اعلان در این مرورگر ممکن نشد.');}
 };
 const disable=()=>{localStorage.removeItem(KEY);setEnabled(false);setMessage('اعلان اطلاعیه‌ها در این دستگاه غیرفعال شد.');};
 return <div dir="rtl" className="flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 p-3 dark:border-sky-900 dark:bg-sky-950/30">
  <div className="min-w-0"><div className="text-xs font-black text-sky-900 dark:text-sky-100">اعلان اطلاعیه‌های جدید</div><p className="mt-1 text-[10px] leading-5 text-sky-800 dark:text-sky-200">{message||'با فعال‌سازی، هنگام بازبودن برنامه از اطلاعیه تازه باخبر می‌شوید.'}</p></div>
  <button type="button" onClick={enabled?disable:()=>void activate()} className="shrink-0 rounded-lg bg-sky-700 px-3 py-2 text-[10px] font-black text-white">{enabled?<><BellOff className="ml-1 inline h-3 w-3"/>خاموش</>:<><BellRing className="ml-1 inline h-3 w-3"/>فعال‌سازی</>}</button>
 </div>;
}
