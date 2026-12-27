const ORIGIN = 'https://masoudmashhadian.github.io';
const AUTH_BASE = 'https://sadra-gasht-api.masoudcloud-ai.workers.dev';
const KEY = 'announcements_v1';
const SLIDES_KEY = 'homepage_slides_v1';
const STORIES_KEY = 'stories_v1';
const STAGE_PREFIX = 'story_stage_v1:';
const STAGE_ID = /^[A-Za-z0-9-]{8,48}$/;
const WEBP = /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/;
const MAX_STORIES = 8;
const MAX_STORY_IMAGES = 6;
const MAX_IMAGE_CHARS = 410000;
const MAX_STORY_CHARS = 2500000;
const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Vary': 'Origin' };
const json = (data, status=200) => new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const clean = (v, max) => typeof v === 'string' ? v.normalize('NFKC').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0,max) : '';
async function read(env) { try { return await env.ANNOUNCEMENTS_KV.get(KEY, 'json') || []; } catch { return []; } }
async function write(env, items) { await env.ANNOUNCEMENTS_KV.put(KEY, JSON.stringify(items)); }
async function authorize(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (!/^Bearer\s+\S+/i.test(auth)) return { ok:false, status:401, error:'نشست مدیریت ارسال نشده است. دوباره وارد پنل شوید.' };
  try {
    // Validate the exact live admin session through a dedicated read-only API route.
    // Workers on the same account cannot fetch each other over workers.dev (error 1042); use the service binding.
    const probe = await (env.AUTH_API ? env.AUTH_API.fetch.bind(env.AUTH_API) : fetch)(AUTH_BASE + '/api/admin/session-check', {
      method:'GET',
      headers:{ Authorization:auth, 'Accept':'application/json' },
      redirect:'manual',
      signal: AbortSignal.timeout(8000)
    });
    const responseText = await probe.text();
    let result = null; try { result = JSON.parse(responseText); } catch {}
    if (probe.status === 200 && result?.ok === true && result?.role === 'sadra_admin') return { ok:true };
    if (probe.status === 401) return { ok:false, status:401, error:'نشست پنل معتبر نیست یا منقضی شده است. دوباره وارد شوید.' };
    if (probe.status === 403) return { ok:false, status:403, error:'فقط سوپر ادمین مجاز به مدیریت استوری‌ها و اطلاعیه‌هاست.' };
    return { ok:false, status:503, error:'پاسخ اعتبارسنجی نشست نامعتبر بود (HTTP '+probe.status+'). پاسخ: '+responseText.slice(0,180) };
  } catch { return { ok:false, status:503, error:'ارتباط با سرور احراز هویت پنل برقرار نشد.' }; }
}
function normalizeStory(story) {
  if (!story || typeof story.id !== 'string') return null;
  const images = Array.isArray(story.images) ? story.images : typeof story.image === 'string' ? [story.image] : [];
  const valid = images.filter(x => typeof x === 'string' && x.startsWith('data:image/webp;base64,'));
  if (!valid.length) return null;
  return { id:story.id, title:clean(story.title,60) || 'استوری صدرا گشت', image:valid[0], images:valid.slice(0,MAX_STORY_IMAGES), createdAt:story.createdAt };
}
// Admin screens only need a thumbnail and count. Never echo every full-size image
// (or the just-uploaded story twice) in an admin API response.
function adminStory(story) {
  const images = Array.isArray(story.images) ? story.images : typeof story.image === 'string' ? [story.image] : [];
  return { id:story.id, title:clean(story.title,60) || 'استوری زائر', image:images[0] || '', imageCount:images.length, createdAt:story.createdAt, ...(story.status === 'pending' ? { pilgrimName:clean(story.pilgrimName,80), groupNumber:clean(story.groupNumber,24) } : {}) };
}
async function getStories(env) {
  const raw = await env.ANNOUNCEMENTS_KV.get(STORIES_KEY, 'json') || [];
  const cutoff = Date.now() - 24*60*60*1000;
  return (Array.isArray(raw) ? raw : []).map(normalizeStory).filter(x => x && Date.parse(x.createdAt) >= cutoff).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

const PENDING_STORIES_KEY = 'pending_pilgrim_stories_v1';
const PILGRIM_STAGE_PREFIX = 'pilgrim_story_stage_v1:';
const toEnglishDigits = value => String(value ?? '').replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
async function verifyPilgrim(body, env) {
  const nationalCode = toEnglishDigits(clean(body?.nationalCode, 20)).replace(/\D/g, '').slice(0,10);
  const groupNumber = clean(body?.groupNumber, 24);
  const departureDate = clean(body?.departureDate, 20);
  if (!/^\d{10}$/.test(nationalCode) || !groupNumber || !departureDate) return { ok:false, status:400, error:'کد ملی، شماره کاروان و تاریخ اعزام را کامل وارد کنید.' };
  try {
    if (!env.AUTH_API) return { ok:false, status:503, error:'سرویس احراز پرونده زائر در دسترس نیست.' };
    const response = await env.AUTH_API.fetch(AUTH_BASE + '/api/pilgrim/lookup', {
      method:'POST', headers:{'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify({ nationalCode, groupNumber, departureDate }),
      signal:AbortSignal.timeout(10000)
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.pilgrim) return { ok:false, status:403, error:'پرونده زائر تأیید نشد؛ اطلاعات را بررسی کنید.' };
    return { ok:true, pilgrim:data.pilgrim, nationalCode, groupNumber };
  } catch { return { ok:false, status:503, error:'ارتباط با سامانه احراز پرونده برقرار نشد؛ دوباره تلاش کنید.' }; }
}
async function pilgrimRateKey(nationalCode) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nationalCode));
  return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('');
}

