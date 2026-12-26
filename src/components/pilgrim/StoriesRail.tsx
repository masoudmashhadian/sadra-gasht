import { useEffect, useMemo, useState } from 'react';
import { X, ChevronLeft, ChevronRight, Play } from 'lucide-react';

type Story = { id:string; title:string; image:string; createdAt:string };
const API='https://sadra-announcements.masoudcloud-ai.workers.dev/api';

export function StoriesRail() {
  const [stories,setStories]=useState<Story[]>([]);
  const [active,setActive]=useState(0);
  const [open,setOpen]=useState(false);
  const [progress,setProgress]=useState(0);
  useEffect(()=>{
    let live=true;
    const load=()=>fetch(API+'/public/stories',{cache:'no-store'}).then(r=>r.json()).then(d=>{
      if(live&&Array.isArray(d.stories)) setStories(d.stories.filter((s:Story)=>s&&typeof s.id==='string'&&typeof s.image==='string').slice(0,20));
    }).catch(()=>undefined);
    void load();
    const id=window.setInterval(load,60000);
    return()=>{live=false;window.clearInterval(id);};
  },[]);
  useEffect(()=>{
    if(!open||!stories.length)return;
    setProgress(0);
    const started=Date.now();
    const id=window.setInterval(()=>{
      const p=Math.min(100,(Date.now()-started)/60);
      setProgress(p);
      if(p>=100){if(active<stories.length-1)setActive(v=>v+1);else setOpen(false);}
    },60);
    return()=>window.clearInterval(id);
  },[open,active,stories.length]);
  const current=stories[active];
  if(!stories.length)return null;
  return <>
    <section dir="rtl" className="space-y-2">
      <div className="flex items-center justify-between"><h2 className="text-sm font-black text-slate-900 dark:text-white">استوری‌های صدرا گشت</h2><span className="text-[10px] text-slate-500">ویژه زائران</span></div>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {stories.map((s,i)=><button key={s.id} type="button" onClick={()=>{setActive(i);setOpen(true);}} className="w-[76px] shrink-0 text-center">
          <span className="mx-auto block h-[68px] w-[68px] rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-fuchsia-600 p-[3px] shadow-sm"><span className="block h-full w-full rounded-full bg-white p-[2px] dark:bg-slate-900"><img src={s.image} alt="" className="h-full w-full rounded-full object-cover"/></span></span>
          <span className="mt-1 block truncate text-[10px] font-bold text-slate-700 dark:text-slate-200">{s.title}</span>
        </button>)}
      </div>
    </section>
    {open&&current&&<div role="dialog" aria-modal="true" aria-label="نمایش استوری" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-2" onClick={()=>setOpen(false)}>
      <div className="relative flex h-[min(92dvh,780px)] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-slate-950" onClick={e=>e.stopPropagation()}>
        <div className="absolute left-3 right-3 top-3 z-10 flex gap-1">{stories.map((s,i)=><span key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"><span className="block h-full bg-white" style={{width:i<active?'100%':i===active?progress+'%':'0%'}}/></span>)}</div>
        <div className="absolute left-3 right-3 top-7 z-10 flex items-center justify-between text-white"><strong className="text-sm">{current.title}</strong><button type="button" onClick={()=>setOpen(false)} aria-label="بستن" className="rounded-full bg-black/40 p-2"><X className="h-5 w-5"/></button></div>
        <img src={current.image} alt={current.title} className="h-full w-full object-contain"/>
        <div className="absolute inset-y-0 right-0 w-1/4" onClick={()=>setActive(v=>Math.max(0,v-1))}/>
        <div className="absolute inset-y-0 left-0 w-1/4" onClick={()=>active<stories.length-1?setActive(v=>v+1):setOpen(false)}/>
      </div>
    </div>}
  </>;
}
