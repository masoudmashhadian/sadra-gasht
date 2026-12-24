import { ReactNode, useState, useEffect } from 'react';
import {
  Home,
  BookOpen,
  MapPin,
  Plane,
  Languages,
  Wallet,
  Compass,
  FileBadge2,
  ShieldAlert,
  LayoutDashboard,
  Building2,
  Users,
  BadgeCheck,
  UserCog,
  Headset,
  Sun,
  Moon,
  Grid2x2,
  X,
} from 'lucide-react';
import { AdminTab, AppWorkspace, PilgrimTab, ThemeMode } from '@/src/types/app';
import { getTodayJalali, JALALI_MONTHS, toFaDigits } from '@/src/utils/jalali';
import { getTimeInTimeZone } from '@/src/utils/prayerTimes';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  workspace: AppWorkspace;
  onWorkspaceChange: (w: AppWorkspace) => void;
  pilgrimTab: PilgrimTab;
  onPilgrimTabChange: (t: PilgrimTab) => void;
  adminTab: AdminTab;
  onAdminTabChange: (t: AdminTab) => void;
  allowedAdminTabs?: AdminTab[];
  adminAuthenticated?: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenLostCard: () => void;
  children: ReactNode;
}

const PILGRIM_NAV: { id: PilgrimTab; label: string; icon: typeof Home; group: 'primary' | 'tools' }[] = [
  { id: 'home', label: 'خانه', icon: Home, group: 'primary' },
  { id: 'pilgrim', label: 'پرونده و بیمه من', icon: FileBadge2, group: 'primary' },
  { id: 'iraq', label: 'اعمال و مفاتیح', icon: BookOpen, group: 'primary' },
  { id: 'maps', label: 'نقشه اماکن', icon: MapPin, group: 'primary' },
  { id: 'flights', label: 'پرواز من', icon: Plane, group: 'primary' },
  { id: 'translate', label: 'مترجم عراقی', icon: Languages, group: 'tools' },
  { id: 'fx', label: 'ارز و مخارج', icon: Wallet, group: 'tools' },
  { id: 'guides', label: 'راهنمای سفر', icon: Compass, group: 'tools' },
  { id: 'sos', label: 'پشتیبانی و اضطراری', icon: ShieldAlert, group: 'tools' },
];

const ADMIN_NAV: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'برنامه اعزام‌ها', icon: LayoutDashboard },
  { id: 'tafwij', label: 'تفویج و نقشه هتل', icon: Building2 },
  { id: 'pilgrims', label: 'فهرست زائران', icon: Users },
  { id: 'insurance', label: 'کارت‌های بیمه', icon: BadgeCheck },
  { id: 'managers', label: 'رمزها و سطح دسترسی', icon: UserCog },
  { id: 'support', label: 'پیام‌ها و پشتیبانی', icon: Headset },
];

