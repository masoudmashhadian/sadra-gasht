const ORIGIN = "https://masoudmashhadian.github.io";
const KEY = "sadra_moments_v1";
const MAX_IMAGE = 820000;
const MAX_POSTS = 24;
const MAX_COMMENTS = 80;
const BLOCKED = ["پورن","سکس","سکسی","برهنه","لخت","جنده","کیر","کون","کسکش","شهوت","porn","nude","nudes","sex video","onlyfans"];
const AD_WORDS = ["تبلیغ","تبلیغات","فروش فوری","خرید و فروش","کانال من","پیج من","کد تخفیف","درآمد تضمینی","لینک عضویت","ارسال پیام خصوصی"];
const cors = {"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Methods":"GET, POST, PATCH, DELETE, OPTIONS","Access-Control-Allow-Headers":"Content-Type, Authorization","Vary":"Origin"};
function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});}
function cleanText(v,max){return typeof v==="string"?v.normalize("NFKC").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"").trim().slice(0,max):"";}
function norm(v){return cleanText(v,2000).toLowerCase().replace(/[\u200c\sـ\u064b-\u065f]/g,"").replace(/[ي]/g,"ی").replace(/[ك]/g,"ک");}
function contentIssue(v){const n=norm(v);if(BLOCKED.some(w=>n.includes(norm(w))))return "محتوای ارسالی شامل واژه نامناسب است.";if(AD_WORDS.some(w=>n.includes(norm(w))))return "انتشار تبلیغات و معرفی تجاری در بخش زائران مجاز نیست.";if(/https?:\/\/|www\.|t\.me\/|telegram\.me\//i.test(v))return "ارسال لینک و تبلیغات در این بخش مجاز نیست.";return "";}
async function readPosts(env){try{const p=await env.MOMENTS_KV.get(KEY,"json");return Array.isArray(p)?p:[];}catch{return [];}}
async function writePosts(env,posts){await env.MOMENTS_KV.put(KEY,JSON.stringify(posts));}
async function digest(v){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");}
async function isSuperAdmin(request,env){
 const auth=request.headers.get("Authorization")||"";
 if(!/^Bearer\s+\S+$/i.test(auth))return false;
 try{
  const probe=await fetch("https://sadra-gasht-api.masoudcloud-ai.workers.dev/api/admin/session-check",{method:"GET",headers:{Authorization:auth,Accept:"application/json"},cache:"no-store"});
  const result=await probe.json().catch(()=>null);
  return probe.status===200&&result?.ok===true&&result?.role==="sadra_admin";
 }catch{return false;}
}
function publicPost(p){
 return {id:p.id,name:"همسفر صدرا",place:p.place,text:p.text,image:p.image,likes:Number(p.likes||0),comments:(Array.isArray(p.comments)?p.comments:[]).filter(c=>c.status==="approved").map(c=>({id:c.id,text:c.text,createdAt:c.createdAt,author:"زائر"})),createdAt:p.createdAt};
}
function adminPost(p){
 return {...p,authorName:"نام زائر احراز نشده است",comments:(Array.isArray(p.comments)?p.comments:[]).map(c=>({...c,authorName:"زائر بدون احراز هویت"}))};
}
async function limited(env,key,limit,ttl=3600){const count=Number(await env.MOMENTS_KV.get(key)||"0");if(count>=limit)return false;await env.MOMENTS_KV.put(key,String(count+1),{expirationTtl:ttl});return true;}
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(url.pathname==="/health")return reply({ok:true,service:"sadra-moments",moderation:"server-text-filter-and-admin-review",comments:true,likes:true});
 if(url.pathname==="/api/moments"&&request.method==="GET"){
  const posts=await readPosts(env);
  return reply({posts:posts.filter(p=>p.status==="approved").sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).map(publicPost)});
 }
 if(url.pathname==="/api/moments"&&request.method==="POST"){
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  if(!await limited(env,"rate:submit:"+ip,3))return reply({error:"محدودیت ثبت خاطره؛ یک ساعت دیگر دوباره تلاش کنید."},429);
  let body;try{body=await request.json();}catch{return reply({error:"درخواست نامعتبر است."},400);}
  const text=cleanText(body.text,500),place=cleanText(body.place,80)||"سفر زیارتی",image=typeof body.image==="string"?body.image:"";
  if(!text||!image)return reply({error:"متن و عکس خاطره الزامی است."},400);
  const issue=contentIssue(text);if(issue)return reply({error:issue},400);
  if(!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(image)||image.length>MAX_IMAGE)return reply({error:"عکس نامعتبر یا بزرگ‌تر از حد مجاز است. عکس را کوچک‌تر کنید."},400);
  const posts=await readPosts(env);if(posts.length>=MAX_POSTS)return reply({error:"ظرفیت موقت ثبت لحظه‌ها تکمیل است؛ بعداً تلاش کنید."},429);
  const post={id:crypto.randomUUID(),name:"همسفر صدرا",place,text,image,likes:0,likedBy:[],comments:[],reports:0,status:"pending",createdAt:new Date().toISOString()};
  posts.unshift(post);await writePosts(env,posts);
  return reply({ok:true,status:"pending",message:"خاطره دریافت شد و پس از بررسی مدیر نمایش داده می‌شود."},201);
 }
 const commentMatch=url.pathname.match(/^\/api\/moments\/([^/]+)\/comments$/);
 if(commentMatch&&request.method==="POST"){
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  if(!await limited(env,"rate:comment:"+ip,10))return reply({error:"تعداد دیدگاه‌ها بیش از حد مجاز است؛ بعداً تلاش کنید."},429);
  let body;try{body=await request.json();}catch{return reply({error:"درخواست نامعتبر است."},400);}
  const text=cleanText(body.text,300);if(!text)return reply({error:"متن دیدگاه را بنویسید."},400);
  const issue=contentIssue(text);if(issue)return reply({error:issue},400);
  const posts=await readPosts(env),post=posts.find(p=>p.id===commentMatch[1]&&p.status==="approved");
  if(!post)return reply({error:"لحظه پیدا نشد."},404);
  post.comments=Array.isArray(post.comments)?post.comments:[];
  if(post.comments.length>=MAX_COMMENTS)return reply({error:"ظرفیت دیدگاه‌های این مطلب تکمیل شده است."},429);
  post.comments.push({id:crypto.randomUUID(),text,status:"pending",createdAt:new Date().toISOString(),authorName:"زائر بدون احراز هویت"});
  await writePosts(env,posts);
  return reply({ok:true,status:"pending",message:"دیدگاه برای بررسی مدیر ارسال شد."},201);
 }
 const likeMatch=url.pathname.match(/^\/api\/moments\/([^/]+)\/like$/);
 if(likeMatch&&request.method==="POST"){
  let body;try{body=await request.json();}catch{return reply({error:"درخواست نامعتبر است."},400);}
  const device=typeof body.deviceId==="string"?body.deviceId:"";
  if(!/^[a-f0-9-]{24,64}$/i.test(device))return reply({error:"شناسه دستگاه معتبر نیست."},400);
  const posts=await readPosts(env),post=posts.find(p=>p.id===likeMatch[1]&&p.status==="approved");
  if(!post)return reply({error:"لحظه پیدا نشد."},404);
  const key=await digest(device);post.likedBy=Array.isArray(post.likedBy)?post.likedBy:[];
  if(post.likedBy.includes(key))post.likedBy=post.likedBy.filter(x=>x!==key);else post.likedBy.push(key);
  post.likes=post.likedBy.length;await writePosts(env,posts);
  return reply({ok:true,likes:post.likes,liked:post.likedBy.includes(key)});
 }
 const reportMatch=url.pathname.match(/^\/api\/moments\/([^/]+)\/report$/);
 if(reportMatch&&request.method==="POST"){
  const posts=await readPosts(env),item=posts.find(p=>p.id===reportMatch[1]&&p.status==="approved");
  if(!item)return reply({error:"لحظه پیدا نشد."},404);
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  if(!await limited(env,"rate:report:"+ip,10))return reply({error:"تعداد گزارش‌ها بیش از حد مجاز است."},429);
  item.reports=Number(item.reports||0)+1;await writePosts(env,posts);return reply({ok:true,message:"گزارش شما ثبت شد."});
 }
 if(url.pathname.startsWith("/api/admin/moments")){
  if(!await isSuperAdmin(request,env))return reply({error:"دسترسی فقط برای سوپر ادمین مجاز است."},403);
  if(url.pathname==="/api/admin/moments"&&request.method==="GET"){
   const posts=await readPosts(env);return reply({posts:posts.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).map(adminPost)});
  }
  const commentAdmin=url.pathname.match(/^\/api\/admin\/moments\/([^/]+)\/comments\/([^/]+)$/);
  if(commentAdmin){
   const posts=await readPosts(env),post=posts.find(p=>p.id===commentAdmin[1]);if(!post)return reply({error:"لحظه پیدا نشد."},404);
   post.comments=Array.isArray(post.comments)?post.comments:[];const comment=post.comments.find(c=>c.id===commentAdmin[2]);if(!comment)return reply({error:"دیدگاه پیدا نشد."},404);
   if(request.method==="DELETE"){post.comments=post.comments.filter(c=>c.id!==comment.id);await writePosts(env,posts);return reply({ok:true});}
   if(request.method==="PATCH"){let body;try{body=await request.json();}catch{return reply({error:"درخواست نامعتبر است."},400);}if(!["approved","rejected"].includes(body.status))return reply({error:"وضعیت نامعتبر است."},400);comment.status=body.status;comment.reviewedAt=new Date().toISOString();await writePosts(env,posts);return reply({ok:true,posts:posts.map(adminPost)});}
  }
  const match=url.pathname.match(/^\/api\/admin\/moments\/([^/]+)$/);if(!match)return reply({error:"مسیر یافت نشد."},404);
  const posts=await readPosts(env),item=posts.find(p=>p.id===match[1]);if(!item)return reply({error:"لحظه پیدا نشد."},404);
  if(request.method==="PATCH"){let body;try{body=await request.json();}catch{return reply({error:"درخواست نامعتبر است."},400);}if(body.status!=="approved"&&body.status!=="rejected")return reply({error:"وضعیت نامعتبر است."},400);item.status=body.status;item.reviewedAt=new Date().toISOString();await writePosts(env,posts);return reply({ok:true,posts:posts.map(adminPost)});}
  if(request.method==="DELETE"){await writePosts(env,posts.filter(p=>p.id!==item.id));return reply({ok:true});}
 }
 return reply({error:"مسیر یافت نشد."},404);
}};