export default { async fetch(request, env) {
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') return new Response(null, { status:204, headers:cors });
  if (url.pathname === '/health') return json({ ok:true, service:'sadra-announcements', storage:'cloudflare-kv', auth:'same-admin-api-session', stories:'multi-image' });
  if (url.pathname === '/api/public/stories' && request.method === 'GET') return json({ stories:(await getStories(env)).slice(0,MAX_STORIES) });
  // Pilgrim story uploads are accepted only after the server verifies the pilgrim record.
  if (url.pathname === '/api/pilgrim/stories/stage' && request.method === 'POST') {
    let body; try { body = await request.json(); } catch { return json({ error:'درخواست نامعتبر است.' },400); }
    const verified = await verifyPilgrim(body, env);
    if (!verified.ok) return json({ error:verified.error },verified.status);
    const uploadId = typeof body?.uploadId === 'string' ? body.uploadId : '', index = Number(body?.index), image = body?.image;
    if (!STAGE_ID.test(uploadId) || !Number.isInteger(index) || index < 0 || index >= MAX_STORY_IMAGES) return json({ error:'شناسه ارسال یا شماره عکس نامعتبر است.' },400);
    if (typeof image !== 'string' || !WEBP.test(image) || image.length > MAX_IMAGE_CHARS) return json({ error:'عکس نامعتبر است یا حجم آن بیش از حد مجاز است.' },413);
    const owner = await pilgrimRateKey(verified.nationalCode);
    await env.ANNOUNCEMENTS_KV.put(PILGRIM_STAGE_PREFIX + owner + ':' + uploadId + ':' + index, image, { expirationTtl:3600 });
    return json({ ok:true, index });
  }
  if (url.pathname === '/api/pilgrim/stories' && request.method === 'POST') {
    let body; try { body = await request.json(); } catch { return json({ error:'درخواست نامعتبر است.' },400); }
    const verified = await verifyPilgrim(body, env);
    if (!verified.ok) return json({ error:verified.error },verified.status);
    const owner = await pilgrimRateKey(verified.nationalCode);
    const limitKey = 'pilgrim_story_daily:' + owner;
    const used = Number(await env.ANNOUNCEMENTS_KV.get(limitKey) || 0);
    if (used >= 2) return json({ error:'هر زائر در هر ۲۴ ساعت حداکثر دو استوری می‌تواند برای بررسی ارسال کند.' },429);
    const uploadId = typeof body?.uploadId === 'string' ? body.uploadId : '';
    const count = Number(body?.count);
    if (!STAGE_ID.test(uploadId) || !Number.isInteger(count) || count < 1 || count > MAX_STORY_IMAGES) return json({ error:'اطلاعات ارسال استوری نامعتبر است.' },400);
    const images = [];
    const stagedKeys = [];
    for (let i=0;i<count;i++) {
      const key = PILGRIM_STAGE_PREFIX + owner + ':' + uploadId + ':' + i;
      const image = await env.ANNOUNCEMENTS_KV.get(key);
      if (!image) return json({ error:'بخشی از عکس‌ها به سرور نرسیده است؛ دوباره ارسال کنید.',code:'stage_missing' },409);
      images.push(image); stagedKeys.push(key);
    }
    const all = await env.ANNOUNCEMENTS_KV.get(PENDING_STORIES_KEY,'json') || [];
    const pending = Array.isArray(all) ? all : [];
    if (pending.length >= 12) return json({ error:'صف بررسی استوری‌ها موقتاً پر است؛ لطفاً بعداً دوباره تلاش کنید.' },429);
    const story = { id:'pilgrim-story-'+Date.now()+'-'+crypto.randomUUID().slice(0,8), title:clean(body?.title,60) || 'استوری زائر', images, image:images[0], imageCount:images.length, createdAt:new Date().toISOString(), status:'pending', pilgrimName:clean(verified.pilgrim.fullName || verified.pilgrim.name,80) || 'زائر تأییدشده', groupNumber:verified.groupNumber };
    pending.unshift(story);
    const encodedPending = JSON.stringify(pending);
    if (new TextEncoder().encode(encodedPending).length > 23*1024*1024) return json({ error:'فضای صف بررسی کافی نیست؛ لطفاً بعداً دوباره تلاش کنید.' },413);
    await env.ANNOUNCEMENTS_KV.put(PENDING_STORIES_KEY,encodedPending);
    await env.ANNOUNCEMENTS_KV.put(limitKey,String(used+1),{expirationTtl:86400});
    await Promise.all(stagedKeys.map(k=>env.ANNOUNCEMENTS_KV.delete(k).catch(()=>undefined)));
    return json({ok:true,message:'استوری برای بررسی سوپرادمین ارسال شد.'},201);
  }
  if (url.pathname === '/api/public/slides' && request.method === 'GET') { const slides = await env.ANNOUNCEMENTS_KV.get(SLIDES_KEY, 'json') || []; return json({ slides: Array.isArray(slides) ? slides : [] }); }
  if (url.pathname === '/api/public/announcements' && request.method === 'GET') { const items = await read(env); return json({ announcements: items.filter(x => x.active).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))) }); }
  if (!url.pathname.startsWith('/api/admin/announcements') && !url.pathname.startsWith('/api/admin/stories') && url.pathname !== '/api/admin/slides') return json({ error:'مسیر API یافت نشد.' },404);
  const access = await authorize(request, env);
  if (!access.ok) return json({ error:access.error },access.status);
  if (url.pathname === '/api/admin/stories' && request.method === 'GET') {
    const pending = await env.ANNOUNCEMENTS_KV.get(PENDING_STORIES_KEY,'json') || [];
    return json({ stories:(await getStories(env)).slice(0,MAX_STORIES).map(adminStory), pendingStories:(Array.isArray(pending)?pending:[]).map(adminStory) });
  }
  const pendingMatch = url.pathname.match(/^\/api\/admin\/stories\/pending\/([^/]+)$/);
  if (pendingMatch && request.method === 'DELETE') {
    const id = decodeURIComponent(pendingMatch[1]);
    const pending = await env.ANNOUNCEMENTS_KV.get(PENDING_STORIES_KEY,'json') || [];
    const next = (Array.isArray(pending)?pending:[]).filter(x=>x && x.id!==id);
    if (next.length === (Array.isArray(pending)?pending.length:0)) return json({error:'استوری در انتظار بررسی یافت نشد.'},404);
    await env.ANNOUNCEMENTS_KV.put(PENDING_STORIES_KEY,JSON.stringify(next));
    return json({ok:true,pendingStories:next.map(adminStory)});
  }
  const approveMatch = url.pathname.match(/^\/api\/admin\/stories\/pending\/([^/]+)\/approve$/);
  if (approveMatch && request.method === 'POST') {
    const id = decodeURIComponent(approveMatch[1]);
    const pending = await env.ANNOUNCEMENTS_KV.get(PENDING_STORIES_KEY,'json') || [];
    const item = (Array.isArray(pending)?pending:[]).find(x=>x && x.id===id);
    if (!item) return json({error:'استوری در انتظار بررسی یافت نشد.'},404);
    const active = await getStories(env);
    const published = { id:'story-'+Date.now()+'-'+crypto.randomUUID().slice(0,8), title:clean(item.title,60) || 'استوری زائر', image:item.images[0], images:item.images, createdAt:new Date().toISOString() };
    await env.ANNOUNCEMENTS_KV.put(STORIES_KEY,JSON.stringify([published,...active].slice(0,MAX_STORIES)));
    await env.ANNOUNCEMENTS_KV.put(PENDING_STORIES_KEY,JSON.stringify(pending.filter(x=>x.id!==id)));
    return json({ok:true,story:adminStory(published),pendingStories:pending.filter(x=>x.id!==id).map(adminStory)},201);
  }
  // Step 1 of a resilient upload: one small image per request (weak mobile links stall on a single multi-MB body).
  if (url.pathname === '/api/admin/stories/stage' && request.method === 'POST') {
    let body; try { body = await request.json(); } catch { return json({ error:'درخواست نامعتبر است.' },400); }
    const uploadId = typeof body?.uploadId === 'string' ? body.uploadId : '', index = Number(body?.index), image = body?.image;
    if (!STAGE_ID.test(uploadId) || !Number.isInteger(index) || index < 0 || index >= MAX_STORY_IMAGES) return json({ error:'شناسه ارسال یا شماره عکس نامعتبر است.' },400);
    if (typeof image !== 'string' || !WEBP.test(image) || image.length > MAX_IMAGE_CHARS) return json({ error:'عکس نامعتبر است یا حجم آن بیش از حد مجاز است. عکس را کوچک‌تر کنید.' },413);
    await env.ANNOUNCEMENTS_KV.put(STAGE_PREFIX + uploadId + ':' + index, image, { expirationTtl:3600 });
    return json({ ok:true, index });
  }
  if (url.pathname === '/api/admin/stories' && request.method === 'POST') {
    let body; try { body = await request.json(); } catch { return json({ error:'درخواست نامعتبر است.' },400); }
    const title = clean(body?.title,60) || 'استوری صدرا گشت';
    let images = Array.isArray(body?.images) ? body.images : typeof body?.image === 'string' ? [body.image] : [];
    // Step 2: images were uploaded one by one with /stories/stage; assemble them here.
    const stagedKeys = [];
    if (typeof body?.uploadId === 'string') {
      const count = Number(body?.count);
      if (!STAGE_ID.test(body.uploadId) || !Number.isInteger(count) || count < 1 || count > MAX_STORY_IMAGES) return json({ error:'اطلاعات ارسال استوری نامعتبر است.' },400);
      images = [];
      for (let i = 0; i < count; i++) {
        const key = STAGE_PREFIX + body.uploadId + ':' + i;
        const image = await env.ANNOUNCEMENTS_KV.get(key);
        if (!image) return json({ error:'بخشی از عکس‌ها به سرور نرسیده یا مهلت ارسال تمام شده است؛ دوباره انتشار را بزنید.', code:'stage_missing' },409);
        images.push(image); stagedKeys.push(key);
      }
    }
    if (!title) return json({ error:'عنوان استوری الزامی است.' },400);
    if (!images.length || images.length > MAX_STORY_IMAGES || images.some(x => typeof x !== 'string' || !/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(x) || x.length > MAX_IMAGE_CHARS) || images.reduce((n,x)=>n+x.length,0) > MAX_STORY_CHARS) return json({ error:'عکس‌ها نامعتبرند یا حجم مجموع آن‌ها بیش از حد مجاز است. حداکثر ۶ عکس انتخاب کنید.' },413);
    const active = await getStories(env);
    const story = { id:'story-'+Date.now()+'-'+crypto.randomUUID().slice(0,8), title, image:images[0], images, createdAt:new Date().toISOString() };
    const stories = [story,...active].slice(0,MAX_STORIES);
    const encoded = JSON.stringify(stories);
    if (new TextEncoder().encode(encoded).length > 23*1024*1024) return json({ error:'فضای ذخیره‌سازی استوری‌ها کافی نیست؛ تعداد یا حجم عکس‌ها را کاهش دهید.' },413);
    await env.ANNOUNCEMENTS_KV.put(STORIES_KEY, encoded);
    await Promise.all(stagedKeys.map(k => env.ANNOUNCEMENTS_KV.delete(k).catch(() => undefined)));
    return json({ ok:true, story:adminStory(story) },201);
  }
  if (url.pathname.startsWith('/api/admin/stories/') && request.method === 'DELETE') {
    const id = decodeURIComponent(url.pathname.slice('/api/admin/stories/'.length));
    if (!id || id.includes('/')) return json({ error:'شناسه استوری معتبر نیست.' },400);
    const all = await env.ANNOUNCEMENTS_KV.get(STORIES_KEY, 'json') || [];
    const stories = (Array.isArray(all) ? all : []).filter(x => x && x.id !== id);
    if (stories.length === (Array.isArray(all) ? all.length : 0)) return json({ error:'استوری یافت نشد.' },404);
    await env.ANNOUNCEMENTS_KV.put(STORIES_KEY, JSON.stringify(stories));
    return json({ ok:true, stories:(await getStories(env)).slice(0,MAX_STORIES).map(adminStory) });
  }
  if (url.pathname === '/api/admin/slides' && request.method === 'GET') { const slides = await env.ANNOUNCEMENTS_KV.get(SLIDES_KEY, 'json') || []; return json({ slides: Array.isArray(slides) ? slides : [] }); }
  if (url.pathname === '/api/admin/slides' && request.method === 'PUT') {
    let body; try { body = await request.json(); } catch { return json({ error:'درخواست نامعتبر است.' },400); }
    if (!Array.isArray(body?.slides) || body.slides.length > 6) return json({ error:'حداکثر ۶ تصویر قابل ثبت است.' },400);
    const slides = [];
    for (const item of body.slides) {
      if (typeof item?.src !== 'string' || !item.src.startsWith('data:image/webp;base64,') || item.src.length > 620000) return json({ error:'فرمت یا حجم یکی از تصاویر معتبر نیست.' },413);
      const slideUrl = clean(item.url,500);
      if (slideUrl && !(slideUrl.startsWith('/') && !slideUrl.startsWith('//') || slideUrl.startsWith('https://') || slideUrl.startsWith('http://'))) return json({ error:'لینک باید با https:// یا http:// شروع شود یا مسیر داخلی معتبر باشد.' },400);
      const slideTitle = clean(item.title,100);
      slides.push({ src:item.src, alt:clean(item.alt,160) || 'تصویر اسلاید صدرا گشت گیتی', ...(slideTitle ? { title:slideTitle } : {}), ...(slideUrl ? { url:slideUrl } : {}) });
    }
    const encoded = JSON.stringify(slides);
    if (new TextEncoder().encode(encoded).length > 3700000) return json({ error:'حجم مجموع تصاویر بیش از حد مجاز است.' },413);
    await env.ANNOUNCEMENTS_KV.put(SLIDES_KEY, encoded);
    return json({ ok:true, slides });
  }
  if (url.pathname === '/api/admin/announcements' && request.method === 'GET') return json({ announcements:(await read(env)).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))) });
  if (url.pathname === '/api/admin/announcements' && request.method === 'POST') {
    let body; try { body = await request.json(); } catch { return json({ error:'درخواست نامعتبر است.' },400); }
    const title = clean(body?.title,120), message = clean(body?.message,1200);
    const images = Array.isArray(body?.images) ? body.images.filter(x => typeof x === 'string' && /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(x) && x.length <= 620000).slice(0,6) : [];
    if (!title || !message) return json({ error:'عنوان و متن اطلاعیه الزامی است.' },400);
    if ((Array.isArray(body?.images) && body.images.length !== images.length) || images.reduce((n,x)=>n+x.length,0)>3700000) return json({ error:'یکی از عکس‌ها نامعتبر یا حجم مجموع عکس‌ها بیش از حد مجاز است.' },413);
    const items = await read(env);
    const item = { id:'ann-'+Date.now()+'-'+crypto.randomUUID().slice(0,8), title, message, ...(images.length?{images}:{}), active:body?.active!==false, createdAt:new Date().toISOString() };
    const next = [item,...items].slice(0,50);
    if (new TextEncoder().encode(JSON.stringify(next)).length > 20*1024*1024) return json({ error:'فضای ذخیره‌سازی اطلاعیه‌ها کافی نیست؛ تعداد یا حجم عکس‌ها را کاهش دهید.' },413);
    await write(env,next);
    return json({ announcement:item },201);
  }
  const match = url.pathname.match(/^\/api\/admin\/announcements\/([^/]+)$/);
  if (!match) return json({ error:'مسیر API یافت نشد.' },404);
  const id = decodeURIComponent(match[1]);
  const items = await read(env), found = items.find(x=>x.id===id);
  if (!found) return json({ error:'اطلاعیه یافت نشد.' },404);
  if (request.method === 'PATCH') {
    let body; try { body = await request.json(); } catch { return json({ error:'درخواست نامعتبر است.' },400); }
    const next = items.map(x=>x.id===id?{...x,...(typeof body?.active==='boolean'?{active:body.active}:{}),...(typeof body?.title==='string'?{title:clean(body.title,120)}:{}),...(typeof body?.message==='string'?{message:clean(body.message,1200)}:{})}:x);
    await write(env,next); return json({ ok:true, announcements:next });
  }
  if (request.method === 'DELETE') { await write(env,items.filter(x=>x.id!==id)); return json({ok:true}); }
  return json({error:'روش درخواست پشتیبانی نمی‌شود.'},405);
} };