export function AppShell({
  workspace,
  onWorkspaceChange,
  pilgrimTab,
  onPilgrimTabChange,
  adminTab,
  onAdminTabChange,
  allowedAdminTabs,
  adminAuthenticated = false,
  theme,
  onToggleTheme,
  onOpenLostCard,
  children,
}: AppShellProps) {
  const visibleAdminNav = allowedAdminTabs
    ? ADMIN_NAV.filter((n) => allowedAdminTabs.includes(n.id))
    : ADMIN_NAV;
  const showNav = workspace === 'pilgrim' || adminAuthenticated;
  const [moreOpen, setMoreOpen] = useState(false);
  const [showUpdateNotice, setShowUpdateNotice] = useState(false);

  useEffect(() => {
    try {
      setShowUpdateNotice(localStorage.getItem('sadra_seen_app_version') !== '1.0.5');
    } catch {
      setShowUpdateNotice(true);
    }
  }, []);

  const dismissUpdateNotice = () => {
    try {
      localStorage.setItem('sadra_seen_app_version', '1.0.5');
    } catch {
      // The notice can still be dismissed for this session when storage is unavailable.
    }
    setShowUpdateNotice(false);
  };
  const [iraqClock, setIraqClock] = useState(() => getTimeInTimeZone('Asia/Baghdad').formatted);

  useEffect(() => {
    const id = setInterval(() => {
      setIraqClock(getTimeInTimeZone('Asia/Baghdad').formatted);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const jToday = getTodayJalali();
  const todayLabel = `${toFaDigits(jToday.jd)} ${JALALI_MONTHS[jToday.jm - 1]} ${toFaDigits(jToday.jy)}`;

  return (
    <div lang="fa" dir="rtl" className={`min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${workspace === 'admin' ? 'admin-workspace' : ''}`}>
      {showUpdateNotice && (
        <section
          lang="fa"
          dir="rtl"
          role="status"
          aria-live="polite"
          className="no-print mx-3 mt-3 sm:mx-6 rounded-2xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-sm font-black text-teal-900 dark:text-teal-100">نسخه جدید همیار سفر صدرا گشت گیتی به‌روزرسانی شد.</p>
            <p className="mt-1 text-xs text-teal-800 dark:text-teal-200">نسخه ۱.۰.۵ · یکپارچه‌سازی فونت فارسی در پنل مدیریت، فرم‌ها و پنجره‌ها</p>
          </div>
          <button
            type="button"
            onClick={dismissUpdateNotice}
            className="shrink-0 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-800"
          >
            متوجه شدم
          </button>
        </section>
      )}

      {/* Sticky Single-Row Top Bar (56px) */}
      <header className="no-print sticky top-0 z-40 h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
            alt="همیار سفر با صدرا گشت"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl shrink-0 border border-teal-700/20"
          />
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-black truncate leading-tight">
              <span className="sm:hidden">همیار سفر با صدرا گشت</span>
              <span className="hidden sm:inline">همیار سفر با صدرا گشت</span>
            </h1>
            <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {todayLabel} · عراق {toFaDigits(iraqClock.slice(0, 5))}
            </p>
          </div>
        </div>

        {/* Subtle contextual link instead of side-by-side mode switcher */}
        {workspace === 'admin' ? (
          <button
            type="button"
            onClick={() => onWorkspaceChange('pilgrim')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
          >
            بازگشت به صفحه زائر
          </button>
        ) : null}

        <div className="flex items-center gap-1.5 shrink-0">
          {workspace === 'pilgrim' && (
            <button
              type="button"
              onClick={onOpenLostCard}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold transition"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              گم شده‌ام / قبله
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="تغییر تم روشن یا تیره"
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 grid place-items-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Layout: Desktop RTL Sidebar + Fluid Content */}
      <div className="flex-1 w-full max-w-7xl mx-auto flex">
        {showNav && (
        <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 shrink-0 border-l border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 p-3.5 gap-4">
          {workspace === 'pilgrim' ? (
            <>
              <div className="space-y-1">
                <div className="px-2.5 py-1 text-[11px] font-bold text-slate-400">سفر و زیارت</div>
                {PILGRIM_NAV.filter((n) => n.group === 'primary').map((item) => {
                  const Icon = item.icon;
                  const active = pilgrimTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onPilgrimTabChange(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold transition ${
                        active
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <div className="px-2.5 py-1 text-[11px] font-bold text-slate-400">ابزارهای سفر</div>
                {PILGRIM_NAV.filter((n) => n.group === 'tools').map((item) => {
                  const Icon = item.icon;
                  const active = pilgrimTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onPilgrimTabChange(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold transition ${
                        active
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-1">
              <div className="px-2.5 py-1 text-[11px] font-bold text-slate-400">مدیریت عملیات و کاروان</div>
              {visibleAdminNav.map((item) => {
                const Icon = item.icon;
                const active = adminTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onAdminTabChange(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold transition ${
                      active
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 space-y-2">
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">پشتیبانی ۲۴ ساعته</div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              پاسخگویی سریع صدرا گشت گیتی در طول سفر عتبات
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <a
                href="tel:02174405"
                className="text-center py-1.5 rounded-lg bg-emerald-700 text-white text-[11px] font-bold font-mono-num"
              >
                021-74405
              </a>
              <a
                href="https://ble.ir/sadra724bot"
                target="_blank"
                rel="noopener noreferrer"
                className="text-center py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold"
              >
                بازوی بله
              </a>
            </div>
          </div>
        </aside>
        )}

        {/* Main Scrollable Content Area */}
        <main className={`flex-1 min-w-0 p-3 sm:p-6 ${showNav ? 'pb-24 lg:pb-10' : 'pb-10'}`}>
          <div className="no-print mb-4 rounded-2xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/30 p-3 sm:p-4">
            <div className="mb-2 text-center text-sm font-black text-teal-900 dark:text-teal-100">همیار سفر را روی گوشی خود نصب کنید</div>
            <PWAInstallButton variant="banner" />
            <p className="mt-2 text-center text-[11px] leading-5 text-teal-800 dark:text-teal-200">قابل افزودن به صفحه اصلی آیفون و اندروید</p>
          </div>
          {children}
          {workspace === 'pilgrim' && (
            <div className="no-print mt-10 pt-4 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
              <span>همیار سفر صدرا گشت گیتی · نسخه ۱.۰.۵</span>
              <button
                type="button"
                onClick={() => onWorkspaceChange('admin')}
                className="text-slate-400/80 hover:text-teal-700 dark:hover:text-teal-400 transition underline-offset-4 hover:underline"
              >
                ورود مدیران
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (5 clean destinations) */}
      {showNav && (
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 px-1 pb-[env(safe-area-inset-bottom)]">
        {workspace === 'pilgrim' ? (
          <>
            {(
              [
                { id: 'home', label: 'خانه', icon: Home },
                { id: 'iraq', label: 'اعمال', icon: BookOpen },
                { id: 'maps', label: 'نقشه', icon: MapPin },
                { id: 'flights', label: 'پرواز', icon: Plane },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = pilgrimTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onPilgrimTabChange(item.id);
                    setMoreOpen(false);
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
                    active ? 'text-teal-700 dark:text-teal-300' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
                moreOpen || ['pilgrim', 'translate', 'fx', 'guides', 'sos'].includes(pilgrimTab)
                  ? 'text-teal-700 dark:text-teal-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Grid2x2 className="w-5 h-5" />
              <span>ابزارها</span>
            </button>
          </>
        ) : (
          visibleAdminNav.slice(0, 4)
            .map((item) => {
              const Icon = item.icon;
              const active = adminTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onAdminTabChange(item.id);
                    setMoreOpen(false);
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                    active ? 'text-teal-700 dark:text-teal-300' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="truncate max-w-[60px]">{item.label.split(' ')[0]}</span>
                </button>
              );
            })
            .concat(
              <button
                key="admin-more"
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                  moreOpen || adminTab === 'managers' || adminTab === 'support'
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Grid2x2 className="w-5 h-5" />
                <span>بیشتر</span>
              </button>
            )
        )}
      </nav>
      )}

      {/* Mobile More Sheet */}
      {moreOpen && (
        <div
          className="no-print lg:hidden fixed inset-0 z-50 bg-slate-950/60 flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="w-full bg-white dark:bg-slate-900 rounded-t-2xl border-t border-slate-200 dark:border-slate-800 p-4 space-y-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black">
                {workspace === 'pilgrim' ? 'ابزارها و بخش‌های دیگر' : 'بخش‌های پنل مدیریت'}
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 grid place-items-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {workspace === 'pilgrim' ? (
                <>
                  {PILGRIM_NAV.filter((n) => n.group === 'tools' || n.id === 'pilgrim').map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onPilgrimTabChange(item.id);
                          setMoreOpen(false);
                        }}
                        className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-extrabold text-right"
                      >
                        <Icon className="w-4 h-4 text-teal-600 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenLostCard();
                    }}
                    className="flex items-center gap-2.5 p-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-xs font-extrabold text-rose-700 dark:text-rose-300"
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>کارت گمشدگان و قبله</span>
                  </button>
                </>
              ) : (
                visibleAdminNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onAdminTabChange(item.id);
                        setMoreOpen(false);
                      }}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-extrabold text-right"
                    >
                      <Icon className="w-4 h-4 text-teal-600 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
