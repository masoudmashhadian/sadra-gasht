import { useEffect, useMemo, useRef, useState } from 'react';
import { Heart, MessageCircle, ImagePlus, Send, Flag, Trophy, Gift, Camera, X, Sparkles } from 'lucide-react';

type Post = { id:string; name:string; place:string; text:string; image:string; likes:number; liked:boolean; comments:{name:string;text:string}[]; createdAt:string; };
const KEY='sadra_moments_preview_v1';
const seed:Post[]=[
 {id:'m1',name:'زائر مهربان',place:'کربلای معلی',text:'اولین نگاه به گنبد طلایی امام حسین (ع)، لحظه‌ای که هیچ‌وقت فراموش نمی‌کنم. یا حسین ❤️',image:'https://images.unsplash.com/photo-1564769625905-50e93615e769?auto=format&fit=crop&w=1100&q=85',likes:128,liked:false,comments:[{name:'زهرا',text:'زیارت قبول 🌹'},{name:'علی',text:'چه حس قشنگی'}],createdAt:'امروز'},
 {id:'m2',name:'همسفر کربلا',place:'بین‌الحرمین',text:'قدم زدن در بین‌الحرمین؛ آرامشی فراتر از کلمات.',image:'https://images.unsplash.com/photo-1584551246679-0daf3d275d0f?auto=format&fit=crop&w=1100&q=85',likes:96,liked:false,comments:[{name:'مریم',text:'ان‌شاءالله قسمت همه'}],createdAt:'دیروز'},
 {id:'m3',name:'مسافر نجف',place:'نجف اشرف',text:'سلام بر امیرالمؤمنین (ع). از این قاب، عطر حرم را حس کنید.',image:'https://images.unsplash.com/photo-1591604129939-f1efa4d9f7fa?auto=format&fit=crop&w=1100&q=85',likes:74,liked:false,comments:[],createdAt:'۲ روز پیش'}
];
const blocked=['احمق','بی‌شعور','کثافت','فحش'];
export function MomentsView(){
 const [posts,setPosts]=useState<Post[]>(()=>{try{const v=localStorage.getItem(KEY);return v?JSON.parse(v):seed;}catch{return seed;}});
 const [caption,setCaption]=useState(''),[place,setPlace]=useState('کربلای معلی'),[photo,setPhoto]=useState(''),[comment,setComment]=useState<Record<string,string>>({});
 const [notice,setNotice]=useState(''),[showComposer,setShowComposer]=useState(false);
 const cameraRef=useRef<HTMLInputElement>(null), galleryRef=useRef<HTMLInputElement>(null);
 useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(posts));}catch{}},[posts]);
 const leaders=useMemo(()=>[...posts].sort((a,b)=>b.likes-a.likes).slice(0,3),[posts]);
 const notify=(s:string)=>{setNotice(s);window.setTimeout(()=>setNotice(''),2800);};
 const handlePhotoFile=(f?:File)=>{if(!f)return;if(f.size>3*1024*1024){notify('حجم عکس باید کمتر از ۳ مگابایت باشد.');return;}const reader=new FileReader();reader.onload=()=>setPhoto(String(reader.result||''));reader.readAsDataURL(f);};
 const addPost=()=>{if(!caption.trim()||!photo){notify('لطفاً عکس و متن خاطره را وارد کنید.');return;}const normalized=caption.replace(/[\u200c\s]/g,'').toLowerCase();if(blocked.some(w=>normalized.includes(w.replace(/\s/g,'')))){notify('متن شما نیاز به بازبینی دارد و فعلاً منتشر نشد.');return;}setPosts(p=>[{id:'p'+Date.now(),name:'همسفر صدرا',place,text:caption.trim(),image:photo,likes:0,liked:false,comments:[],createdAt:'همین حالا'},...p]);setCaption('');setPhoto('');setShowComposer(false);notify('خاطره در پیش‌نمایش این دستگاه اضافه شد.');};
 const like=(id:string)=>setPosts(p=>p.map(x=>x.id===id?{...x,liked:!x.liked,likes:Math.max(0,x.likes+(x.liked?-1:1))}:x));
 const sendComment=(id:string)=>{const value=(comment[id]||'').trim();if(!value)return;setPosts(p=>p.map(x=>x.id===id?{...x,comments:[...x.comments,{name:'همسفر صدرا',text:value}]}:x));setComment(v=>({...v,[id]:''}));};
 const report=(id:string)=>{notify('گزارش نمونه ثبت شد؛ در نسخه سروری به مدیر ارسال می‌شود.');};
 return <div dir="rtl" className="mx-auto max-w-3xl space-y-4 pb-5">
  <section className="overflow-hidden rounded-3xl bg-gradient-to-l from-teal-900 via-teal-700 to-cyan-700 p-5 text-white shadow-lg">
   <div className="flex items-center justify-between gap-3"><div><div className="flex items-center gap-2 text-xs font-bold text-teal-100"><Sparkles className="h-4 w-4"/> جامعه همسفران صدرا گشت</div><h2 className="mt-2 text-2xl font-black">لحظه‌ها با صدرا گشت</h2><p className="mt-1 text-sm text-teal-50/90">قاب‌هایی از زیارت، خاطره‌هایی برای همیشه</p></div><div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15"><Camera className="h-8 w-8"/></div></div>
   <button onClick={()=>setShowComposer(v=>!v)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-sm font-black text-teal-800 shadow"><ImagePlus className="h-4 w-4"/> ثبت یک لحظه تازه</button>
  </section>
  {showComposer&&<section className="space-y-3 rounded-2xl border border-teal-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
   <div className="flex items-center justify-between"><h3 className="font-black">خاطره تازه</h3><button onClick={()=>setShowComposer(false)} aria-label="بستن"><X className="h-5 w-5"/></button></div>
   <input value={place} onChange={e=>setPlace(e.target.value)} placeholder="مکان سفر" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"/>
   <textarea value={caption} onChange={e=>setCaption(e.target.value)} placeholder="خاطره‌ات را برای همسفران بنویس..." rows={3} className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"/>
   <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{handlePhotoFile(e.target.files?.[0]);e.currentTarget.value='';}}/>
   <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={e=>{handlePhotoFile(e.target.files?.[0]);e.currentTarget.value='';}}/>
   <div className="grid grid-cols-2 gap-2">
    <button onClick={()=>cameraRef.current?.click()} className="flex items-center justify-center gap-2 rounded-xl bg-teal-700 p-3 text-sm font-bold text-white"><Camera className="h-4 w-4"/> عکس با دوربین</button>
    <button onClick={()=>galleryRef.current?.click()} className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-teal-400 p-3 text-sm font-bold text-teal-700 dark:text-teal-300"><ImagePlus className="h-4 w-4"/> انتخاب از گالری</button>
   </div>
   {photo&&<img src={photo} alt="پیش‌نمایش عکس انتخاب‌شده" className="max-h-64 w-full rounded-xl object-cover"/>}
   <button onClick={addPost} className="w-full rounded-xl bg-teal-700 py-3 font-black text-white">ثبت در پیش‌نمایش</button>
  </section>}
  <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30"><div className="mb-3 flex items-center gap-2 font-black text-amber-800 dark:text-amber-300"><Trophy className="h-5 w-5"/> همسفران محبوب این پیش‌نمایش</div><div className="grid grid-cols-3 gap-2">{leaders.map((p,i)=><div key={p.id} className="rounded-xl bg-white p-2 text-center dark:bg-slate-900"><div className="mx-auto grid h-8 w-8 place-items-center rounded-full bg-amber-100 font-black text-amber-700">{i+1}</div><div className="mt-2 truncate text-xs font-black">{p.name}</div><div className="mt-1 text-[11px] text-slate-500">{p.likes.toLocaleString('fa-IR')} پسند</div></div>)}</div><div className="mt-3 flex items-center gap-2 text-[11px] text-amber-800 dark:text-amber-300"><Gift className="h-4 w-4"/> هدیه‌های ویژه صدرا گشت پس از تأیید مدیر در این قسمت معرفی می‌شوند.</div></section>
  {posts.map(p=><article key={p.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between p-3"><div><div className="text-sm font-black">{p.name}</div><div className="mt-0.5 text-[11px] text-slate-500">{p.place} · {p.createdAt}</div></div><button onClick={()=>report(p.id)} aria-label="گزارش محتوا" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><Flag className="h-4 w-4"/></button></div><img src={p.image} alt={'خاطره سفر '+p.place} loading="lazy" className="max-h-[440px] w-full bg-slate-100 object-cover"/><div className="space-y-3 p-3"><p className="text-sm leading-7">{p.text}</p><div className="flex items-center gap-4"><button onClick={()=>like(p.id)} className={`inline-flex items-center gap-1.5 text-sm font-bold ${p.liked?'text-rose-600':'text-slate-600 dark:text-slate-300'}`}><Heart className={`h-5 w-5 ${p.liked?'fill-current':''}`}/>{p.likes.toLocaleString('fa-IR')}</button><span className="inline-flex items-center gap-1.5 text-sm text-slate-500"><MessageCircle className="h-5 w-5"/>{p.comments.length.toLocaleString('fa-IR')} دیدگاه</span></div>{p.comments.length>0&&<div className="space-y-2 border-t border-slate-100 pt-2 dark:border-slate-800">{p.comments.map((c,i)=><p key={i} className="text-xs leading-6"><strong>{c.name}:</strong> {c.text}</p>)}</div>}<div className="flex gap-2"><input value={comment[p.id]||''} onChange={e=>setComment(v=>({...v,[p.id]:e.target.value}))} onKeyDown={e=>{if(e.key==='Enter')sendComment(p.id)}} placeholder="دیدگاهت را بنویس..." className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"/><button onClick={()=>sendComment(p.id)} aria-label="ارسال دیدگاه" className="grid h-9 w-10 place-items-center rounded-xl bg-teal-700 text-white"><Send className="h-4 w-4"/></button></div></div></article>)}
  {notice&&<div role="status" className="fixed bottom-24 left-3 right-3 z-50 mx-auto max-w-md rounded-xl bg-slate-900 px-4 py-3 text-center text-sm font-bold text-white shadow-xl">{notice}</div>}
 </div>;
}
