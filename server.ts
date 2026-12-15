import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(
  process.cwd(),
  process.env.SADRA_DATA_DIR?.trim() || '.sadra-data'
);
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const ENV_ADMIN_USERNAME = (process.env.ADMIN_USERNAME?.trim() || 'admin').toLowerCase();
const ENV_ADMIN_PASSCODE = process.env.ADMIN_PASSCODE?.trim() || '';

const ALL_PERMISSIONS = [
  'plans_view',
  'plans_approve',
  'tafwij',
  'pilgrims_import',
  'insurance_upload',
  'support_desk',
] as const;

const DEFAULT_GUIDE_PERMISSIONS = [
  'plans_view',
  'tafwij',
  'pilgrims_import',
  'insurance_upload',
  'support_desk',
];

interface StoredAdminAuth {
  username: string;
  salt: string;
  hash: string;
}

interface StoredManager {
  id: string;
  groupNumber: string; // specific group or '*' for all groups
  username: string;
  nationalCode?: string;
  fullName: string;
  mobile: string;
  caravanTitle: string;
  passwordHash: string;
  salt: string;
  permissions: string[];
  active: boolean;
  createdAt: string;
}

interface StoredPilgrim {
  id: string;
  groupNumber: string;
  nationalCode: string;
  fullName: string;
  fatherName?: string;
  mobile?: string;
  caravanCode?: string;
  caravanTitle?: string;
  guideName?: string;
  guidePhone?: string;
  departureDate: string;
  tripType?: string;
  firstCity?: string;
  routeSummary?: string;
  hotelNajaf?: string;
  hotelKarbala?: string;
  hotelKazemain?: string;
  roomNumber?: string;
  flightInfo?: string;
  passportNo?: string;
  notes?: string;
  updatedAt?: string;
}

interface StoredInsuranceCard {
  groupNumber: string;
  nationalCode: string;
  fullName: string;
  policyNumber: string;
  insurer: string;
  validFrom: string;
  validTo: string;
  coverage: string;
  caravanCode?: string;
  imageDataUrl?: string;
  updatedAt: string;
}

interface StoredPlan {
  id: string;
  groupNumber?: string;
  title: string;
  city: string;
  date: string;
  caravan: string;
  guide: string;
  notes: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

interface StoredTicket {
  id: string;
  groupNumber?: string;
  senderName: string;
  nationalCode?: string;
  phone?: string;
  category: string;
  message: string;
  reply?: string;
  status: 'open' | 'answered' | 'closed';
  createdAt: string;
  updatedAt: string;
}

interface StoredTafwij {
  hotels: Array<{ id: string; groupNumber?: string; name: string; city: string; manager: string; phone: string; address: string; notes: string }>;
  rooms: Array<{ id: string; groupNumber?: string; hotelId: string; number: string; floor: string; beds: number; type: string; col: number; row: number }>;
  plans: Array<{ id: string; groupNumber?: string; title: string; date: string; city: string; notes: string }>;
  guests: Array<{ id: string; groupNumber?: string; name: string; nationalCode: string; gender: string; relation: string; ageGroup: string; category: string; planId: string; notes: string; roomId: string; bed: number; groupId?: string }>;
}

interface StoreData {
  sessionSecret?: string;
  adminAuth: StoredAdminAuth | null;
  managers: StoredManager[];
  pilgrims: Record<string, StoredPilgrim>; // key: `${groupNumber}__${nationalCode}`
  insuranceCards: Record<string, StoredInsuranceCard>; // key: `${groupNumber}__${nationalCode}`
  plans: StoredPlan[];
  tickets: StoredTicket[];
  tafwij: StoredTafwij;
}

interface SessionPayload {
  role: 'sadra_admin' | 'caravan_manager';
  username: string;
  name: string;
  groupNumber?: string;
  permissions: string[];
  caravanTitle?: string;
  exp: number;
}

interface AuthedRequest extends Request {
  sessionUser?: SessionPayload;
}

function emptyStore(): StoreData {
  return {
    adminAuth: null,
    managers: [],
    pilgrims: {},
    insuranceCards: {},
    plans: [],
    tickets: [],
    tafwij: { hotels: [], rooms: [], plans: [], guests: [] },
  };
}

function normalizePermissionsList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_GUIDE_PERMISSIONS];
  const valid = new Set<string>(ALL_PERMISSIONS);
  return Array.from(new Set(raw.map((x) => String(x)).filter((x) => valid.has(x))));
}

