import { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  LogOut,
  Lock,
  KeyRound,
  RefreshCw,
  Eye,
  EyeOff,
  AlertCircle,
} from 'lucide-react';
import {
  ALL_ADMIN_PERMISSIONS,
  AdminPermission,
  AdminTab,
  CaravanManager,
  GroupUploadSummary,
  InsuranceCardEntry,
  PilgrimRecord,
  PlanItem,
  SupportTicket,
  TafwijState,
  StoredAnnouncement,
} from '@/src/types/app';
import { PlansAdminTab } from './PlansAdminTab';
import { apiUrl, announcementsApiUrl, momentsApiUrl } from '@/src/utils/api';
import { TafwijWorkspace } from './TafwijWorkspace';
import { PilgrimsAdminTab } from './PilgrimsAdminTab';
import { InsuranceAdminTab } from './InsuranceAdminTab';
import { ManagersAdminTab } from './ManagersAdminTab';
import { SupportDeskTab } from './SupportDeskTab';
import { toEnDigits, toFaDigits } from '@/src/utils/jalali';
import { HomepageSlidesAdmin } from './HomepageSlidesAdmin';
import { StoriesAdmin } from './StoriesAdmin';
import { WalletGiftsAdmin } from './WalletGiftsAdmin';

export interface AdminSessionInfo {
  role: 'sadra_admin' | 'caravan_manager';
  username: string;
  name: string;
  groupNumber?: string;
  permissions: AdminPermission[];
  caravanTitle?: string;
  mustChangePassword?: boolean;
}

interface DashboardPayload {
  plans: PlanItem[];
  tickets: SupportTicket[];
  announcements: StoredAnnouncement[];
  managers: CaravanManager[];
  tafwij: TafwijState;
  pilgrimGroups: GroupUploadSummary[];
  pilgrims: PilgrimRecord[];
  insuranceGroups: GroupUploadSummary[];
  envManagedAdmin?: boolean;
}

interface AdminWorkspaceProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  onSessionChange: (session: AdminSessionInfo | null) => void;
  onPlansChanged: () => void;
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

async function authRequest(path: string, init: RequestInit = {}): Promise<Response> {
  const retryable = (init.method || 'GET').toUpperCase() === 'GET' || /\/auth\/(admin-login|manager-login)$/.test(path);
  let lastError: unknown;
  for (let attempt = 0; attempt < (retryable ? 2 : 1); attempt += 1) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 60000);
    try {
      return await fetch(apiUrl(path), { ...init, signal: controller.signal, cache: 'no-store' });
    } catch (error) {
      lastError = error;
      if (attempt + 1 < (retryable ? 2 : 1)) await new Promise((resolve) => window.setTimeout(resolve, 900));
    } finally { window.clearTimeout(timeout); }
  }
  throw lastError instanceof Error ? lastError : new Error('ارتباط با سرور برقرار نشد.');
}

const EMPTY_DASHBOARD: DashboardPayload = {
  plans: [],
  tickets: [],
  announcements: [],
  managers: [],
  tafwij: { hotels: [], rooms: [], plans: [], guests: [] },
  pilgrimGroups: [],
  pilgrims: [],
  insuranceGroups: [],
  envManagedAdmin: false,
};

function tabPermRequired(tab: AdminTab): AdminPermission | 'super_only' {
  switch (tab) {
    case 'overview':
      return 'plans_view';
    case 'tafwij':
      return 'tafwij';
    case 'pilgrims':
      return 'pilgrims_import';
    case 'insurance':
      return 'insurance_upload';
    case 'support':
      return 'support_desk';
    case 'managers':
    case 'announcements':
    case 'stories':
    case 'moments':
    case 'walletGifts':
      return 'super_only';
  }
}

function firstAllowedTab(session: AdminSessionInfo): AdminTab {
  if (session.role === 'sadra_admin') return 'overview';
  const order: { tab: AdminTab; perm: AdminPermission }[] = [
    { tab: 'overview', perm: 'plans_view' },
    { tab: 'tafwij', perm: 'tafwij' },
    { tab: 'pilgrims', perm: 'pilgrims_import' },
    { tab: 'insurance', perm: 'insurance_upload' },
    { tab: 'support', perm: 'support_desk' },
  ];
  for (const item of order) {
    if (
      session.permissions.includes(item.perm) ||
      (item.tab === 'overview' && session.permissions.includes('plans_approve'))
    ) {
      return item.tab;
    }
  }
  return 'overview';
}

