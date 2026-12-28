import type { KVNamespace, PagesFunction } from '@cloudflare/workers-types';
import { loadStore, saveStore } from '@/src/kv';
import {
  hashSecret,
  verifySecret,
  signToken,
  verifyToken,
  safeEqualString,
  randomBytesHex,
  toEnDigitsLocal,
} from '@/src/crypto';
import {
  normalizeGroup,
  normalizeNationalId,
  normalizeJalali,
  isValidNationalId,
} from '@/src/utils/jalali';
import type {
  StoreData,
  StoredManager,
  StoredPilgrim,
  StoredInsuranceCard,
  StoredTicket,
  StoredAnnouncement,
  StoredPlan,
  AdminPermission,
} from '@/src/types/app';

const ALL_PERMISSIONS = [
  'plans_view', 'plans_approve', 'tafwij', 'pilgrims_import',
  'insurance_upload', 'support_desk',
] as const;
const DEFAULT_GUIDE_PERMISSIONS = [
  'plans_view', 'tafwij', 'pilgrims_import', 'insurance_upload', 'support_desk',
];

interface SessionPayload {
  role: 'sadra_admin' | 'caravan_manager';
  username: string;
  name: string;
  groupNumber?: string;
  permissions: string[];
  caravanTitle?: string;
  mustChangePassword?: boolean;
  exp: number;
}

let storeCache: StoreData | null = null;
let cacheTime = 0;

async function getStore(kv: KVNamespace): Promise<StoreData> {
  const now = Date.now();
  if (storeCache && now - cacheTime < 30000) return storeCache;
  const loaded = await loadStore(kv);
  storeCache = loaded;
  cacheTime = now;
  return loaded;
}

async function setStore(kv: KVNamespace, store: StoreData): Promise<void> {
  storeCache = store;
  cacheTime = Date.now();
  await saveStore(kv, store);
}

function normalizeUsername(input: unknown): string {
  return toEnDigitsLocal(input).trim().toLowerCase().replace(/\s+/g, '');
}

function hasPermission(user: SessionPayload | null, perm: string): boolean {
  if (!user) return false;
  if (user.role === 'sadra_admin') return true;
  return Array.isArray(user.permissions) && user.permissions.includes(perm);
}

function isAllGroups(user: SessionPayload | null): boolean {
  return user?.role === 'sadra_admin';
}

function buildPilgrimGroupSummary(store: StoreData, filterGroup?: string) {
  const map = new Map<string, { groupNumber: string; count: number; departureDate?: string; tripType?: string; updatedAt?: string }>();
    for (const p of Object.values(store.pilgrims) as StoredPilgrim[]) {
    if (filterGroup && p.groupNumber !== filterGroup) continue;
    const prev = map.get(p.groupNumber);
    if (!prev) {
      map.set(p.groupNumber, {
        groupNumber: p.groupNumber, count: 1, departureDate: p.departureDate,
        tripType: p.tripType, updatedAt: p.updatedAt,
      });
    } else { prev.count += 1; }
  }
  return Array.from(map.values()).sort((a, b) => a.groupNumber.localeCompare(b.groupNumber));
}

function buildInsuranceGroupSummary(store: StoreData, filterGroup?: string) {
  const map = new Map<string, { groupNumber: string; count: number; updatedAt?: string }>();
    for (const c of Object.values(store.insuranceCards) as StoredInsuranceCard[]) {
    if (filterGroup && c.groupNumber !== filterGroup) continue;
    const prev = map.get(c.groupNumber);
    if (!prev) {
      map.set(c.groupNumber, { groupNumber: c.groupNumber, count: 1, updatedAt: c.updatedAt });
    } else {
      prev.count += 1;
      if (c.updatedAt > (prev.updatedAt || '')) prev.updatedAt = c.updatedAt;
    }
  }
  return Array.from(map.values()).sort((a, b) => a.groupNumber.localeCompare(b.groupNumber));
}

async function parseBody(req: Request): Promise<Record<string, unknown> | null> {
  try { return (await req.json()) as Record<string, unknown>; } catch { return null; }
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    },
  });
}

async function getEnv(kv: KVNamespace, env: any) {
  // Read independent settings concurrently; serial KV reads made every admin login wait
  // for three network round-trips before password verification even began.
  const [storedUsername, storedPasscode, storedSecret] = await Promise.all([
    env.SADRA_ADMIN_USERNAME ? Promise.resolve(null) : kv.get('ADMIN_USERNAME'),
    env.SADRA_ADMIN_PASSCODE ? Promise.resolve(null) : kv.get('ADMIN_PASSCODE'),
    env.SADRA_SESSION_SECRET ? Promise.resolve(null) : kv.get('SESSION_SECRET'),
  ]);
  const adminUsername = (env.SADRA_ADMIN_USERNAME || storedUsername || 'admin').toString().toLowerCase();
  const adminPasscode = env.SADRA_ADMIN_PASSCODE || storedPasscode;
  let sessionSecret = env.SADRA_SESSION_SECRET || storedSecret;
  if (!sessionSecret) {
    sessionSecret = randomBytesHex(32);
    await kv.put('SESSION_SECRET', sessionSecret);
  }
  return { adminUsername, adminPasscode, sessionSecret };
}

export interface Env {
  SADRA_KV: KVNamespace;
  SADRA_ADMIN_USERNAME?: string;
  SADRA_ADMIN_PASSCODE?: string;
  SADRA_SESSION_SECRET?: string;
}