function loadStore(): StoreData {
  try {
    if (!fs.existsSync(STORE_PATH)) return emptyStore();
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const rawAuth = parsed.adminAuth as Partial<StoredAdminAuth> | null | undefined;
    const rawManagers = Array.isArray(parsed.managers) ? parsed.managers : [];
    return {
      sessionSecret: typeof parsed.sessionSecret === 'string' ? parsed.sessionSecret : undefined,
      adminAuth:
        rawAuth && rawAuth.salt && rawAuth.hash
          ? {
              username: String(rawAuth.username || 'admin').trim().toLowerCase(),
              salt: rawAuth.salt,
              hash: rawAuth.hash,
            }
          : null,
      managers: rawManagers.map((m) => ({
        ...m,
        username: String(m.username || m.nationalCode || '').trim().toLowerCase(),
        permissions: Array.isArray(m.permissions)
          ? normalizePermissionsList(m.permissions)
          : [...DEFAULT_GUIDE_PERMISSIONS],
      })),
      pilgrims: parsed.pilgrims && typeof parsed.pilgrims === 'object' ? parsed.pilgrims : {},
      insuranceCards:
        parsed.insuranceCards && typeof parsed.insuranceCards === 'object'
          ? parsed.insuranceCards
          : {},
      plans: Array.isArray(parsed.plans) ? parsed.plans : [],
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
      tafwij: parsed.tafwij || { hotels: [], rooms: [], plans: [], guests: [] },
    };
  } catch {
    return emptyStore();
  }
}

let store: StoreData = loadStore();

function saveStore(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

const SESSION_SECRET = (() => {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv) return fromEnv;
  if (store.sessionSecret) return store.sessionSecret;
  const generated = crypto.randomBytes(32).toString('hex');
  store.sessionSecret = generated;
  try {
    saveStore();
  } catch {
    // ignore if directory not writable yet
  }
  return generated;
})();