export function AdminWorkspace({
  activeTab,
  onSelectTab,
  onSessionChange,
  onPlansChanged,
  onToast,
}: AdminWorkspaceProps) {
  // Auth token & session stay strictly in React memory — never in localStorage/sessionStorage
  const [token, setToken] = useState<string>('');
  const [session, setSession] = useState<AdminSessionInfo | null>(null);
  const [adminConfigured, setAdminConfigured] = useState<boolean>(true);
  const [checkingStatus, setCheckingStatus] = useState<boolean>(true);
  const [statusRetry, setStatusRetry] = useState(0);
  const [statusCheckError, setStatusCheckError] = useState('');
  const [loadingDash, setLoadingDash] = useState<boolean>(false);
  const [dashboard, setDashboard] = useState<DashboardPayload>(EMPTY_DASHBOARD);

  const [loginMode, setLoginMode] = useState<'sadra' | 'manager'>('sadra');
  const [setupUser, setSetupUser] = useState('admin');
  const [setupPass1, setSetupPass1] = useState('');
  const [setupPass2, setSetupPass2] = useState('');
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [mgrIdentifier, setMgrIdentifier] = useState('');
  const [mgrPass, setMgrPass] = useState('');
  const [showMgrPass, setShowMgrPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);

  const [forceCurrPass, setForceCurrPass] = useState('');
  const [forceNewPass1, setForceNewPass1] = useState('');
  const [forceNewPass2, setForceNewPass2] = useState('');
  const [forceError, setForceError] = useState('');
  const [forceSaving, setForceSaving] = useState(false);

  const applySession = useCallback(
    (nextToken: string, nextSession: AdminSessionInfo | null) => {
      setToken(nextToken);
      setSession(nextSession);
      onSessionChange(nextSession);
      if (nextSession) {
        onSelectTab(firstAllowedTab(nextSession));
      }
    },
    [onSessionChange, onSelectTab]
  );

  useEffect(() => {
    let active = true;
    const timeoutId = window.setTimeout(() => {
      if (!active) return;
      setStatusCheckError('پاسخ بررسی اولیه سرور طول کشید؛ می‌توانید ورود را ادامه دهید یا دوباره بررسی کنید.');
      // A slow status endpoint must never block the super-admin login form.
      setAdminConfigured(true);
      setCheckingStatus(false);
    }, 12000);

    authRequest('/api/auth/status')
      .then(async (r) => {
        if (!r.ok) throw new Error('بررسی وضعیت سرور با خطا روبه‌رو شد.');
        return r.json();
      })
      .then((data) => {
        if (!active) return;
        setStatusCheckError('');
        if (typeof data?.adminConfigured === 'boolean') {
          setAdminConfigured(data.adminConfigured);
        }
        if (typeof data?.adminUsername === 'string') {
          setSetupUser(data.adminUsername);
        }
      })
      .catch((error) => {
        if (!active) return;
        setStatusCheckError(error instanceof Error ? error.message : 'ارتباط اولیه با سرور برقرار نشد.');
        // Keep the login form available; the login request itself is the definitive check.
        setAdminConfigured(true);
      })
      .finally(() => {
        if (active) {
          window.clearTimeout(timeoutId);
          setCheckingStatus(false);
        }
      });
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [statusRetry]);

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${token}`);
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(apiUrl(url), { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        applySession('', null);
        setDashboard(EMPTY_DASHBOARD);
        throw new Error(data?.error || 'نشست مدیریت منقضی شد. دوباره وارد شوید.');
      }
      if (!res.ok) {
        throw new Error(data?.error || 'عملیات با خطا مواجه شد.');
      }
      return data;
    },
    [token, applySession]
  );

  const loadDashboard = useCallback(
    async (overrideToken?: string) => {
      const activeTok = overrideToken ?? token;
      if (!activeTok) return;
      setLoadingDash(true);
      try {
        const res = await fetch(apiUrl('/api/admin/dashboard'), {
          headers: { Authorization: `Bearer ${activeTok}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'خطا در دریافت اطلاعات پنل');
        }
        setDashboard({
          plans: Array.isArray(data.plans) ? data.plans : [],
          tickets: Array.isArray(data.tickets) ? data.tickets : [],
          announcements: Array.isArray(data.announcements) ? data.announcements : [],
          managers: Array.isArray(data.managers) ? data.managers : [],
          tafwij: data.tafwij || { hotels: [], rooms: [], plans: [], guests: [] },
          pilgrimGroups: Array.isArray(data.pilgrimGroups) ? data.pilgrimGroups : [],
          pilgrims: Array.isArray(data.pilgrims) ? data.pilgrims : [],
          insuranceGroups: Array.isArray(data.insuranceGroups) ? data.insuranceGroups : [],
          envManagedAdmin: Boolean(data.envManagedAdmin),
        });
        try {
          const announcementRes = await fetch(announcementsApiUrl('/api/admin/announcements'), { headers: { Authorization: `Bearer ${activeTok}` } });
          const announcementData = await announcementRes.json().catch(() => ({}));
          if (!announcementRes.ok) throw new Error(announcementData?.error || 'دریافت اطلاعیه‌ها ناموفق بود.');
          setDashboard((current) => ({ ...current, announcements: Array.isArray(announcementData.announcements) ? announcementData.announcements : [] }));
        } catch (announcementError) {
          onToast(announcementError instanceof Error ? announcementError.message : 'خطا در دریافت اطلاعیه‌ها', 'warn');
        }
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'خطا در ارتباط با سرور', 'warn');
      } finally {
        setLoadingDash(false);
      }
    },
    [token, onToast]
  );

  const handleFirstSetup = async () => {
    setLoginError('');
    const u = toEnDigits(setupUser).trim().toLowerCase();
    const p1 = toEnDigits(setupPass1).trim();
    const p2 = toEnDigits(setupPass2).trim();
    if (!u || p1.length < 4) {
      const msg = 'نام کاربری و رمز حداقل ۴ کاراکتری وارد کنید.';
      setLoginError(msg);
      onToast(msg, 'warn');
      return;
    }
    if (p1 !== p2) {
      const msg = 'تکرار رمز عبور مطابقت ندارد.';
      setLoginError(msg);
      onToast(msg, 'warn');
      return;
    }
    setSubmittingAuth(true);
    try {
      const res = await authRequest('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: u, passcode: p1 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error || 'خطا در تنظیم حساب سوپر ادمین.';
        setLoginError(msg);
        onToast(msg, 'warn');
        return;
      }
      setAdminConfigured(true);
      applySession(data.token, data.session);
      setSetupPass1('');
      setSetupPass2('');
      onToast('حساب سوپر ادمین روی سرور تنظیم شد.', 'ok');
      void loadDashboard(data.token);
    } catch {
      const msg = 'ارتباط با سرور برقرار نشد.';
      setLoginError(msg);
      onToast(msg, 'warn');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleSadraLogin = async () => {
    setLoginError('');
    const u = toEnDigits(loginUser).trim().toLowerCase();
    const p = toEnDigits(loginPass).trim();
    if (!u || !p) {
      const msg = 'نام کاربری و رمز عبور سوپر ادمین را وارد کنید.';
      setLoginError(msg);
      onToast(msg, 'warn');
      return;
    }
    setSubmittingAuth(true);
    try {
      const res = await authRequest('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: u, passcode: p }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error || 'نام کاربری یا رمز عبور نادرست است.';
        setLoginError(msg);
        onToast(msg, 'warn');
        return;
      }
      setForceCurrPass(p);
      setLoginPass('');
      applySession(data.token, data.session);
      if (data.session?.mustChangePassword) {
        onToast('لطفاً برای امنیت حساب، رمز عبور جدید خود را ثبت کنید.', 'info');
      } else {
        onToast('ورود سوپر ادمین به پنل مدیریت انجام شد.', 'ok');
        await loadDashboard(data.token);
      }
    } catch {
      const msg = 'ارتباط با سرور برقرار نشد.';
      setLoginError(msg);
      onToast(msg, 'warn');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleManagerLogin = async () => {
    setLoginError('');
    const idVal = toEnDigits(mgrIdentifier).trim();
    const pVal = toEnDigits(mgrPass).trim();
    if (!idVal || !pVal) {
      const msg = 'نام کاربری (یا کد ملی) و رمز عبور را وارد کنید.';
      setLoginError(msg);
      onToast(msg, 'warn');
      return;
    }
    setSubmittingAuth(true);
    try {
      const res = await authRequest('/api/auth/manager-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: idVal, passcode: pVal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error || 'اطلاعات ورود مدیر راهنما نادرست است.';
        setLoginError(msg);
        onToast(msg, 'warn');
        return;
      }
      setMgrIdentifier('');
      setMgrPass('');
      applySession(data.token, data.session);
      onToast(`خوش آمدید، ${data.session.name}`, 'ok');
      await loadDashboard(data.token);
    } catch {
      const msg = 'ارتباط با سرور برقرار نشد.';
      setLoginError(msg);
      onToast(msg, 'warn');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLogout = () => {
    applySession('', null);
    setDashboard(EMPTY_DASHBOARD);
    setForceCurrPass('');
    setForceNewPass1('');
    setForceNewPass2('');
    setForceError('');
  };

  const handleForcedPasswordChange = async () => {
    setForceError('');
    const curr = toEnDigits(forceCurrPass).trim();
    const p1 = toEnDigits(forceNewPass1).trim();
    const p2 = toEnDigits(forceNewPass2).trim();
    if (!curr) {
      setForceError('رمز عبور فعلی (موقت) را وارد کنید.');
      return;
    }
    if (p1.length < 6) {
      setForceError('رمز عبور جدید باید حداقل ۶ کاراکتر باشد.');
      return;
    }
    if (p1 === curr) {
      setForceError('رمز جدید باید با رمز موقت فعلی متفاوت باشد.');
      return;
    }
    if (p1 !== p2) {
      setForceError('رمز جدید و تکرار آن یکسان نیستند.');
      return;
    }
    setForceSaving(true);
    try {
      const data = await authFetch('/api/admin/super-password', {
        method: 'POST',
        body: JSON.stringify({ currentPasscode: curr, newPasscode: p1 }),
      });
      setForceCurrPass('');
      setForceNewPass1('');
      setForceNewPass2('');
      applySession(data.token, data.session);
      onToast('رمز عبور جدید با موفقیت ثبت شد. خوش آمدید!', 'ok');
      await loadDashboard(data.token);
    } catch (err) {
      setForceError(err instanceof Error ? err.message : 'خطا در ثبت رمز عبور جدید.');
    } finally {
      setForceSaving(false);
    }
  };

  if (session && token && session.mustChangePassword) {
    return (
      <div lang="fa" dir="rtl" className="admin-workspace font-sans min-h-[70vh] flex items-center justify-center px-2">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg shadow-slate-200/50 dark:shadow-none p-7 space-y-5">
          <div className="flex flex-col items-center text-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-amber-500 text-white grid place-items-center shadow-sm">
              <KeyRound className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-black">تغییر رمز عبور اولیه</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-6">
                این نخستین ورود شما با رمز موقت است. برای امنیت کامل سامانه، لطفاً یک رمز عبور شخصی جدید (حداقل ۶ کاراکتر) تعیین کنید.
              </p>
            </div>
          </div>

          {forceError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{forceError}</span>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">رمز عبور فعلی (موقت)</label>
              <input
                type="password"
                dir="ltr"
                value={forceCurrPass}
                onChange={(e) => setForceCurrPass(e.target.value)}
                placeholder="••••••"
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">رمز عبور جدید</label>
              <input
                type="password"
                dir="ltr"
                value={forceNewPass1}
                onChange={(e) => setForceNewPass1(e.target.value)}
                placeholder="حداقل ۶ کاراکتر"
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">تکرار رمز عبور جدید</label>
              <input
                type="password"
                dir="ltr"
                value={forceNewPass2}
                onChange={(e) => setForceNewPass2(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleForcedPasswordChange()}
                placeholder="تکرار رمز جدید"
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-center"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              disabled={forceSaving}
              onClick={handleForcedPasswordChange}
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-black transition"
            >
              {forceSaving ? 'در حال ذخیره...' : 'ثبت رمز جدید و ورود به پنل مدیریت'}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition"
            >
              خروج
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!session || !token) {
    return (
      <div lang="fa" dir="rtl" className="admin-workspace font-sans min-h-[70vh] flex items-center justify-center px-2">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg shadow-slate-200/50 dark:shadow-none p-7 space-y-5">
          <div className="flex flex-col items-center text-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-teal-700 text-white grid place-items-center shadow-sm">
              <Lock className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-black">پنل مدیریت صدرا گشت گیتی</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                ورود امن سوپر ادمین و مدیران راهنما
              </p>
              <p className="text-[10px] text-slate-400 mt-1" dir="ltr">v1.0.5</p>
            </div>
          </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setLoginMode('sadra');
              setLoginError('');
            }}
            className={`py-2 rounded-lg text-xs font-extrabold transition ${
              loginMode === 'sadra'
                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                : 'text-slate-500'
            }`}
          >
            سوپر ادمین
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode('manager');
              setLoginError('');
            }}
            className={`py-2 rounded-lg text-xs font-extrabold transition ${
              loginMode === 'manager'
                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                : 'text-slate-500'
            }`}
          >
            مدیر راهنما / کاروان
          </button>
        </div>

        {loginError && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loginError}</span>
          </div>
        )}

        {statusCheckError && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-xs text-amber-800 dark:text-amber-200 leading-6">
            <div>{statusCheckError}</div>
            <button
              type="button"
              onClick={() => {
                setStatusCheckError('');
                setCheckingStatus(true);
                setStatusRetry((value) => value + 1);
              }}
              className="mt-2 underline font-black"
            >
              بررسی دوباره ارتباط
            </button>
          </div>
        )}

        {loginMode === 'sadra' ? (
          checkingStatus ? (
            <div className="py-6 text-center text-xs text-slate-500">در حال بررسی ارتباط با سرور...</div>
          ) : !adminConfigured ? (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-4 text-xs text-amber-800 dark:text-amber-200 text-center leading-6">
              حساب سوپر ادمین هنوز روی سرور فعال نشده است. لطفاً با مدیر فنی تماس بگیرید.
            </div>
          ) : (
            <div className="space-y-3">
              <input
                dir="ltr"
                autoComplete="username"
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSadraLogin()}
                placeholder="نام کاربری (یوزر)"
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
              />
              <div className="relative">
                <input
                  type={showAdminPass ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="current-password"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSadraLogin()}
                  placeholder="رمز عبور سوپر ادمین"
                  className="w-full p-2.5 ps-9 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-center"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPass((v) => !v)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="button"
                disabled={submittingAuth}
                onClick={handleSadraLogin}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-black"
              >
                <KeyRound className="w-4 h-4" />
                {submittingAuth ? 'در حال بررسی...' : 'ورود سوپر ادمین'}
              </button>
            </div>
          )
        ) : (
          <div className="space-y-3">
            <input
              dir="ltr"
              autoComplete="username"
              value={mgrIdentifier}
              onChange={(e) => setMgrIdentifier(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleManagerLogin()}
              placeholder="نام کاربری یا کد ملی مدیر راهنما"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
            />
            <div className="relative">
              <input
                type={showMgrPass ? 'text' : 'password'}
                dir="ltr"
                autoComplete="current-password"
                value={mgrPass}
                onChange={(e) => setMgrPass(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleManagerLogin()}
                placeholder="رمز عبور"
                className="w-full p-2.5 ps-9 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-center"
              />
              <button
                type="button"
                onClick={() => setShowMgrPass((v) => !v)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showMgrPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <button
              type="button"
              disabled={submittingAuth}
              onClick={handleManagerLogin}
              className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-black"
            >
              {submittingAuth ? 'در حال بررسی...' : 'ورود مدیر راهنما'}
            </button>
          </div>
        )}
        </div>
      </div>
    );
  }

  const isSuperAdmin = session.role === 'sadra_admin';
  const isAllGroups = isSuperAdmin || session.groupNumber === '*';
  const lockedGroup = isAllGroups ? undefined : session.groupNumber;
  const userPerms = isSuperAdmin ? ALL_ADMIN_PERMISSIONS : session.permissions;

  const canAccessTab = (tab: AdminTab) => {
    if (isSuperAdmin) return true;
    const req = tabPermRequired(tab);
    if (req === 'super_only') return false;
    if (tab === 'overview') {
      return userPerms.includes('plans_view') || userPerms.includes('plans_approve');
    }
    return userPerms.includes(req);
  };

  return (
    <div lang="fa" dir="rtl" className="admin-workspace font-sans space-y-5">
      {/* Admin Session Header */}
      <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          <span className="text-[10px] text-slate-400" dir="ltr">نسخه 1.0.11</span>
          <div className="text-xs">
            <strong className="font-black">{session.name}</strong>
            <span className="text-slate-500 font-mono-num"> ({session.username})</span>
            {session.caravanTitle && (
              <span className="text-slate-500"> · {session.caravanTitle}</span>
            )}
          </div>
          {lockedGroup ? (
            <span className="px-2.5 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[11px] font-black text-teal-800 dark:text-teal-200">
              محدوده دسترسی: فقط گروه {toFaDigits(lockedGroup)}
            </span>
          ) : (
            <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[11px] font-black text-emerald-800 dark:text-emerald-200">
              {isSuperAdmin ? 'سوپر ادمین کل سامانه' : 'دسترسی همه گروه‌ها'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadDashboard()}
            disabled={loadingDash}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDash ? 'animate-spin' : ''}`} />
            بروزرسانی
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
          >
            <LogOut className="w-3.5 h-3.5" />
            خروج از پنل
          </button>
        </div>
      </div>

      {!canAccessTab(activeTab) ? (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-6 text-center text-xs font-bold text-amber-800 dark:text-amber-200">
          سوپر ادمین سطح دسترسی این بخش را برای حساب شما فعال نکرده است.
        </div>
      ) : (
        <>
          {activeTab === 'announcements' && isSuperAdmin && (
            <>
            <HomepageSlidesAdmin token={token} onToast={onToast} />
            <section className="rounded-2xl border border-teal-200 dark:border-teal-900 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div><h2 className="font-black text-sm">مدیریت اطلاعیه‌های عمومی</h2><p className="text-xs text-slate-500 mt-1">اطلاعیه‌های فعال برای همه زائران نمایش داده می‌شوند.</p></div>
              <AnnouncementEditor onSave={async (title, message, images) => { try { const d = await authFetch(announcementsApiUrl('/api/admin/announcements'),{method:'POST',body:JSON.stringify({title,message,images})}); setDashboard(p=>({...p,announcements:[d.announcement,...p.announcements]})); onToast('اطلاعیه تصویری برای همه زائران منتشر شد.','ok'); return true; } catch(e) { onToast(e instanceof Error?e.message:'خطا در ثبت اطلاعیه','warn'); return false; } }} />
              <div className="space-y-2">{dashboard.announcements.map(a=><div key={a.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex flex-wrap items-start gap-2"><div className="flex-1 min-w-0"><div className="font-bold text-xs">{a.title} <span className={a.active?'text-emerald-600':'text-slate-400'}>· {a.active?'فعال':'غیرفعال'}</span></div><p className="text-xs text-slate-500 mt-1 whitespace-pre-wrap">{a.message}</p></div><button type="button" onClick={async()=>{try{const d=await authFetch(announcementsApiUrl('/api/admin/announcements/'+encodeURIComponent(a.id)),{method:'PATCH',body:JSON.stringify({active:!a.active})});setDashboard(p=>({...p,announcements:d.announcements||p.announcements}));onToast('وضعیت اطلاعیه تغییر کرد.','ok');}catch(e){onToast(e instanceof Error?e.message:'خطا','warn');}}} className="px-3 py-2 rounded-lg border text-[11px] font-bold">{a.active?'غیرفعال‌کردن':'فعال‌کردن'}</button><button type="button" onClick={async()=>{if(!window.confirm('این اطلاعیه حذف شود؟'))return;try{await authFetch(announcementsApiUrl('/api/admin/announcements/'+encodeURIComponent(a.id)),{method:'DELETE'});setDashboard(p=>({...p,announcements:p.announcements.filter(x=>x.id!==a.id)}));onToast('اطلاعیه حذف شد.');}catch(e){onToast(e instanceof Error?e.message:'خطا','warn');}}} className="px-3 py-2 rounded-lg border border-rose-200 text-rose-600 text-[11px] font-bold">حذف</button></div>)}</div>
            </section>
            </>
          )}
          {activeTab === 'stories' && isSuperAdmin && (
            <StoriesAdmin token={token} onToast={onToast} />
          )}
          {activeTab === 'moments' && isSuperAdmin && (
            <MomentsModeration token={token} onToast={onToast} />
          )}
          {activeTab === 'walletGifts' && isSuperAdmin && <WalletGiftsAdmin token={token} />}
          {activeTab === 'overview' && (
            <PlansAdminTab
              plans={dashboard.plans}
              isSadraAdmin={isSuperAdmin || userPerms.includes('plans_approve')}
              lockedGroupNumber={lockedGroup}
              onAddPlan={async (plan) => {
                try {
                  const data = await authFetch('/api/admin/plans', {
                    method: 'POST',
                    body: JSON.stringify(plan),
                  });
                  setDashboard((prev) => ({ ...prev, plans: [data.plan, ...prev.plans] }));
                  onPlansChanged();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در ثبت برنامه', 'warn');
                }
              }}
              onSetStatus={async (id, status) => {
                try {
                  await authFetch(`/api/admin/plans/${encodeURIComponent(id)}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ status }),
                  });
                  setDashboard((prev) => ({
                    ...prev,
                    plans: prev.plans.map((p) => (p.id === id ? { ...p, status } : p)),
                  }));
                  onPlansChanged();
                  onToast('وضعیت برنامه بروزرسانی شد.', 'ok');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در تغییر وضعیت', 'warn');
                }
              }}
              onDeletePlan={async (id) => {
                try {
                  await authFetch(`/api/admin/plans/${encodeURIComponent(id)}`, {
                    method: 'DELETE',
                  });
                  setDashboard((prev) => ({
                    ...prev,
                    plans: prev.plans.filter((p) => p.id !== id),
                  }));
                  onPlansChanged();
                  onToast('برنامه حذف شد.');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در حذف برنامه', 'warn');
                }
              }}
              onToast={onToast}
            />
          )}

          {activeTab === 'tafwij' && (
            <TafwijWorkspace
              state={dashboard.tafwij}
              lockedGroupNumber={lockedGroup}
              onChangeState={async (next) => {
                setDashboard((prev) => ({ ...prev, tafwij: next }));
                try {
                  await authFetch('/api/admin/tafwij', {
                    method: 'PUT',
                    body: JSON.stringify({ tafwij: next }),
                  });
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در ذخیره تفویج', 'warn');
                }
              }}
              onToast={onToast}
            />
          )}

          {activeTab === 'pilgrims' && (
            <PilgrimsAdminTab
              groupSummaries={dashboard.pilgrimGroups}
              pilgrims={dashboard.pilgrims}
              lockedGroupNumber={lockedGroup}
              onImportPilgrims={async (payload: {
                groupNumber: string;
                mode: 'replace' | 'merge';
                records: PilgrimRecord[];
              }) => {
                try {
                  const data = await authFetch('/api/admin/pilgrims/import', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  });
                  setDashboard((prev) => ({
                    ...prev,
                    pilgrimGroups: data.pilgrimGroups || prev.pilgrimGroups,
                  }));
                  await loadDashboard();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در ارسال فایل زائران', 'warn');
                }
              }}
              onDeleteGroup={async (groupNum) => {
                try {
                  const data = await authFetch(
                    `/api/admin/pilgrims/group/${encodeURIComponent(groupNum)}`,
                    { method: 'DELETE' }
                  );
                  setDashboard((prev) => ({
                    ...prev,
                    pilgrimGroups: data.pilgrimGroups || [],
                    pilgrims: prev.pilgrims.filter((p) => p.groupNumber !== groupNum),
                  }));
                  onToast(`اطلاعات گروه ${toFaDigits(groupNum)} پاک شد.`);
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در حذف گروه', 'warn');
                }
              }}
              onToast={onToast}
            />
          )}

          {activeTab === 'insurance' && (
            <InsuranceAdminTab
              groupSummaries={dashboard.insuranceGroups}
              lockedGroupNumber={lockedGroup}
              onUploadCards={async (payload: {
                groupNumber: string;
                cards: InsuranceCardEntry[];
              }) => {
                try {
                  const data = await authFetch('/api/admin/insurance/upload', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  });
                  setDashboard((prev) => ({
                    ...prev,
                    insuranceGroups: data.insuranceGroups || prev.insuranceGroups,
                  }));
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در ثبت کارت بیمه', 'warn');
                }
              }}
              onDeleteGroup={async (groupNum) => {
                try {
                  const data = await authFetch(
                    `/api/admin/insurance/group/${encodeURIComponent(groupNum)}`,
                    { method: 'DELETE' }
                  );
                  setDashboard((prev) => ({
                    ...prev,
                    insuranceGroups: data.insuranceGroups || [],
                  }));
                  onToast(`کارت‌های بیمه گروه ${toFaDigits(groupNum)} پاک شد.`);
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در حذف کارت‌های گروه', 'warn');
                }
              }}
              onToast={onToast}
            />
          )}

          {activeTab === 'managers' && (
            <ManagersAdminTab
              managers={dashboard.managers}
              adminUsername={session.username}
              envManagedAdmin={Boolean(dashboard.envManagedAdmin)}
              onChangeSuperPassword={async (payload) => {
                try {
                  const data = await authFetch('/api/admin/super-password', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  });
                  if (data.token && data.session) {
                    setToken(data.token);
                    setSession(data.session);
                    onSessionChange(data.session);
                  }
                  return true;
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در تغییر رمز سوپر ادمین', 'warn');
                  return false;
                }
              }}
              onCreateManager={async (payload) => {
                try {
                  const data = await authFetch('/api/admin/managers', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  });
                  setDashboard((prev) => ({
                    ...prev,
                    managers: [data.manager, ...prev.managers],
                  }));
                  return true;
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در تعریف مدیر راهنما', 'warn');
                  return false;
                }
              }}
              onUpdateManager={async (id, patch) => {
                try {
                  const data = await authFetch(`/api/admin/managers/${encodeURIComponent(id)}`, {
                    method: 'PATCH',
                    body: JSON.stringify(patch),
                  });
                  setDashboard((prev) => ({
                    ...prev,
                    managers: data.managers || prev.managers,
                  }));
                  return true;
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در بروزرسانی مدیر', 'warn');
                  return false;
                }
              }}
              onDeleteManager={async (id) => {
                try {
                  await authFetch(`/api/admin/managers/${encodeURIComponent(id)}`, {
                    method: 'DELETE',
                  });
                  setDashboard((prev) => ({
                    ...prev,
                    managers: prev.managers.filter((m) => m.id !== id),
                  }));
                  onToast('حساب مدیر راهنما حذف شد.');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در حذف مدیر', 'warn');
                }
              }}
              onToast={onToast}
            />
          )}

          {activeTab === 'support' && (
            <SupportDeskTab
              tickets={dashboard.tickets}
              onReplyTicket={async (id, reply, status) => {
                try {
                  await authFetch(`/api/admin/tickets/${encodeURIComponent(id)}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ reply, status }),
                  });
                  setDashboard((prev) => ({
                    ...prev,
                    tickets: prev.tickets.map((t) =>
                      t.id === id
                        ? { ...t, reply: reply || t.reply, status, updatedAt: new Date().toISOString() }
                        : t
                    ),
                  }));
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در ثبت پاسخ', 'warn');
                }
              }}
              onDeleteTicket={async (id) => {
                try {
                  await authFetch(`/api/admin/tickets/${encodeURIComponent(id)}`, {
                    method: 'DELETE',
                  });
                  setDashboard((prev) => ({
                    ...prev,
                    tickets: prev.tickets.filter((t) => t.id !== id),
                  }));
                  onToast('پیام حذف شد.');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطا در حذف پیام', 'warn');
                }
              }}
              onToast={onToast}
            />
          )}
        </>
      )}
    </div>
  );
}


function AnnouncementEditor({ onSave }: { onSave: (title: string, message: string, images: string[]) => Promise<boolean> }) {
  const [title,setTitle]=useState('');
  const [message,setMessage]=useState('');
  const [images,setImages]=useState<string[]>([]);
  const [saving,setSaving]=useState(false);
  const [imageError,setImageError]=useState('');
  const compressImage = (file: File) => new Promise<string>((resolve,reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('فقط فایل تصویری انتخاب کنید.')); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن تصویر انجام نشد.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('تصویر قابل خواندن نیست.'));
      img.onload = () => {
        const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('فشرده‌سازی تصویر در این دستگاه پشتیبانی نمی‌شود.')); return; }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL('image/webp', 0.72);
        if (data.length > 620000) { reject(new Error('حجم تصویر پس از فشرده‌سازی زیاد است؛ عکس دیگری انتخاب کنید.')); return; }
        resolve(data);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
  const chooseImages = async (files: FileList | null) => {
    if (!files?.length) return;
    setImageError('');
    const selected = Array.from(files).slice(0, Math.max(0, 6 - images.length));
    if (selected.length < files.length) setImageError('حداکثر ۶ عکس برای هر اطلاعیه می‌توانید انتخاب کنید.');
    try {
      const encoded = await Promise.all(selected.map(compressImage));
      setImages(current => [...current, ...encoded].slice(0, 6));
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'خطا در آماده‌سازی عکس.');
    }
  };
  return <form className="space-y-2" onSubmit={async(e)=>{e.preventDefault();if(!title.trim()||!message.trim()||saving)return;setSaving(true);const ok=await onSave(title.trim(),message.trim(),images);setSaving(false);if(ok){setTitle('');setMessage('');setImages([]);setImageError('');}}}>
    <input value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} placeholder="عنوان اطلاعیه" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-xs" />
    <textarea value={message} onChange={e=>setMessage(e.target.value)} maxLength={1200} rows={3} placeholder="متن اطلاعیه برای همه زائران" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-xs leading-6" />
    <div className="rounded-xl border border-dashed border-teal-300 dark:border-teal-800 p-3 space-y-2">
      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">عکس‌های اسلایدی (حداکثر ۶ عکس)</label>
      <input type="file" accept="image/*" multiple onChange={e=>{void chooseImages(e.target.files);e.currentTarget.value='';}} className="block w-full text-xs" />
      {images.length > 0 && <div className="grid grid-cols-3 gap-2">{images.map((src,i)=><div key={i} className="relative"><img src={src} alt={`پیش‌نمایش عکس ${i+1}`} className="w-full aspect-video object-cover rounded-lg" /><button type="button" onClick={()=>setImages(current=>current.filter((_,index)=>index!==i))} className="absolute top-1 left-1 rounded-full bg-rose-600 text-white w-6 h-6">×</button></div>)}</div>}
      <p className="text-[10px] text-slate-500">عکس‌ها به‌صورت خودکار فشرده می‌شوند و در اپ زائر هر ۴ ثانیه جابه‌جا می‌شوند.</p>
      {imageError && <p className="text-[11px] text-rose-600">{imageError}</p>}
    </div>
    <button disabled={saving||!title.trim()||!message.trim()} className="rounded-xl bg-teal-700 text-white px-4 py-2.5 text-xs font-black disabled:opacity-50">{saving?'در حال انتشار...':'انتشار اطلاعیه برای همه زائران'}</button>
  </form>;
}

const MOMENTS_ADMIN_API = momentsApiUrl('/api');
type ModeratedComment={id:string;text:string;status:'pending'|'approved'|'rejected';createdAt:string;authorName?:string};
type ModeratedMoment={id:string;name:string;place:string;text:string;image:string;reports:number;status:'pending'|'approved'|'rejected';createdAt:string;authorName?:string;comments?:ModeratedComment[]};
function MomentsModeration({token,onToast}:{token:string;onToast:(msg:string,tone?:'info'|'ok'|'warn')=>void}) {
 const [items,setItems]=useState<ModeratedMoment[]>([]);
 const [busy,setBusy]=useState(false);
 const load=useCallback(async()=>{
  setBusy(true);
  try{const r=await fetch(MOMENTS_ADMIN_API+'/admin/moments',{headers:{Authorization:'Bearer '+token},cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d?.error||'دریافت صف بررسی ناموفق بود.');setItems(Array.isArray(d.posts)?d.posts:[]);}
  catch(e){onToast(e instanceof Error?e.message:'خطا در دریافت لحظه‌ها','warn');}
  finally{setBusy(false);}
 },[token,onToast]);
 useEffect(()=>{void load();},[load]);
 const review=async(id:string,status:'approved'|'rejected')=>{
  try{const r=await fetch(MOMENTS_ADMIN_API+'/admin/moments/'+encodeURIComponent(id),{method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({status})});const d=await r.json();if(!r.ok)throw new Error(d?.error||'تغییر وضعیت انجام نشد.');setItems(Array.isArray(d.posts)?d.posts:items.map(x=>x.id===id?{...x,status}:x));onToast(status==='approved'?'لحظه تأیید و برای زائران منتشر شد.':'لحظه رد شد.','ok');}
  catch(e){onToast(e instanceof Error?e.message:'خطا در بررسی','warn');}
 };
 const remove=async(id:string)=>{
  if(!window.confirm('این لحظه و عکس آن برای همیشه حذف شود؟'))return;
  try{const r=await fetch(MOMENTS_ADMIN_API+'/admin/moments/'+encodeURIComponent(id),{method:'DELETE',headers:{Authorization:'Bearer '+token}});const d=await r.json();if(!r.ok)throw new Error(d?.error||'حذف انجام نشد.');setItems(v=>v.filter(x=>x.id!==id));onToast('لحظه و تصویر آن حذف شد.','ok');}
  catch(e){onToast(e instanceof Error?e.message:'خطا در حذف','warn');}
 };
 const reviewComment=async(postId:string,commentId:string,status:'approved'|'rejected')=>{
  try{const r=await fetch(MOMENTS_ADMIN_API+'/admin/moments/'+encodeURIComponent(postId)+'/comments/'+encodeURIComponent(commentId),{method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({status})});const d=await r.json();if(!r.ok)throw new Error(d?.error||'بررسی دیدگاه انجام نشد.');setItems(Array.isArray(d.posts)?d.posts:items);onToast(status==='approved'?'دیدگاه تأیید شد.':'دیدگاه رد شد.','ok');}
  catch(e){onToast(e instanceof Error?e.message:'خطا در بررسی دیدگاه','warn');}
 };
 const removeComment=async(postId:string,commentId:string)=>{
  if(!window.confirm('این دیدگاه حذف شود؟'))return;
  try{const r=await fetch(MOMENTS_ADMIN_API+'/admin/moments/'+encodeURIComponent(postId)+'/comments/'+encodeURIComponent(commentId),{method:'DELETE',headers:{Authorization:'Bearer '+token}});const d=await r.json();if(!r.ok)throw new Error(d?.error||'حذف دیدگاه انجام نشد.');setItems(v=>v.map(p=>p.id===postId?{...p,comments:(p.comments||[]).filter(c=>c.id!==commentId)}:p));onToast('دیدگاه حذف شد.','ok');}
  catch(e){onToast(e instanceof Error?e.message:'خطا در حذف دیدگاه','warn');}
 };
 const pendingComments=items.reduce((n,p)=>n+(p.comments||[]).filter(c=>c.status==='pending').length,0);
 return <section className="space-y-3 rounded-2xl border border-teal-200 bg-white p-4 dark:border-teal-900 dark:bg-slate-900">
  <div className="flex items-center justify-between gap-2"><div><h2 className="font-black text-sm">بررسی و مدیریت لحظه‌ها و دیدگاه‌ها</h2><p className="mt-1 text-xs text-slate-500">عکس‌ها، متن‌ها و دیدگاه‌ها تا تأیید مدیر منتشر نمی‌شوند. هویت زائر در این سامانه هنوز احراز نشده و نام واقعی نمایش داده نمی‌شود.</p><p className="mt-1 text-[11px] font-bold text-amber-700">دیدگاه‌های در انتظار بررسی: {pendingComments}</p></div><button type="button" onClick={()=>void load()} disabled={busy} className="rounded-xl border px-3 py-2 text-xs font-bold disabled:opacity-50">{busy?'در حال دریافت...':'بروزرسانی صف'}</button></div>
  {!items.length&&!busy&&<p className="rounded-xl bg-slate-50 p-5 text-center text-xs text-slate-500 dark:bg-slate-800">موردی برای بررسی وجود ندارد.</p>}
  <div className="space-y-3">{items.map(item=><article key={item.id} className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
   {item.image&&<img src={item.image} alt="عکس ارسالی برای بررسی" className="max-h-80 w-full bg-slate-100 object-contain"/>}
   <div className="space-y-2 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-xs">{item.place} · {new Date(item.createdAt).toLocaleString('fa-IR')}</strong><span className={'text-[11px] font-bold '+(item.status==='approved'?'text-emerald-600':item.status==='rejected'?'text-rose-600':'text-amber-600')}>{item.status==='approved'?'منتشرشده':item.status==='rejected'?'ردشده':'در انتظار بررسی'} · گزارش: {item.reports||0}</span></div>
    <p className="text-[11px] text-slate-500">{item.authorName||'نام زائر احراز نشده است'}</p><p className="whitespace-pre-wrap text-sm leading-7">{item.text}</p>
    <div className="flex flex-wrap gap-2">{item.status!=='approved'&&<button type="button" onClick={()=>void review(item.id,'approved')} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white">تأیید و انتشار</button>}{item.status==='pending'&&<button type="button" onClick={()=>void review(item.id,'rejected')} className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-bold text-amber-700">رد محتوا</button>}<button type="button" onClick={()=>void remove(item.id)} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-bold text-rose-700">حذف دائمی</button></div>
    {!!item.comments?.length&&<div className="mt-3 space-y-2 border-t pt-3 dark:border-slate-700"><h3 className="text-xs font-black">دیدگاه‌ها ({item.comments.length})</h3>{item.comments.map(c=><div key={c.id} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><div className="mb-1 flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] font-bold">{c.authorName||'زائر بدون احراز هویت'} · {new Date(c.createdAt).toLocaleString('fa-IR')}</span><span className={'text-[10px] font-bold '+(c.status==='approved'?'text-emerald-600':c.status==='rejected'?'text-rose-600':'text-amber-600')}>{c.status==='approved'?'منتشرشده':c.status==='rejected'?'ردشده':'در انتظار'}</span></div><p className="whitespace-pre-wrap text-xs leading-6">{c.text}</p><div className="mt-2 flex flex-wrap gap-2">{c.status!=='approved'&&<button type="button" onClick={()=>void reviewComment(item.id,c.id,'approved')} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white">تأیید دیدگاه</button>}{c.status==='pending'&&<button type="button" onClick={()=>void reviewComment(item.id,c.id,'rejected')} className="rounded-lg border border-amber-300 px-3 py-1.5 text-[11px] font-bold text-amber-700">رد دیدگاه</button>}<button type="button" onClick={()=>void removeComment(item.id,c.id)} className="rounded-lg border border-rose-300 px-3 py-1.5 text-[11px] font-bold text-rose-700">حذف دیدگاه</button></div></div>)}</div>}
   </div>
  </article>)}</div>
 </section>;
}