export const onRequest: PagesFunction<Env> = (async (context) => {
  const { request, env } = context;
  const kv = env.SADRA_KV;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/api\//, '/');
  const method = request.method;

  // CORS preflight
  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    }) as unknown as Response;
  }

  const envInfo = await getEnv(kv, env);
  const SESSION_SECRET = envInfo.sessionSecret;

  // ---------- Auth helper ----------
  function getToken(req: any): string | null {
    const header = req.headers.get('authorization') || '';
    return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  }

  const token = getToken(request);
  let session: SessionPayload | null = null;
  if (token) {
    const verified = await verifyToken(SESSION_SECRET, token);
    session = verified ? (verified as SessionPayload) : null;
  }

  // Middleware: check auth for admin routes
  if (path.startsWith('/admin/') && (!session || !['sadra_admin', 'caravan_manager'].includes(session.role))) {
    return json({ error: 'نشست مدیریت معتبر نیست.' }, 401);
  }
  if (path.startsWith('/admin/') && session?.role === 'caravan_manager' &&
      (!normalizeGroup(session.groupNumber) || normalizeGroup(session.groupNumber) === '*')) {
    return json({ error: 'حساب مدیر راهنما به گروه معتبری اختصاص داده نشده است.' }, 403);
  }
  if (path.startsWith('/admin/') && path !== '/admin/super-password' && session?.mustChangePassword) {
    return json({ error: 'برای ادامه کار، ابتدا باید رمز عبور اولیه سوپر ادمین را تغییر دهید.', mustChangePassword: true }, 403);
  }

  // Read-only session validation for trusted internal services.
  if (path === '/admin/session-check' && method === 'GET') {
    if (session!.role !== 'sadra_admin') return json({ ok: false, error: 'فقط سوپر ادمین مجاز است.' }, 403);
    return json({ ok: true, role: session!.role });
  }

  // ============================================================
  // Public routes
  // ============================================================

  // GET /api/auth/status
  if (path === '/auth/status' && method === 'GET') {
    const store = await getStore(kv);
    const adminConfigured = Boolean(envInfo.adminPasscode || store.adminAuth);
    return json({
      adminConfigured,
      envManaged: Boolean(envInfo.adminPasscode),
      adminUsername: envInfo.adminPasscode ? envInfo.adminUsername : store.adminAuth?.username || 'admin',
    });
  }

  // POST /api/auth/setup
  if (path === '/auth/setup' && method === 'POST') {
    const store = await getStore(kv);
    if (envInfo.adminPasscode || store.adminAuth) {
      return json({ error: 'حساب سوپر ادمین قبلاً تنظیم شده است.' }, 409);
    }
    const body = await parseBody(request);
    const username = normalizeUsername(body?.username || 'admin') || 'admin';
    const passcode = toEnDigitsLocal(body?.passcode || '').trim();
    if (passcode.length < 4) {
      return json({ error: 'رمز عبور باید حداقل ۴ کاراکتر باشد.' }, 400);
    }
    const { salt, hash } = await hashSecret(passcode);
    const mustChangePassword = Boolean(body?.mustChangePassword);
    const newStore: StoreData = { ...store, adminAuth: { username, salt, hash, mustChangePassword } };
    await setStore(kv, newStore);
    const newSession: SessionPayload = {
      role: 'sadra_admin', username, name: 'سوپر ادمین صدرا گشت گیتی',
      groupNumber: '*', permissions: [...ALL_PERMISSIONS], mustChangePassword, exp: Date.now() + 1000 * 60 * 60 * 12,
    };
    const token = await signToken(SESSION_SECRET, newSession);
    return json({ token, session: newSession });
  }

  // POST /api/auth/admin-login
  if (path === '/auth/admin-login' && method === 'POST') {
    const body = await parseBody(request);
    const username = normalizeUsername(body?.username || '');
    const passcode = toEnDigitsLocal(body?.passcode || '').trim();
    if (!username || !passcode) {
      return json({ error: 'نام کاربری و رمز عبور سوپر ادمین را وارد کنید.' }, 400);
    }
    let ok = false;
    let activeUsername = envInfo.adminUsername;
    let mustChangePassword = false;
    if (envInfo.adminPasscode) {
      ok = await safeEqualString(username, envInfo.adminUsername) && await safeEqualString(passcode, toEnDigitsLocal(envInfo.adminPasscode).trim());
    } else {
      const store = await getStore(kv);
      activeUsername = store.adminAuth?.username || envInfo.adminUsername;
      if (store.adminAuth) {
        ok = await safeEqualString(username, store.adminAuth.username) && await verifySecret(passcode, store.adminAuth.salt, store.adminAuth.hash);
        mustChangePassword = Boolean(store.adminAuth.mustChangePassword);
      }
    }
    if (!ok) return json({ error: 'نام کاربری یا رمز عبور سوپر ادمین نادرست است.' }, 401);
    const newSession: SessionPayload = { role: 'sadra_admin', username: activeUsername, name: 'سوپر ادمین صدرا گشت گیتی', groupNumber: '*', permissions: [...ALL_PERMISSIONS], mustChangePassword, exp: Date.now() + 1000 * 60 * 60 * 12 };
    const token = await signToken(SESSION_SECRET, newSession);
    return json({ token, session: newSession });
  }

  // POST /api/auth/manager-login
  if (path === '/auth/manager-login' && method === 'POST') {
    const body = await parseBody(request);
    const rawId = body?.identifier ?? body?.username ?? body?.nationalCode ?? '';
    const normUser = normalizeUsername(rawId);
    const normNid = normalizeNationalId(rawId);
    const passcode = toEnDigitsLocal(body?.passcode || '').trim();
    if (!normUser || !passcode) return json({ error: 'نام کاربری (یا کد ملی) و رمز عبور را وارد کنید.' }, 400);
    const store = await getStore(kv);
    const mgr = store.managers.find(
      (m) => m.username === normUser || (normNid && m.nationalCode && m.nationalCode === normNid)
    );
    if (!mgr) return json({ error: 'حساب مدیر راهنما با این مشخصات یافت نشد.' }, 401);
    if (!mgr.active) return json({ error: 'دسترسی این مدیر راهنما توسط سوپر ادمین تعلیق شده است.' }, 403);
    const assignedGroup = normalizeGroup(mgr.groupNumber);
    if (!assignedGroup || assignedGroup === '*') return json({ error: 'برای این مدیر راهنما فقط باید یک گروه مشخص تعریف شود.' }, 403);
    if (!await verifySecret(passcode, mgr.salt, mgr.passwordHash)) return json({ error: 'رمز عبور نادرست است.' }, 401);
    const newSession: SessionPayload = {
      role: 'caravan_manager', username: mgr.username, name: mgr.fullName,
      groupNumber: assignedGroup, permissions: mgr.permissions?.length ? mgr.permissions : [...DEFAULT_GUIDE_PERMISSIONS], caravanTitle: mgr.caravanTitle,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    };
    const token = await signToken(SESSION_SECRET, newSession);
    return json({ token, session: newSession });
  }

  // ---------- Public wallet settings ----------
  // The minimum withdrawal is public configuration; only the authenticated super admin may change it.
  const WALLET_WITHDRAWAL_MIN_KEY = 'WALLET_WITHDRAWAL_MINIMUM_TOMAN';
  const DEFAULT_WITHDRAWAL_MINIMUM_TOMAN = 20000;
  async function readWithdrawalMinimum(): Promise<number> {
    const raw = Number(await kv.get(WALLET_WITHDRAWAL_MIN_KEY));
    return Number.isSafeInteger(raw) && raw >= DEFAULT_WITHDRAWAL_MINIMUM_TOMAN && raw <= 1000000000
      ? raw
      : DEFAULT_WITHDRAWAL_MINIMUM_TOMAN;
  }

  if (path === '/public/wallet/withdrawal-settings' && method === 'GET') {
    return json({ minimumToman: await readWithdrawalMinimum() });
  }

  // ---------- Public announcements ----------
  if (path === '/public/announcements' && method === 'GET') {
    const store = await getStore(kv);
    return json({ announcements: (store.announcements || []).filter((a) => a.active).sort((a,b) => b.createdAt.localeCompare(a.createdAt)) });
  }

  // ---------- Public plans ----------
  if (path === '/public/plans' && method === 'GET') {
    const groupNumber = normalizeGroup(url.searchParams.get('groupNumber'));
    const store = await getStore(kv);
    const approved = store.plans.filter((p) => {
      if (p.status !== 'approved') return false;
      if (!p.groupNumber) return true;
      return Boolean(groupNumber) && normalizeGroup(p.groupNumber) === groupNumber;
    });
    return json({ plans: approved });
  }

  // ---------- Pilgrim lookup ----------
  if (path === '/pilgrim/lookup' && method === 'POST') {
    const body = await parseBody(request);
    const nationalCode = normalizeNationalId(body?.nationalCode);
    const groupNumber = normalizeGroup(body?.groupNumber);
    const depDate = body?.departureDate ? normalizeJalali(body.departureDate) : '';
    const store = await getStore(kv);
    if (!isValidNationalId(nationalCode)) return json({ error: 'کد ملی واردشده ۱۰ رقمی و معتبر نیست.' }, 400);
    if (!groupNumber) return json({ error: 'شماره گروه خود را وارد کنید.' }, 400);
    if (!depDate) return json({ error: 'تاریخ اعزام برای احراز پرونده الزامی است.' }, 400);
    const key = `${groupNumber}__${nationalCode}`;
    const pilgrim = store.pilgrims[key] || null;
    if (!pilgrim || !pilgrim.departureDate || normalizeJalali(pilgrim.departureDate) !== depDate) {
      return json({ error: 'اطلاعات واردشده با پرونده زائر مطابقت ندارد.' }, 404);
    }
    const insuranceCard = store.insuranceCards[key] || null;
    const approvedPlans = store.plans.filter((p) => p.status === 'approved' && (!p.groupNumber || normalizeGroup(p.groupNumber) === groupNumber));
    return json({ pilgrim, insuranceCard, approvedPlans });
  }

  // ---------- Tickets ----------
  if (path === '/tickets' && method === 'POST') {
    const body = await parseBody(request);
    const senderName = String(body?.senderName || '').trim();
    const message = String(body?.message || '').trim();
    if (!senderName || !message) return json({ error: 'نام و متن پیام الزامی است.' }, 400);
    const store = await getStore(kv);
    const now = new Date().toISOString();
    const ticket: StoredTicket = {
      id: `tkt-${Date.now()}-${randomBytesHex(3)}`,
      groupNumber: normalizeGroup(body?.groupNumber) || undefined,
      senderName,
      nationalCode: normalizeNationalId(body?.nationalCode) || undefined,
      phone: String(body?.phone || '').trim() || undefined,
      category: String(body?.category || 'سایر'),
      message,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    };
    store.tickets.unshift(ticket);
    await setStore(kv, store);
    return json({ ticket });
  }

  if (path === '/tickets/mine' && method === 'POST') {
    const body = await parseBody(request);
    const ids = Array.isArray(body?.ids) ? body.ids.map((x: unknown) => String(x)).slice(0, 50) : [];
    const store = await getStore(kv);
    const mine = store.tickets.filter((t) => ids.includes(t.id));
    return json({ tickets: mine });
  }

  // ---------- Admin wallet withdrawal settings ----------
  if (path === '/admin/wallet/withdrawal-settings' && (method === 'GET' || method === 'PUT')) {
    if (session!.role !== 'sadra_admin') {
      return json({ error: 'فقط ادمین اصلی مجاز به تغییر حداقل برداشت است.' }, 403);
    }
    if (method === 'GET') {
      return json({ minimumToman: await readWithdrawalMinimum() });
    }
    const body = await parseBody(request);
    const raw = toEnDigitsLocal(String(body?.minimumToman ?? '')).replace(/[٬,\s]/g, '');
    const nextMinimum = Number(raw);
    if (!Number.isSafeInteger(nextMinimum) || nextMinimum < DEFAULT_WITHDRAWAL_MINIMUM_TOMAN || nextMinimum > 1000000000) {
      return json({ error: 'حداقل برداشت باید عددی بین ۲۰٬۰۰۰ تا ۱٬۰۰۰٬۰۰۰٬۰۰۰ تومان باشد.' }, 400);
    }
    await kv.put(WALLET_WITHDRAWAL_MIN_KEY, String(nextMinimum));
    return json({ ok: true, minimumToman: nextMinimum });
  }

  // ---------- Admin dashboard ----------
  if (path === '/admin/dashboard' && method === 'GET') {
    const user = session!;
    const allGroups = isAllGroups(user);
    const mgrGroup = allGroups ? '' : normalizeGroup(user.groupNumber);
    const store = await getStore(kv);
    const canPlans = hasPermission(user, 'plans_view') || hasPermission(user, 'plans_approve');
    const canTafwij = hasPermission(user, 'tafwij');
    const canPilgrims = hasPermission(user, 'pilgrims_import');
    const canInsurance = hasPermission(user, 'insurance_upload');
    const canSupport = hasPermission(user, 'support_desk');
    return json({
      plans: canPlans ? (allGroups ? store.plans : store.plans.filter((p) => normalizeGroup(p.groupNumber) === mgrGroup)) : [],
      tickets: canSupport ? (allGroups ? store.tickets : store.tickets.filter((t) => normalizeGroup(t.groupNumber) === mgrGroup)) : [],
      announcements: user.role === 'sadra_admin' ? (store.announcements || []) : [],
      pilgrims: canPilgrims ? (allGroups
        ? Object.values(store.pilgrims)
        : Object.values(store.pilgrims).filter((p) => normalizeGroup(p.groupNumber) === mgrGroup)) : [],
      managers: user.role === 'sadra_admin' ? store.managers.map(({ passwordHash: _ph, salt: _s, ...safe }) => safe) : [],
      tafwij: canTafwij ? (allGroups ? store.tafwij : {
        hotels: store.tafwij.hotels.filter((h) => normalizeGroup(h.groupNumber) === mgrGroup),
        rooms: store.tafwij.rooms.filter((r) => normalizeGroup(r.groupNumber) === mgrGroup),
        plans: store.tafwij.plans.filter((p) => normalizeGroup(p.groupNumber) === mgrGroup),
        guests: store.tafwij.guests.filter((g) => normalizeGroup(g.groupNumber) === mgrGroup),
      }) : { hotels: [], rooms: [], plans: [], guests: [] },
      pilgrimGroups: canPilgrims ? buildPilgrimGroupSummary(store, allGroups ? undefined : mgrGroup) : [],
      insuranceGroups: canInsurance ? buildInsuranceGroupSummary(store, allGroups ? undefined : mgrGroup) : [],
      envManagedAdmin: Boolean(envInfo.adminPasscode),
    });
  }

  // ---------- Admin super password ----------
  if (path === '/admin/super-password' && method === 'POST') {
    if (session!.role !== 'sadra_admin') return json({ error: 'فقط سوپر ادمین مجاز به تغییر رمز پنل مدیریت است.' }, 403);
    if (envInfo.adminPasscode) return json({ error: 'رمز سوپر ادمین از طریق تنظیمات محیطی سرور (ADMIN_PASSCODE) کنترل می‌شود.' }, 409);
    const body = await parseBody(request);
    const store = await getStore(kv);
    const currentPasscode = toEnDigitsLocal(body?.currentPasscode || '').trim();
    const newPasscode = toEnDigitsLocal(body?.newPasscode || '').trim();
    const nextUsername = normalizeUsername(body?.username || store.adminAuth?.username || 'admin') || 'admin';
    if (!store.adminAuth || !await verifySecret(currentPasscode, store.adminAuth.salt, store.adminAuth.hash)) {
      return json({ error: 'رمز عبور فعلی سوپر ادمین نادرست است.' }, 401);
    }
    if (newPasscode.length < 6) return json({ error: 'رمز جدید باید حداقل ۶ کاراکتر باشد.' }, 400);
    if (newPasscode === currentPasscode) return json({ error: 'رمز جدید باید با رمز فعلی متفاوت باشد.' }, 400);
    const { salt, hash } = await hashSecret(newPasscode);
    const newStore: StoreData = { ...store, adminAuth: { username: nextUsername, salt, hash, mustChangePassword: false } };
    await setStore(kv, newStore);
    const newSession: SessionPayload = { role: 'sadra_admin', username: nextUsername, name: 'سوپر ادمین صدرا گشت گیتی', groupNumber: '*', permissions: [...ALL_PERMISSIONS], mustChangePassword: false, exp: Date.now() + 1000 * 60 * 60 * 12 };
    const token = await signToken(SESSION_SECRET, newSession);
    return json({ ok: true, token, session: newSession });
  }

  // ---------- Super admin announcements (persisted in shared KV for all pilgrims) ----------
  if (path === '/admin/announcements' && method === 'POST') {
    if (session!.role !== 'sadra_admin') return json({ error: 'فقط سوپر ادمین مجاز به مدیریت اطلاعیه‌هاست.' }, 403);
    const body = await parseBody(request);
    const title = String(body?.title || '').trim().slice(0, 120);
    const message = String(body?.message || '').trim().slice(0, 1200);
    const images = Array.isArray(body?.images) ? body.images.filter((image: unknown): image is string =>
      typeof image === 'string' && /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(image) && image.length <= 620000
    ).slice(0, 6) : [];
    if (!title || !message) return json({ error: 'عنوان و متن اطلاعیه الزامی است.' }, 400);
    if (images.length > 6 || images.reduce((total, image) => total + image.length, 0) > 3700000) {
      return json({ error: 'حجم مجموع عکس‌ها بیش از حد مجاز است.' }, 413);
    }
    const store = await getStore(kv);
    const announcement: StoredAnnouncement = { id: 'ann-' + Date.now() + '-' + randomBytesHex(3), title, message, ...(images.length ? { images } : {}), active: body?.active !== false, createdAt: new Date().toISOString() };
    const nextStore = { ...store, announcements: [announcement, ...(store.announcements || [])].slice(0, 50) };
    if (new TextEncoder().encode(JSON.stringify(nextStore)).length > 20 * 1024 * 1024) {
      return json({ error: 'فضای ذخیره‌سازی اطلاعیه‌ها کافی نیست؛ تعداد یا حجم عکس‌ها را کاهش دهید.' }, 413);
    }
    await setStore(kv, nextStore);
    return json({ announcement });
  }
  if (path.match(/^\/admin\/announcements\/.+$/) && method === 'PATCH') {
    if (session!.role !== 'sadra_admin') return json({ error: 'فقط سوپر ادمین مجاز به مدیریت اطلاعیه‌هاست.' }, 403);
    const id = path.split('/').pop()!; const body = await parseBody(request); const store = await getStore(kv);
    const found = (store.announcements || []).some((a) => a.id === id);
    if (!found) return json({ error: 'اطلاعیه یافت نشد.' }, 404);
    const announcements = (store.announcements || []).map((a) => a.id === id ? { ...a, ...(typeof body?.active === 'boolean' ? { active: body.active } : {}), ...(typeof body?.title === 'string' ? { title: body.title.trim().slice(0,120) } : {}), ...(typeof body?.message === 'string' ? { message: body.message.trim().slice(0,1200) } : {}) } : a);
    await setStore(kv, { ...store, announcements }); return json({ ok: true, announcements });
  }
  if (path.match(/^\/admin\/announcements\/.+$/) && method === 'DELETE') {
    if (session!.role !== 'sadra_admin') return json({ error: 'فقط سوپر ادمین مجاز به مدیریت اطلاعیه‌هاست.' }, 403);
    const id = path.split('/').pop()!; const store = await getStore(kv);
    await setStore(kv, { ...store, announcements: (store.announcements || []).filter((a) => a.id !== id) }); return json({ ok: true });
  }

  // ---------- Admin plans ----------
  if (path === '/admin/plans' && method === 'POST') {
    const user = session!;
    if (!hasPermission(user, 'plans_view') && !hasPermission(user, 'plans_approve')) return json({ error: 'شما سطح دسترسی ثبت برنامه اعزام را ندارید.' }, 403);
    const body = await parseBody(request);
    const store = await getStore(kv);
    const allGroups = isAllGroups(user);
    const g = allGroups ? normalizeGroup(body?.groupNumber) || undefined : normalizeGroup(user.groupNumber);
    const plan: StoredPlan = {
      id: `plan-${Date.now()}`, groupNumber: g,
      title: String(body?.title || '').trim(), city: String(body?.city || 'کربلا و نجف'),
      date: String(body?.date || ''), caravan: String(body?.caravan || (g ? `کاروان گروه ${g}` : 'کاروان صدرا')),
      guide: String(body?.guide || user.name || 'مدیر کاروان'), notes: String(body?.notes || ''),
      status: 'pending', createdAt: new Date().toISOString(),
    };
    if (!plan.title) return json({ error: 'عنوان برنامه الزامی است.' }, 400);
    const newStore: StoreData = { ...store, plans: [plan, ...store.plans] };
    await setStore(kv, newStore);
    return json({ plan });
  }

  if (path.match(/^\/admin\/plans\/.+$/) && method === 'PATCH') {
    const user = session!;
    if (!hasPermission(user, 'plans_approve')) return json({ error: 'شما سطح دسترسی تأیید یا رد نهایی برنامه اعزام را ندارید.' }, 403);
    const id = path.split('/').pop()!;
    const body = await parseBody(request);
    const store = await getStore(kv);
    const target = store.plans.find((p) => p.id === id);
    if (!target) return json({ error: 'برنامه یافت نشد.' }, 404);
    if (!isAllGroups(user) && normalizeGroup(target.groupNumber) !== normalizeGroup(user.groupNumber)) return json({ error: 'فقط برنامه‌های گروه خودتان را می‌توانید مدیریت کنید.' }, 403);
    const status = body?.status as 'pending' | 'approved' | 'rejected';
    if (!['pending', 'approved', 'rejected'].includes(status)) return json({ error: 'وضعیت نامعتبر است.' }, 400);
    const newStore: StoreData = { ...store, plans: store.plans.map((p) => p.id === id ? { ...p, status } : p) };
    await setStore(kv, newStore);
    return json({ ok: true });
  }

  if (path.match(/^\/admin\/plans\/.+$/) && method === 'DELETE') {
    const user = session!;
    if (!hasPermission(user, 'plans_view') && !hasPermission(user, 'plans_approve')) return json({ error: 'شما سطح دسترسی حذف برنامه را ندارید.' }, 403);
    const id = path.split('/').pop()!;
    const store = await getStore(kv);
    const target = store.plans.find((p) => p.id === id);
    if (!target) return json({ error: 'برنامه یافت نشد.' }, 404);
    if (!isAllGroups(user) && normalizeGroup(target.groupNumber) !== normalizeGroup(user.groupNumber)) return json({ error: 'مجاز به حذف برنامه گروه دیگر نیستید.' }, 403);
    const newStore: StoreData = { ...store, plans: store.plans.filter((p) => p.id !== id) };
    await setStore(kv, newStore);
    return json({ ok: true });
  }

  // ---------- Admin pilgrims ----------
  if (path === '/admin/pilgrims/import' && method === 'POST') {
    const user = session!;
    if (!hasPermission(user, 'pilgrims_import')) return json({ error: 'شما سطح دسترسی ورود فهرست زائران را ندارید.' }, 403);
    const body = await parseBody(request);
    const store = await getStore(kv);
    const allGroups = isAllGroups(user);
    const requestedGroup = normalizeGroup(body?.groupNumber);
    const effectiveGroup = allGroups ? requestedGroup : normalizeGroup(user.groupNumber);
    if (!effectiveGroup) return json({ error: 'شماره گروه الزامی است.' }, 400);
    const mode = body?.mode === 'replace' ? 'replace' : 'merge';
    const inputRecords = Array.isArray(body?.records) ? body.records : [];
    if (!inputRecords.length) return json({ error: 'رکورد معتبری ارسال نشده است.' }, 400);
    if (mode === 'replace') {
      for (const k of Object.keys(store.pilgrims)) {
        if (store.pilgrims[k].groupNumber === effectiveGroup) delete store.pilgrims[k];
      }
    }
    let importedCount = 0;
    const now = new Date().toISOString();
    for (const rawRec of inputRecords) {
      const code = normalizeNationalId(rawRec?.nationalCode);
      const fullName = String(rawRec?.fullName || '').trim();
      if (!code || !fullName) continue;
      const recGroup = allGroups ? normalizeGroup(rawRec?.groupNumber) || effectiveGroup : effectiveGroup;
      const key = `${recGroup}__${code}`;
      store.pilgrims[key] = {
        id: key, groupNumber: recGroup, nationalCode: code, fullName,
        fatherName: String(rawRec?.fatherName || '').trim() || undefined,
        mobile: String(rawRec?.mobile || '').trim() || undefined,
        caravanCode: recGroup, caravanTitle: String(rawRec?.caravanTitle || '').trim() || `کاروان گروه ${recGroup}`,
        guideName: String(rawRec?.guideName || '').trim() || undefined,
        guidePhone: String(rawRec?.guidePhone || '').trim() || undefined,
        departureDate: String(rawRec?.departureDate || '').trim(),
        tripType: String(rawRec?.tripType || '').trim() || 'هوایی',
        firstCity: String(rawRec?.firstCity || '').trim() || undefined,
        routeSummary: String(rawRec?.routeSummary || '').trim() || undefined,
        hotelNajaf: String(rawRec?.hotelNajaf || '').trim() || undefined,
        hotelKarbala: String(rawRec?.hotelKarbala || '').trim() || undefined,
        hotelKazemain: String(rawRec?.hotelKazemain || '').trim() || undefined,
        roomNumber: String(rawRec?.roomNumber || '').trim() || undefined,
        flightInfo: String(rawRec?.flightInfo || '').trim() || undefined,
        updatedAt: now,
      };
      importedCount++;
    }
    await setStore(kv, store);
    const filterG = allGroups ? undefined : effectiveGroup;
    return json({ ok: true, importedCount, pilgrimGroups: buildPilgrimGroupSummary(store, filterG) });
  }

  if (path.match(/^\/admin\/pilgrims\/group\/.+$/) && method === 'DELETE') {
    const user = session!;
    if (!hasPermission(user, 'pilgrims_import')) return json({ error: 'شما سطح دسترسی حذف اطلاعات زائران را ندارید.' }, 403);
    const targetGroup = normalizeGroup(path.split('/').pop()!);
    const store = await getStore(kv);
    const allGroups = isAllGroups(user);
    if (!allGroups && targetGroup !== normalizeGroup(user.groupNumber)) return json({ error: 'شما فقط مجاز به مدیریت گروه خود هستید.' }, 403);
    for (const k of Object.keys(store.pilgrims)) {
      if (store.pilgrims[k].groupNumber === targetGroup) delete store.pilgrims[k];
    }
    await setStore(kv, store);
    const filterG = allGroups ? undefined : normalizeGroup(user.groupNumber);
    return json({ ok: true, pilgrimGroups: buildPilgrimGroupSummary(store, filterG) });
  }

  // ---------- Admin insurance ----------
  if (path === '/admin/insurance/upload' && method === 'POST') {
    const user = session!;
    if (!hasPermission(user, 'insurance_upload')) return json({ error: 'شما سطح دسترسی بارگذاری کارت بیمه را ندارید.' }, 403);
    const body = await parseBody(request);
    const store = await getStore(kv);
    const allGroups = isAllGroups(user);
    const reqGroup = normalizeGroup(body?.groupNumber);
    const effectiveGroup = allGroups ? reqGroup : normalizeGroup(user.groupNumber);
    if (!effectiveGroup) return json({ error: 'شماره گروه الزامی است.' }, 400);
    const cards = Array.isArray(body?.cards) ? body.cards : [];
    if (!cards.length) return json({ error: 'اطلاعات کارت بیمه ارسال نشده است.' }, 400);
    let savedCount = 0;
    const now = new Date().toISOString();
    for (const c of cards) {
      const code = normalizeNationalId(c?.nationalCode);
      if (!isValidNationalId(code)) continue;
      const g = allGroups ? normalizeGroup(c?.groupNumber) || effectiveGroup : effectiveGroup;
      const key = `${g}__${code}`;
      const existingPilgrim = store.pilgrims[key];
      store.insuranceCards[key] = {
        groupNumber: g, nationalCode: code,
        fullName: String(c?.fullName || '').trim() || existingPilgrim?.fullName || `زائر ${code}`,
        policyNumber: String(c?.policyNumber || '').trim() || `SADRA-${g}-${code.slice(-4)}`,
        insurer: String(c?.insurer || '').trim() || 'بیمه حوادث و درمان زائرین عتبات',
        validFrom: String(c?.validFrom || '').trim(),
        validTo: String(c?.validTo || '').trim(),
        coverage: String(c?.coverage || '').trim() || 'درمان و حوادث زائرین عتبات',
        caravanCode: g,
        imageDataUrl: typeof c?.imageDataUrl === 'string' ? c.imageDataUrl : undefined,
        updatedAt: now,
      };
      savedCount++;
    }
    if (!savedCount) return json({ error: 'هیچ کد ملی ۱۰ رقمی معتبری در کارت‌ها یافت نشد.' }, 400);
    await setStore(kv, store);
    const filterG = allGroups ? undefined : effectiveGroup;
    return json({ ok: true, savedCount, insuranceGroups: buildInsuranceGroupSummary(store, filterG) });
  }

  if (path.match(/^\/admin\/insurance\/group\/.+$/) && method === 'DELETE') {
    const user = session!;
    if (!hasPermission(user, 'insurance_upload')) return json({ error: 'شما سطح دسترسی حذف کارت‌های بیمه را ندارید.' }, 403);
    const targetGroup = normalizeGroup(path.split('/').pop()!);
    const store = await getStore(kv);
    const allGroups = isAllGroups(user);
    if (!allGroups && targetGroup !== normalizeGroup(user.groupNumber)) return json({ error: 'فقط گروه خودتان قابل ویرایش است.' }, 403);
    for (const k of Object.keys(store.insuranceCards)) {
      if (store.insuranceCards[k].groupNumber === targetGroup) delete store.insuranceCards[k];
    }
    await setStore(kv, store);
    const filterG = allGroups ? undefined : normalizeGroup(user.groupNumber);
    return json({ ok: true, insuranceGroups: buildInsuranceGroupSummary(store, filterG) });
  }

  // ---------- Admin managers ----------
  if (path === '/admin/managers' && method === 'POST') {
    if (session!.role !== 'sadra_admin') return json({ error: 'فقط سوپر ادمین مجاز به تعریف مدیر راهنما و سطح دسترسی است.' }, 403);
    const body = await parseBody(request);
    const store = await getStore(kv);
    if (body?.allowAllGroups === true || body?.groupNumber === '*') {
      return json({ error: 'هر مدیر راهنما فقط می‌تواند به یک گروه مشخص دسترسی داشته باشد.' }, 400);
    }
    const groupNumber = normalizeGroup(body?.groupNumber);
    const username = normalizeUsername(body?.username || body?.nationalCode);
    const rawNid = body?.nationalCode ? normalizeNationalId(body.nationalCode) : '';
    const nationalCode = rawNid && isValidNationalId(rawNid) ? rawNid : undefined;
    const fullName = String(body?.fullName || '').trim();
    const passcode = toEnDigitsLocal(body?.passcode || '').trim();
    const permissions = normalizePermissionsList(body?.permissions) as AdminPermission[];
    if (!groupNumber || !fullName || !username || username.length < 3 || passcode.length < 4) {
      return json({ error: 'شماره گروه مشخص، نام، نام کاربری معتبر و رمز حداقل ۴ کاراکتری الزامی است.' }, 400);
    }
    if (username === (store.adminAuth?.username || envInfo.adminUsername)) {
      return json({ error: 'این نام کاربری متعلق به سوپر ادمین است.' }, 409);
    }
    if (store.managers.some((m) => m.username === username || (nationalCode && m.nationalCode === nationalCode))) {
      return json({ error: 'این نام کاربری یا کد ملی قبلاً ثبت شده است.' }, 409);
    }
    const { salt, hash } = await hashSecret(passcode);
    const mgr: StoredManager = {
      id: `mgr-${Date.now()}`, groupNumber, username, nationalCode, fullName,
      mobile: String(body?.mobile || '').trim(),
      caravanTitle: String(body?.caravanTitle || '').trim() || `کاروان گروه ${groupNumber}`,
      passwordHash: hash, salt, permissions, active: true, createdAt: new Date().toISOString(),
    };
    const newStore: StoreData = { ...store, managers: [mgr, ...store.managers] };
    await setStore(kv, newStore);
    const { passwordHash: _ph, salt: _s, ...safe } = mgr;
    return json({ manager: safe });
  }

  if (path.match(/^\/admin\/managers\/.+$/) && method === 'PATCH') {
    if (session!.role !== 'sadra_admin') return json({ error: 'فقط سوپر ادمین مجاز به تغییر رمز و سطح دسترسی مدیران است.' }, 403);
    const id = path.split('/').pop()!;
    const body = await parseBody(request);
    const store = await getStore(kv);
    const exists = store.managers.some((m) => m.id === id);
    if (!exists) return json({ error: 'مدیر یافت نشد.' }, 404);
    if (body?.allowAllGroups === true || body?.groupNumber === '*') {
      return json({ error: 'هر مدیر راهنما فقط می‌تواند به یک گروه مشخص دسترسی داشته باشد.' }, 400);
    }
    const requestedGroup = typeof body?.groupNumber === 'string' ? normalizeGroup(body.groupNumber) : undefined;
    if (typeof body?.groupNumber === 'string' && !requestedGroup) {
      return json({ error: 'شماره گروه معتبر الزامی است.' }, 400);
    }
    const newManagers = await Promise.all(store.managers.map(async (m) => {
      if (m.id !== id) return m;
      const updated = { ...m };
      if (typeof body?.active === 'boolean') updated.active = body.active;
      if (typeof body?.fullName === 'string' && body.fullName.trim()) updated.fullName = body.fullName.trim();
      if (typeof body?.caravanTitle === 'string' && body.caravanTitle.trim()) updated.caravanTitle = body.caravanTitle.trim();
      if (typeof body?.mobile === 'string') updated.mobile = body.mobile.trim();
      if (requestedGroup) updated.groupNumber = requestedGroup;
      if (Array.isArray(body?.permissions)) updated.permissions = normalizePermissionsList(body.permissions) as AdminPermission[];
      if (typeof body?.newPass === 'string' && toEnDigitsLocal(body.newPass).trim().length >= 4) {
        const { salt, hash } = await hashSecret(toEnDigitsLocal(body.newPass).trim());
        updated.salt = salt;
        updated.passwordHash = hash;
      }
      return updated;
    }));
    const newStore: StoreData = { ...store, managers: newManagers };
    await setStore(kv, newStore);
    return json({ managers: newManagers.map(({ passwordHash: _ph, salt: _s, ...safe }) => safe) });
  }

  if (path.match(/^\/admin\/managers\/.+$/) && method === 'DELETE') {
    if (session!.role !== 'sadra_admin') return json({ error: 'دسترسی غیرمجاز.' }, 403);
    const id = path.split('/').pop()!;
    const store = await getStore(kv);
    const newStore: StoreData = { ...store, managers: store.managers.filter((m) => m.id !== id) };
    await setStore(kv, newStore);
    return json({ ok: true });
  }

  // ---------- Admin tafwij ----------
  if (path === '/admin/tafwij' && method === 'PUT') {
    const user = session!;
    if (!hasPermission(user, 'tafwij')) return json({ error: 'شما سطح دسترسی مدیریت تفویج را ندارید.' }, 403);
    const body = await parseBody(request);
    const store = await getStore(kv);
    const incoming = body?.tafwij as any;
    if (!incoming || !Array.isArray(incoming.hotels)) return json({ error: 'ساختار تفویج نامعتبر است.' }, 400);
    if (!isAllGroups(user)) {
      const g = normalizeGroup(user.groupNumber);
      const keepOther = <T extends { groupNumber?: string }>(arr: T[]) => arr.filter((item) => normalizeGroup(item.groupNumber) !== g);
      const tagMine = <T extends { groupNumber?: string }>(arr: T[]) => arr.map((item) => ({ ...item, groupNumber: g }));
      const newTafwij = {
        hotels: [...keepOther(store.tafwij.hotels), ...tagMine(incoming.hotels)],
        rooms: [...keepOther(store.tafwij.rooms), ...tagMine(incoming.rooms)],
        plans: [...keepOther(store.tafwij.plans), ...tagMine(incoming.plans || [])],
        guests: [...keepOther(store.tafwij.guests), ...tagMine(incoming.guests)],
      };
      const newStore: StoreData = { ...store, tafwij: newTafwij };
      await setStore(kv, newStore);
    } else {
      const newStore: StoreData = { ...store, tafwij: incoming };
      await setStore(kv, newStore);
    }
    return json({ ok: true });
  }

  // ---------- Admin tickets ----------
  if (path.match(/^\/admin\/tickets\/.+$/) && method === 'PATCH') {
    const user = session!;
    if (!hasPermission(user, 'support_desk')) return json({ error: 'شما سطح دسترسی پاسخگویی به تیکت‌ها را ندارید.' }, 403);
    const id = path.split('/').pop()!;
    const body = await parseBody(request);
    const store = await getStore(kv);
    const tkt = store.tickets.find((t) => t.id === id);
    if (!tkt) return json({ error: 'پیام یافت نشد.' }, 404);
    if (!isAllGroups(user) && normalizeGroup(tkt.groupNumber) !== normalizeGroup(user.groupNumber)) return json({ error: 'فقط پیام‌های گروه خودتان را می‌توانید پاسخ دهید.' }, 403);
    const status = body?.status as 'open' | 'answered' | 'closed';
    const reply = typeof body?.reply === 'string' ? body.reply.trim() : tkt.reply;
    const newTickets = store.tickets.map((t) =>
      t.id === id ? { ...t, reply: reply || t.reply, status: ['open', 'answered', 'closed'].includes(status) ? status : t.status, updatedAt: new Date().toISOString() } : t
    );
    const newStore: StoreData = { ...store, tickets: newTickets };
    await setStore(kv, newStore);
    return json({ ok: true });
  }

  if (path.match(/^\/admin\/tickets\/.+$/) && method === 'DELETE') {
    const user = session!;
    if (!hasPermission(user, 'support_desk')) return json({ error: 'شما سطح دسترسی حذف تیکت‌ها را ندارید.' }, 403);
    const id = path.split('/').pop()!;
    const store = await getStore(kv);
    const tkt = store.tickets.find((t) => t.id === id);
    if (!tkt) return json({ error: 'پیام یافت نشد.' }, 404);
    if (!isAllGroups(user) && normalizeGroup(tkt.groupNumber) !== normalizeGroup(user.groupNumber)) return json({ error: 'مجاز به حذف پیام گروه دیگر نیستید.' }, 403);
    const newStore: StoreData = { ...store, tickets: store.tickets.filter((t) => t.id !== id) };
    await setStore(kv, newStore);
    return json({ ok: true });
  }

  return json({ error: 'مسیر API یافت نشد.' }, 404);
}) as unknown as PagesFunction<Env>;

function normalizePermissionsList(raw: unknown): string[] {
  const valid = new Set<string>(ALL_PERMISSIONS);
  if (!Array.isArray(raw)) return [...DEFAULT_GUIDE_PERMISSIONS];
  return Array.from(new Set(raw.map((x) => String(x)).filter((x) => valid.has(x))));
}