function toEnDigits(input: unknown): string {
  const s = String(input ?? '');
  return s
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function normalizeGroup(input: unknown): string {
  return toEnDigits(input).trim().replace(/\s+/g, '');
}

function normalizeNationalId(input: unknown): string {
  const digits = toEnDigits(input).replace(/\D/g, '');
  if (!digits) return '';
  return digits.length < 10 ? digits.padStart(10, '0') : digits.slice(0, 10);
}

function isValidNationalId(code: string): boolean {
  if (!/^\d{10}$/.test(code) || /^(\d)\1{9}$/.test(code)) return false;
  const check = Number(code[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(code[i]) * (10 - i);
  const rem = sum % 11;
  return rem < 2 ? check === rem : check === 11 - rem;
}

function normalizeJalali(input: unknown): string {
  const raw = toEnDigits(input).trim();
  const m = raw.match(/(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})/);
  if (!m) return '';
  return `${m[1]}/${m[2].padStart(2, '0')}/${m[3].padStart(2, '0')}`;
}

function hashSecret(pass: string, salt?: string): { salt: string; hash: string } {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pass, s, 64).toString('hex');
  return { salt: s, hash: derived };
}

function verifySecret(pass: string, salt: string, expectedHex: string): boolean {
  const derived = crypto.scryptSync(pass, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function safeEqualString(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function signToken(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = { ...payload, exp: Date.now() + 1000 * 60 * 60 * 12 };
  const data = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const bufA = Buffer.from(sig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'نشست مدیریت معتبر نیست.' });
    return;
  }
  const session = verifyToken(token);
  if (!session) {
    res.status(401).json({ error: 'اعتبار ورود به پایان رسیده است. دوباره وارد شوید.' });
    return;
  }
  req.sessionUser = session;
  next();
}

function hasPermission(user: SessionPayload, perm: string): boolean {
  if (user.role === 'sadra_admin') return true;
  return Array.isArray(user.permissions) && user.permissions.includes(perm);
}

function isAllGroups(user: SessionPayload): boolean {
  return user.role === 'sadra_admin' || user.groupNumber === '*';
}

function normalizeUsername(input: unknown): string {
  return toEnDigits(input).trim().toLowerCase().replace(/\s+/g, '');
}

function buildPilgrimGroupSummary(filterGroup?: string) {
  const map = new Map<
    string,
    { groupNumber: string; count: number; departureDate?: string; tripType?: string; updatedAt?: string }
  >();
  for (const p of Object.values(store.pilgrims)) {
    if (filterGroup && p.groupNumber !== filterGroup) continue;
    const prev = map.get(p.groupNumber);
    if (!prev) {
      map.set(p.groupNumber, {
        groupNumber: p.groupNumber,
        count: 1,
        departureDate: p.departureDate,
        tripType: p.tripType,
        updatedAt: p.updatedAt,
      });
    } else {
      prev.count += 1;
    }
  }
  return Array.from(map.values()).sort((a, b) => a.groupNumber.localeCompare(b.groupNumber));
}

function buildInsuranceGroupSummary(filterGroup?: string) {
  const map = new Map<string, { groupNumber: string; count: number; updatedAt?: string }>();
  for (const c of Object.values(store.insuranceCards)) {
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  /* ---------- Public Routes ---------- */
  app.get('/api/auth/status', (_req, res) => {
    res.json({
      adminConfigured: Boolean(ENV_ADMIN_PASSCODE || store.adminAuth),
      envManaged: Boolean(ENV_ADMIN_PASSCODE),
      adminUsername: ENV_ADMIN_PASSCODE
        ? ENV_ADMIN_USERNAME
        : store.adminAuth?.username || 'admin',
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    if (ENV_ADMIN_PASSCODE || store.adminAuth) {
      res.status(409).json({ error: 'حساب سوپر ادمین قبلاً تنظیم شده است.' });
      return;
    }
    const username = normalizeUsername(req.body?.username || 'admin') || 'admin';
    const passcode = toEnDigits(req.body?.passcode || '').trim();
    if (passcode.length < 4) {
      res.status(400).json({ error: 'رمز عبور باید حداقل ۴ کاراکتر باشد.' });
      return;
    }
    const { salt, hash } = hashSecret(passcode);
    store.adminAuth = { username, salt, hash };
    saveStore();
    const session = {
      role: 'sadra_admin' as const,
      username,
      name: 'سوپر ادمین صدرا گشت گیتی',
      groupNumber: '*',
      permissions: [...ALL_PERMISSIONS],
    };
    res.json({ token: signToken(session), session });
  });

  app.post('/api/auth/admin-login', (req, res) => {
    const username = normalizeUsername(req.body?.username || '');
    const passcode = toEnDigits(req.body?.passcode || '').trim();
    if (!username || !passcode) {
      res.status(400).json({ error: 'نام کاربری و رمز عبور سوپر ادمین را وارد کنید.' });
      return;
    }
    let ok = false;
    let activeUsername = ENV_ADMIN_USERNAME;
    if (ENV_ADMIN_PASSCODE) {
      ok =
        safeEqualString(username, ENV_ADMIN_USERNAME) &&
        safeEqualString(passcode, toEnDigits(ENV_ADMIN_PASSCODE).trim());
    } else if (store.adminAuth) {
      activeUsername = store.adminAuth.username;
      ok =
        safeEqualString(username, store.adminAuth.username) &&
        verifySecret(passcode, store.adminAuth.salt, store.adminAuth.hash);
    }
    if (!ok) {
      res.status(401).json({ error: 'نام کاربری یا رمز عبور سوپر ادمین نادرست است.' });
      return;
    }
    const session = {
      role: 'sadra_admin' as const,
      username: activeUsername,
      name: 'سوپر ادمین صدرا گشت گیتی',
      groupNumber: '*',
      permissions: [...ALL_PERMISSIONS],
    };
    res.json({ token: signToken(session), session });
  });

  app.post('/api/auth/manager-login', (req, res) => {
    const rawId = req.body?.identifier ?? req.body?.username ?? req.body?.nationalCode ?? '';
    const normUser = normalizeUsername(rawId);
    const normNid = normalizeNationalId(rawId);
    const passcode = toEnDigits(req.body?.passcode || '').trim();

    if (!normUser || !passcode) {
      res.status(400).json({ error: 'نام کاربری (یا کد ملی) و رمز عبور را وارد کنید.' });
      return;
    }

    const mgr = store.managers.find(
      (m) =>
        m.username === normUser || (normNid && m.nationalCode && m.nationalCode === normNid)
    );
    if (!mgr) {
      res.status(401).json({ error: 'حساب مدیر راهنما با این مشخصات یافت نشد.' });
      return;
    }
    if (!mgr.active) {
      res.status(403).json({ error: 'دسترسی این مدیر راهنما توسط سوپر ادمین تعلیق شده است.' });
      return;
    }
    if (!verifySecret(passcode, mgr.salt, mgr.passwordHash)) {
      res.status(401).json({ error: 'رمز عبور نادرست است.' });
      return;
    }
    const session = {
      role: 'caravan_manager' as const,
      username: mgr.username,
      name: mgr.fullName,
      groupNumber: mgr.groupNumber,
      permissions: mgr.permissions?.length ? mgr.permissions : [...DEFAULT_GUIDE_PERMISSIONS],
      caravanTitle: mgr.caravanTitle,
    };
    res.json({ token: signToken(session), session });
  });

  // Public approved plans filtered strictly by optional pilgrim groupNumber
  app.get('/api/public/plans', (req, res) => {
    const groupNumber = normalizeGroup(req.query.groupNumber);
    const approved = store.plans.filter((p) => {
      if (p.status !== 'approved') return false;
      if (!p.groupNumber) return true;
      return Boolean(groupNumber) && normalizeGroup(p.groupNumber) === groupNumber;
    });
    res.json({ plans: approved });
  });

  // Strict isolated pilgrim lookup: ONLY matching nationalCode + groupNumber, returns ONLY that single pilgrim + card
  app.post('/api/pilgrim/lookup', (req, res) => {
    const nationalCode = normalizeNationalId(req.body?.nationalCode);
    const groupNumber = normalizeGroup(req.body?.groupNumber);
    const depDate = req.body?.departureDate ? normalizeJalali(req.body.departureDate) : '';

    if (!isValidNationalId(nationalCode)) {
      res.status(400).json({ error: 'کد ملی واردشده ۱۰ رقمی و معتبر نیست.' });
      return;
    }
    if (!groupNumber) {
      res.status(400).json({ error: 'شماره گروه را وارد کنید تا فقط اطلاعات کاروان خودتان نمایش داده شود.' });
      return;
    }

    const key = `${groupNumber}__${nationalCode}`;
    const pilgrim = store.pilgrims[key] || null;
    const insuranceCard = store.insuranceCards[key] || null;

    if (!pilgrim && !insuranceCard) {
      res.status(404).json({
        error: 'پرونده یا کارت بیمه‌ای با این کد ملی در این شماره گروه یافت نشد.',
      });
      return;
    }

    if (pilgrim && depDate && normalizeJalali(pilgrim.departureDate) !== depDate) {
      res.status(404).json({
        error: 'کد ملی و شماره گروه با تاریخ اعزام واردشده مطابقت ندارد.',
      });
      return;
    }

    const approvedPlans = store.plans.filter(
      (p) =>
        p.status === 'approved' &&
        (!p.groupNumber || normalizeGroup(p.groupNumber) === groupNumber)
    );

    res.json({ pilgrim, insuranceCard, approvedPlans });
  });

  // Support ticket submission by pilgrim & checking only their own submitted ticket IDs
  app.post('/api/tickets', (req, res) => {
    const senderName = String(req.body?.senderName || '').trim();
    const message = String(req.body?.message || '').trim();
    if (!senderName || !message) {
      res.status(400).json({ error: 'نام و متن پیام الزامی است.' });
      return;
    }
    const now = new Date().toISOString();
    const ticket: StoredTicket = {
      id: `tkt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      groupNumber: normalizeGroup(req.body?.groupNumber) || undefined,
      senderName,
      nationalCode: normalizeNationalId(req.body?.nationalCode) || undefined,
      phone: String(req.body?.phone || '').trim() || undefined,
      category: String(req.body?.category || 'سایر'),
      message,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    };
    store.tickets.unshift(ticket);
    saveStore();
    res.json({ ticket });
  });

  app.post('/api/tickets/mine', (req, res) => {
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.map((x: unknown) => String(x)).slice(0, 50)
      : [];
    const mine = store.tickets.filter((t) => ids.includes(t.id));
    res.json({ tickets: mine });
  });

  /* ---------- Authenticated Admin / Caravan Manager Routes ---------- */
  app.post('/api/admin/super-password', requireAuth, (req: AuthedRequest, res) => {
    if (req.sessionUser!.role !== 'sadra_admin') {
      res.status(403).json({ error: 'فقط سوپر ادمین مجاز به تغییر رمز پنل مدیریت است.' });
      return;
    }
    if (ENV_ADMIN_PASSCODE) {
      res.status(409).json({
        error: 'رمز سوپر ادمین از طریق تنظیمات محیطی سرور (ADMIN_PASSCODE) کنترل می‌شود.',
      });
      return;
    }
    const currentPasscode = toEnDigits(req.body?.currentPasscode || '').trim();
    const newPasscode = toEnDigits(req.body?.newPasscode || '').trim();
    const nextUsername =
      normalizeUsername(req.body?.username || store.adminAuth?.username || 'admin') || 'admin';

    if (!store.adminAuth || !verifySecret(currentPasscode, store.adminAuth.salt, store.adminAuth.hash)) {
      res.status(401).json({ error: 'رمز عبور فعلی سوپر ادمین نادرست است.' });
      return;
    }
    if (newPasscode.length < 4) {
      res.status(400).json({ error: 'رمز جدید باید حداقل ۴ کاراکتر باشد.' });
      return;
    }
    const { salt, hash } = hashSecret(newPasscode);
    store.adminAuth = { username: nextUsername, salt, hash };
    saveStore();
    const session = {
      role: 'sadra_admin' as const,
      username: nextUsername,
      name: 'سوپر ادمین صدرا گشت گیتی',
      groupNumber: '*',
      permissions: [...ALL_PERMISSIONS],
    };
    res.json({ ok: true, token: signToken(session), session });
  });

  app.get('/api/admin/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const allGroups = isAllGroups(user);
    const mgrGroup = allGroups ? '' : normalizeGroup(user.groupNumber);

    const canPlans = hasPermission(user, 'plans_view') || hasPermission(user, 'plans_approve');
    const canTafwij = hasPermission(user, 'tafwij');
    const canPilgrims = hasPermission(user, 'pilgrims_import');
    const canInsurance = hasPermission(user, 'insurance_upload');
    const canSupport = hasPermission(user, 'support_desk');

    res.json({
      plans: canPlans
        ? allGroups
          ? store.plans
          : store.plans.filter((p) => normalizeGroup(p.groupNumber) === mgrGroup)
        : [],
      tickets: canSupport
        ? allGroups
          ? store.tickets
          : store.tickets.filter((t) => normalizeGroup(t.groupNumber) === mgrGroup)
        : [],
      managers:
        user.role === 'sadra_admin'
          ? store.managers.map(({ passwordHash: _ph, salt: _s, ...safe }) => safe)
          : [],
      tafwij: canTafwij
        ? allGroups
          ? store.tafwij
          : {
              hotels: store.tafwij.hotels.filter((h) => normalizeGroup(h.groupNumber) === mgrGroup),
              rooms: store.tafwij.rooms.filter((r) => normalizeGroup(r.groupNumber) === mgrGroup),
              plans: store.tafwij.plans.filter((p) => normalizeGroup(p.groupNumber) === mgrGroup),
              guests: store.tafwij.guests.filter((g) => normalizeGroup(g.groupNumber) === mgrGroup),
            }
        : { hotels: [], rooms: [], plans: [], guests: [] },
      pilgrimGroups: canPilgrims
        ? buildPilgrimGroupSummary(allGroups ? undefined : mgrGroup)
        : [],
      insuranceGroups: canInsurance
        ? buildInsuranceGroupSummary(allGroups ? undefined : mgrGroup)
        : [],
      envManagedAdmin: Boolean(ENV_ADMIN_PASSCODE),
    });
  });

  // Upload pilgrims cleanly scoped by groupNumber (NEVER returns individual records back)
  app.post('/api/admin/pilgrims/import', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    if (!hasPermission(user, 'pilgrims_import')) {
      res.status(403).json({ error: 'شما سطح دسترسی ورود فهرست زائران را ندارید.' });
      return;
    }
    const allGroups = isAllGroups(user);
    const requestedGroup = normalizeGroup(req.body?.groupNumber);
    const effectiveGroup = allGroups ? requestedGroup : normalizeGroup(user.groupNumber);

    if (!effectiveGroup) {
      res.status(400).json({ error: 'شماره گروه الزامی است.' });
      return;
    }

    const mode = req.body?.mode === 'replace' ? 'replace' : 'merge';
    const inputRecords = Array.isArray(req.body?.records) ? req.body.records : [];
    if (!inputRecords.length) {
      res.status(400).json({ error: 'رکورد معتبری ارسال نشده است.' });
      return;
    }

    if (mode === 'replace') {
      for (const k of Object.keys(store.pilgrims)) {
        if (store.pilgrims[k].groupNumber === effectiveGroup) {
          delete store.pilgrims[k];
        }
      }
    }

    let importedCount = 0;
    const now = new Date().toISOString();
    for (const rawRec of inputRecords) {
      const code = normalizeNationalId(rawRec?.nationalCode);
      const fullName = String(rawRec?.fullName || '').trim();
      if (!code || !fullName) continue;
      const recGroup = allGroups
        ? normalizeGroup(rawRec?.groupNumber) || effectiveGroup
        : effectiveGroup;
      const key = `${recGroup}__${code}`;
      store.pilgrims[key] = {
        id: key,
        groupNumber: recGroup,
        nationalCode: code,
        fullName,
        fatherName: String(rawRec?.fatherName || '').trim() || undefined,
        mobile: String(rawRec?.mobile || '').trim() || undefined,
        caravanCode: recGroup,
        caravanTitle: String(rawRec?.caravanTitle || '').trim() || `کاروان گروه ${recGroup}`,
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

    saveStore();
    const filterG = allGroups ? undefined : effectiveGroup;
    res.json({ ok: true, importedCount, pilgrimGroups: buildPilgrimGroupSummary(filterG) });
  });

  app.delete('/api/admin/pilgrims/group/:groupNumber', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    if (!hasPermission(user, 'pilgrims_import')) {
      res.status(403).json({ error: 'شما سطح دسترسی حذف اطلاعات زائران را ندارید.' });
      return;
    }
    const allGroups = isAllGroups(user);
    const targetGroup = normalizeGroup(req.params.groupNumber);
    if (!allGroups && targetGroup !== normalizeGroup(user.groupNumber)) {
      res.status(403).json({ error: 'شما فقط مجاز به مدیریت گروه خود هستید.' });
      return;
    }
    for (const k of Object.keys(store.pilgrims)) {
      if (store.pilgrims[k].groupNumber === targetGroup) {
        delete store.pilgrims[k];
      }
    }
    saveStore();
    const filterG = allGroups ? undefined : normalizeGroup(user.groupNumber);
    res.json({ ok: true, pilgrimGroups: buildPilgrimGroupSummary(filterG) });
  });

  // Upload insurance cards cleanly scoped by groupNumber (NEVER returns card images back to admin/guide)
  app.post('/api/admin/insurance/upload', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    if (!hasPermission(user, 'insurance_upload')) {
      res.status(403).json({ error: 'شما سطح دسترسی بارگذاری کارت بیمه را ندارید.' });
      return;
    }
    const allGroups = isAllGroups(user);
    const reqGroup = normalizeGroup(req.body?.groupNumber);
    const effectiveGroup = allGroups ? reqGroup : normalizeGroup(user.groupNumber);
    if (!effectiveGroup) {
      res.status(400).json({ error: 'شماره گروه الزامی است.' });
      return;
    }

    const cards = Array.isArray(req.body?.cards) ? req.body.cards : [];
    if (!cards.length) {
      res.status(400).json({ error: 'اطلاعات کارت بیمه ارسال نشده است.' });
      return;
    }

    let savedCount = 0;
    const now = new Date().toISOString();
    for (const c of cards) {
      const code = normalizeNationalId(c?.nationalCode);
      if (!isValidNationalId(code)) continue;
      const g = allGroups ? normalizeGroup(c?.groupNumber) || effectiveGroup : effectiveGroup;
      const key = `${g}__${code}`;
      const existingPilgrim = store.pilgrims[key];
      store.insuranceCards[key] = {
        groupNumber: g,
        nationalCode: code,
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

    if (!savedCount) {
      res.status(400).json({ error: 'هیچ کد ملی ۱۰ رقمی معتبری در کارت‌ها یافت نشد.' });
      return;
    }

    saveStore();
    const filterG = allGroups ? undefined : effectiveGroup;
    res.json({ ok: true, savedCount, insuranceGroups: buildInsuranceGroupSummary(filterG) });
  });

  app.delete('/api/admin/insurance/group/:groupNumber', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    if (!hasPermission(user, 'insurance_upload')) {
      res.status(403).json({ error: 'شما سطح دسترسی حذف کارت‌های بیمه را ندارید.' });
      return;
    }
    const allGroups = isAllGroups(user);
    const targetGroup = normalizeGroup(req.params.groupNumber);
    if (!allGroups && targetGroup !== normalizeGroup(user.groupNumber)) {
      res.status(403).json({ error: 'فقط گروه خودتان قابل ویرایش است.' });
      return;
    }
    for (const k of Object.keys(store.insuranceCards)) {
      if (store.insuranceCards[k].groupNumber === targetGroup) {
        delete store.insuranceCards[k];
      }
    }
    saveStore();
    const filterG = allGroups ? undefined : normalizeGroup(user.groupNumber);
    res.json({ ok: true, insuranceGroups: buildInsuranceGroupSummary(filterG) });
  });

  // Plans CRUD (scoped by permissions & groupNumber)
  app.post('/api/admin/plans', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    if (!hasPermission(user, 'plans_view') && !hasPermission(user, 'plans_approve')) {
      res.status(403).json({ error: 'شما سطح دسترسی ثبت برنامه اعزام را ندارید.' });
      return;
    }
    const allGroups = isAllGroups(user);
    const g = allGroups
      ? normalizeGroup(req.body?.groupNumber) || undefined
      : normalizeGroup(user.groupNumber);
    const plan: StoredPlan = {
      id: `plan-${Date.now()}`,
      groupNumber: g,
      title: String(req.body?.title || '').trim(),
      city: String(req.body?.city || 'کربلا و نجف'),
      date: String(req.body?.date || ''),
      caravan: String(req.body?.caravan || (g ? `کاروان گروه ${g}` : 'کاروان صدرا')),
      guide: String(req.body?.guide || user.name || 'مدیر کاروان'),
      notes: String(req.body?.notes || ''),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    if (!plan.title) {
      res.status(400).json({ error: 'عنوان برنامه الزامی است.' });
      return;
    }
    store.plans.unshift(plan);
    saveStore();
    res.json({ plan });
  });

  app.patch('/api/admin/plans/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    if (!hasPermission(user, 'plans_approve')) {
      res.status(403).json({ error: 'شما سطح دسترسی تأیید یا رد نهایی برنامه اعزام را ندارید.' });
      return;
    }
    const target = store.plans.find((p) => p.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'برنامه یافت نشد.' });
      return;
    }
    if (!isAllGroups(user) && normalizeGroup(target.groupNumber) !== normalizeGroup(user.groupNumber)) {
      res.status(403).json({ error: 'فقط برنامه‌های گروه خودتان را می‌توانید مدیریت کنید.' });
      return;
    }
    const status = req.body?.status;
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'وضعیت نامعتبر است.' });
      return;
    }
    store.plans = store.plans.map((p) => (p.id === req.params.id ? { ...p, status } : p));
    saveStore();
    res.json({ ok: true });
  });

  app.delete('/api/admin/plans/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    if (!hasPermission(user, 'plans_view') && !hasPermission(user, 'plans_approve')) {
      res.status(403).json({ error: 'شما سطح دسترسی حذف برنامه را ندارید.' });
      return;
    }
    const target = store.plans.find((p) => p.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'برنامه یافت نشد.' });
      return;
    }
    if (!isAllGroups(user) && normalizeGroup(target.groupNumber) !== normalizeGroup(user.groupNumber)) {
      res.status(403).json({ error: 'مجاز به حذف برنامه گروه دیگر نیستید.' });
      return;
    }
    store.plans = store.plans.filter((p) => p.id !== req.params.id);
    saveStore();
    res.json({ ok: true });
  });

  // Caravan Managers / Guides CRUD (Strictly Super Admin only)
  app.post('/api/admin/managers', requireAuth, (req: AuthedRequest, res) => {
    if (req.sessionUser!.role !== 'sadra_admin') {
      res.status(403).json({ error: 'فقط سوپر ادمین مجاز به تعریف مدیر راهنما و سطح دسترسی است.' });
      return;
    }
    const allowAllGroups = Boolean(req.body?.allowAllGroups) || req.body?.groupNumber === '*';
    const groupNumber = allowAllGroups ? '*' : normalizeGroup(req.body?.groupNumber);
    const username = normalizeUsername(req.body?.username || req.body?.nationalCode);
    const rawNid = req.body?.nationalCode ? normalizeNationalId(req.body.nationalCode) : '';
    const nationalCode = rawNid && isValidNationalId(rawNid) ? rawNid : undefined;
    const fullName = String(req.body?.fullName || '').trim();
    const passcode = toEnDigits(req.body?.passcode || '').trim();
    const permissions = normalizePermissionsList(req.body?.permissions);

    if (!groupNumber || !fullName || !username || username.length < 3 || passcode.length < 4) {
      res.status(400).json({
        error: 'شماره گروه (یا دسترسی همه گروه‌ها)، نام، نام کاربری/کد ملی معتبر و رمز حداقل ۴ کاراکتری الزامی است.',
      });
      return;
    }
    if (username === (store.adminAuth?.username || ENV_ADMIN_USERNAME)) {
      res.status(409).json({ error: 'این نام کاربری متعلق به سوپر ادمین است.' });
      return;
    }
    if (
      store.managers.some(
        (m) => m.username === username || (nationalCode && m.nationalCode === nationalCode)
      )
    ) {
      res.status(409).json({ error: 'این نام کاربری یا کد ملی قبلاً ثبت شده است.' });
      return;
    }
    const { salt, hash } = hashSecret(passcode);
    const mgr: StoredManager = {
      id: `mgr-${Date.now()}`,
      groupNumber,
      username,
      nationalCode,
      fullName,
      mobile: String(req.body?.mobile || '').trim(),
      caravanTitle:
        String(req.body?.caravanTitle || '').trim() ||
        (groupNumber === '*' ? 'مدیر عملیات همه گروه‌ها' : `کاروان گروه ${groupNumber}`),
      passwordHash: hash,
      salt,
      permissions,
      active: true,
      createdAt: new Date().toISOString(),
    };
    store.managers.unshift(mgr);
    saveStore();
    const { passwordHash: _ph, salt: _s, ...safe } = mgr;
    res.json({ manager: safe });
  });

  app.patch('/api/admin/managers/:id', requireAuth, (req: AuthedRequest, res) => {
    if (req.sessionUser!.role !== 'sadra_admin') {
      res.status(403).json({ error: 'فقط سوپر ادمین مجاز به تغییر رمز و سطح دسترسی مدیران است.' });
      return;
    }
    const exists = store.managers.some((m) => m.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'مدیر یافت نشد.' });
      return;
    }
    store.managers = store.managers.map((m) => {
      if (m.id !== req.params.id) return m;
      const updated = { ...m };
      if (typeof req.body?.active === 'boolean') updated.active = req.body.active;
      if (typeof req.body?.fullName === 'string' && req.body.fullName.trim()) {
        updated.fullName = req.body.fullName.trim();
      }
      if (typeof req.body?.caravanTitle === 'string' && req.body.caravanTitle.trim()) {
        updated.caravanTitle = req.body.caravanTitle.trim();
      }
      if (typeof req.body?.mobile === 'string') {
        updated.mobile = req.body.mobile.trim();
      }
      if (typeof req.body?.allowAllGroups === 'boolean' || typeof req.body?.groupNumber === 'string') {
        const nextGroup = req.body?.allowAllGroups
          ? '*'
          : normalizeGroup(req.body?.groupNumber || updated.groupNumber);
        if (nextGroup) updated.groupNumber = nextGroup;
      }
      if (Array.isArray(req.body?.permissions)) {
        updated.permissions = normalizePermissionsList(req.body.permissions);
      }
      if (typeof req.body?.newPass === 'string' && toEnDigits(req.body.newPass).trim().length >= 4) {
        const { salt, hash } = hashSecret(toEnDigits(req.body.newPass).trim());
        updated.salt = salt;
        updated.passwordHash = hash;
      }
      return updated;
    });
    saveStore();
    res.json({
      managers: store.managers.map(({ passwordHash: _ph, salt: _s, ...safe }) => safe),
    });
  });

  app.delete('/api/admin/managers/:id', requireAuth, (req: AuthedRequest, res) => {
    if (req.sessionUser!.role !== 'sadra_admin') {
      res.status(403).json({ error: 'دسترسی غیرمجاز.' });
      return;
    }
    store.managers = store.managers.filter((m) => m.id !== req.params.id);
    saveStore();
    res.json({ ok: true });
  });

  // Tafwij state save (scoped cleanly by groupNumber & permission)
  app.put('/api/admin/tafwij', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    if (!hasPermission(user, 'tafwij')) {
      res.status(403).json({ error: 'شما سطح دسترسی مدیریت تفویج را ندارید.' });
      return;
    }
    const incoming = req.body?.tafwij as StoredTafwij | undefined;
    if (!incoming || !Array.isArray(incoming.hotels)) {
      res.status(400).json({ error: 'ساختار تفویج نامعتبر است.' });
      return;
    }

    if (!isAllGroups(user)) {
      const g = normalizeGroup(user.groupNumber);
      const keepOther = <T extends { groupNumber?: string }>(arr: T[]) =>
        arr.filter((item) => normalizeGroup(item.groupNumber) !== g);
      const tagMine = <T extends { groupNumber?: string }>(arr: T[]) =>
        arr.map((item) => ({ ...item, groupNumber: g }));

      store.tafwij = {
        hotels: [...keepOther(store.tafwij.hotels), ...tagMine(incoming.hotels)],
        rooms: [...keepOther(store.tafwij.rooms), ...tagMine(incoming.rooms)],
        plans: [...keepOther(store.tafwij.plans), ...tagMine(incoming.plans || [])],
        guests: [...keepOther(store.tafwij.guests), ...tagMine(incoming.guests)],
      };
    } else {
      store.tafwij = incoming;
    }
    saveStore();
    res.json({ ok: true });
  });

  // Support tickets reply/delete (scoped by groupNumber & permission)
  app.patch('/api/admin/tickets/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    if (!hasPermission(user, 'support_desk')) {
      res.status(403).json({ error: 'شما سطح دسترسی پاسخگویی به تیکت‌ها را ندارید.' });
      return;
    }
    const tkt = store.tickets.find((t) => t.id === req.params.id);
    if (!tkt) {
      res.status(404).json({ error: 'پیام یافت نشد.' });
      return;
    }
    if (!isAllGroups(user) && normalizeGroup(tkt.groupNumber) !== normalizeGroup(user.groupNumber)) {
      res.status(403).json({ error: 'فقط پیام‌های گروه خودتان را می‌توانید پاسخ دهید.' });
      return;
    }
    const status = req.body?.status;
    const reply = typeof req.body?.reply === 'string' ? req.body.reply.trim() : tkt.reply;
    store.tickets = store.tickets.map((t) =>
      t.id === req.params.id
        ? {
            ...t,
            reply: reply || t.reply,
            status: ['open', 'answered', 'closed'].includes(status) ? status : t.status,
            updatedAt: new Date().toISOString(),
          }
        : t
    );
    saveStore();
    res.json({ ok: true });
  });

  app.delete('/api/admin/tickets/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    if (!hasPermission(user, 'support_desk')) {
      res.status(403).json({ error: 'شما سطح دسترسی حذف تیکت‌ها را ندارید.' });
      return;
    }
    const tkt = store.tickets.find((t) => t.id === req.params.id);
    if (!tkt) {
      res.status(404).json({ error: 'پیام یافت نشد.' });
      return;
    }
    if (!isAllGroups(user) && normalizeGroup(tkt.groupNumber) !== normalizeGroup(user.groupNumber)) {
      res.status(403).json({ error: 'مجاز به حذف پیام گروه دیگر نیستید.' });
      return;
    }
    store.tickets = store.tickets.filter((t) => t.id !== req.params.id);
    saveStore();
    res.json({ ok: true });
  });

  const isDev =
    process.env.NODE_ENV === 'development' ||
    process.env.npm_lifecycle_event === 'dev';
  const useDist = !isDev && fs.existsSync(DIST_DIR);

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'مسیر API یافت نشد.' });
  });

  if (useDist) {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sadra app server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
