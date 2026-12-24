import { useEffect, useState, useCallback, useRef } from 'react';
import {
  DEFAULT_HOTEL_INFO,
  DEFAULT_SOS_CONTACTS,
  IRAQ_CITIES,
} from '@/src/data/pilgrimageData';
import {
  calcShiaPrayerTimes,
  getTimeInTimeZone,
  playSoftAdhanChime,
} from '@/src/utils/prayerTimes';
import { OfflineIndicator } from '@/src/components/shared/OfflineIndicator';
import { apiUrl } from '@/src/utils/api';
import {
  AdminTab,
  AppWorkspace,
  FlightGroup,
  HotelCardInfo,
  MafatihItem,
  PilgrimTab,
  PlanItem,
  SosContacts,
  SupportTicket,
  ThemeMode,
} from '@/src/types/app';
import {
  readMyPersonalDossier,
  safeReadStorage,
  safeWriteStorage,
  wipeLegacyBulkSensitiveStores,
} from '@/src/utils/cryptoAndStorage';
import { AppShell } from '@/src/components/shared/AppShell';
import { ToastBanner, ToastItem } from '@/src/components/shared/Toast';
import { MafatihReaderModal } from '@/src/components/shared/MafatihReaderModal';
import { LostAndCompassModal } from '@/src/components/shared/LostAndCompassModal';
import { TravelKitModal } from '@/src/components/shared/TravelKitModal';
import { HomeDashboard } from '@/src/components/pilgrim/HomeDashboard';
import { PilgrimDossierView } from '@/src/components/pilgrim/PilgrimDossierView';
import { ZiyaratAndMafatihView } from '@/src/components/pilgrim/ZiyaratAndMafatihView';
import { CityMapsView } from '@/src/components/pilgrim/CityMapsView';
import { FlightsView } from '@/src/components/pilgrim/FlightsView';
import { TranslatorView } from '@/src/components/pilgrim/TranslatorView';
import { FxAndExpensesView } from '@/src/components/pilgrim/FxAndExpensesView';
import { GuidesAndSosView } from '@/src/components/pilgrim/GuidesAndSosView';
import { AdminSessionInfo, AdminWorkspace } from '@/src/components/admin/AdminWorkspace';

const MY_TICKET_IDS_KEY = 'sadra_my_ticket_ids_v1';

function computeAllowedAdminTabs(session: AdminSessionInfo | null): AdminTab[] | undefined {
  if (!session) return undefined;
  if (session.role === 'sadra_admin') {
    return ['overview', 'tafwij', 'pilgrims', 'insurance', 'managers', 'support'];
  }
  const tabs: AdminTab[] = [];
  if (session.permissions.includes('plans_view') || session.permissions.includes('plans_approve')) {
    tabs.push('overview');
  }
  if (session.permissions.includes('tafwij')) tabs.push('tafwij');
  if (session.permissions.includes('pilgrims_import')) tabs.push('pilgrims');
  if (session.permissions.includes('insurance_upload')) tabs.push('insurance');
  if (session.permissions.includes('support_desk')) tabs.push('support');
  return tabs;
}

function readWorkspaceFromHash(): AppWorkspace {
  if (typeof window === 'undefined') return 'pilgrim';
  return window.location.hash.replace(/^#/, '').startsWith('/admin') ? 'admin' : 'pilgrim';
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() =>
    safeReadStorage<ThemeMode>('sadra_theme', 'light')
  );
  const [installPromptEvent, setInstallPromptEvent] = useState<any>(null);
  const [installHelpDismissed, setInstallHelpDismissed] = useState(false);
  const [isAppInstalled, setIsAppInstalled] = useState(false);
  const [workspace, setWorkspaceState] = useState<AppWorkspace>(() => readWorkspaceFromHash());
  const setWorkspace = useCallback((next: AppWorkspace) => {
    setWorkspaceState(next);
    if (typeof window !== 'undefined') {
      window.location.hash = next === 'admin' ? '#/admin' : '#/';
    }
  }, []);

  useEffect(() => {
    const onHash = () => setWorkspaceState(readWorkspaceFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    if (standalone) setIsAppInstalled(true);
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPromptEvent(event as Event & {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
      });
    };
    const onInstalled = () => {
      setIsAppInstalled(true);
      setInstallPromptEvent(null);
      setInstallHelpDismissed(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);
  const [pilgrimTab, setPilgrimTab] = useState<PilgrimTab>('home');
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [adminSession, setAdminSession] = useState<AdminSessionInfo | null>(null);

  const [toast, setToast] = useState<ToastItem | null>(null);
  const showToast = useCallback((message: string, tone: 'info' | 'ok' | 'warn' = 'info') => {
    const id = Date.now();
    setToast({ id, message, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  // Modals
  const [activeMafatih, setActiveMafatih] = useState<MafatihItem | null>(null);
  const [lostModalOpen, setLostModalOpen] = useState(false);
  const [lostModalTab, setLostModalTab] = useState<'card' | 'compass'>('card');
  const [travelKitOpen, setTravelKitOpen] = useState(false);

  // Pilgrim-owned device preferences & single-pilgrim group context
  const [favorites, setFavorites] = useState<string[]>(() =>
    safeReadStorage<string[]>('sadra_mafatih_favs', [])
  );
  const [hotelInfo, setHotelInfo] = useState<HotelCardInfo>(() =>
    safeReadStorage<HotelCardInfo>('sadra_hotel', DEFAULT_HOTEL_INFO)
  );
  const [sosContacts, setSosContacts] = useState<SosContacts>(() =>
    safeReadStorage<SosContacts>('sadra_sos_contacts', DEFAULT_SOS_CONTACTS)
  );
  const [flightGroup, setFlightGroup] = useState<FlightGroup | null>(() =>
    safeReadStorage<FlightGroup | null>('sadra_flight_group_v1', null)
  );
  const [activeGroupNumber, setActiveGroupNumber] = useState<string>(
    () => readMyPersonalDossier()?.groupNumber || ''
  );

  // Server-backed public approved plans (scoped to activeGroupNumber) & pilgrim's own tickets
  const [approvedPlans, setApprovedPlans] = useState<PlanItem[]>([]);
  const [myTicketIds, setMyTicketIds] = useState<string[]>(() =>
    safeReadStorage<string[]>(MY_TICKET_IDS_KEY, [])
  );
  const [myTickets, setMyTickets] = useState<SupportTicket[]>([]);

  const fetchPublicPlans = useCallback(async (groupNum: string) => {
    try {
      const qs = groupNum ? `?groupNumber=${encodeURIComponent(groupNum)}` : '';
      const res = await fetch(apiUrl(`/api/public/plans${qs}`));
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.plans)) {
        setApprovedPlans(data.plans);
      }
    } catch {
      // ignore offline plan fetch error
    }
  }, []);

  const fetchMyTickets = useCallback(async (ids: string[]) => {
    if (!ids.length) {
      setMyTickets([]);
      return;
    }
    try {
      const res = await fetch(apiUrl('/api/tickets/mine'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.tickets)) {
        setMyTickets(data.tickets);
      }
    } catch {
      // ignore offline ticket fetch error
    }
  }, []);

  // Clean up any legacy bulk databases on first mount
  useEffect(() => {
    wipeLegacyBulkSensitiveStores();
  }, []);

  useEffect(() => {
    fetchPublicPlans(activeGroupNumber);
  }, [activeGroupNumber, fetchPublicPlans]);

  useEffect(() => {
    fetchMyTickets(myTicketIds);
  }, [myTicketIds, fetchMyTickets]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('sadra_theme', theme);
    } catch {
      // ignore storage error
    }
  }, [theme]);

  // Background Adhan & Daily Reminder Scheduler
  const firedAlertsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const checkTimers = () => {
      const iraqNow = getTimeInTimeZone('Asia/Baghdad');
      const iraqHHMM = `${String(iraqNow.hh).padStart(2, '0')}:${String(iraqNow.mm).padStart(2, '0')}`;
      const iraqDayKey = new Date().toISOString().slice(0, 10);

      const adhanPrefs = safeReadStorage<{
        enabled?: boolean;
        fajr?: boolean;
        dhuhr?: boolean;
        maghrib?: boolean;
        cityId?: 'najaf' | 'karbala' | 'kazemain' | 'samarra';
      }>('sadra_adhan_prefs_v1', {});

      if (adhanPrefs.enabled) {
        const city = IRAQ_CITIES[adhanPrefs.cityId || 'karbala'] || IRAQ_CITIES.karbala;
        const pt = calcShiaPrayerTimes(city.lat, city.lon);
        const triggers: { enabled?: boolean; time: string; label: string }[] = [
          { enabled: adhanPrefs.fajr, time: pt.fajr, label: 'اذان صبح' },
          { enabled: adhanPrefs.dhuhr, time: pt.dhuhr, label: 'اذان ظهر' },
          { enabled: adhanPrefs.maghrib, time: pt.maghrib, label: 'اذان مغرب' },
        ];
        for (const trig of triggers) {
          if (!trig.enabled) continue;
          const fireKey = `adhan-${iraqDayKey}-${city.id}-${trig.label}-${iraqHHMM}`;
          if (trig.time === iraqHHMM && !firedAlertsRef.current.has(fireKey)) {
            firedAlertsRef.current.add(fireKey);
            playSoftAdhanChime();
            const msg = `وقت ${trig.label} به افق ${city.shortName} فرا رسید.`;
            showToast(msg, 'info');
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification('یادآور اوقات شرعی · صدرا همسفر', { body: msg });
            }
          }
        }
      }

      const tehranNow = getTimeInTimeZone('Asia/Tehran');
      const tehranHHMM = `${String(tehranNow.hh).padStart(2, '0')}:${String(tehranNow.mm).padStart(2, '0')}`;
      const remPrefs = safeReadStorage<{ enabled?: boolean; time?: string }>(
        'sadra_daily_reminder',
        {}
      );
      if (remPrefs.enabled && remPrefs.time === tehranHHMM) {
        const remKey = `daily-${iraqDayKey}-${tehranHHMM}`;
        if (!firedAlertsRef.current.has(remKey)) {
          firedAlertsRef.current.add(remKey);
          const msg = 'یادآور روزانه: وقت قرائت ذکر امروز و بررسی اعمال زیارتی است.';
          showToast(msg, 'ok');
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('همراه روزانه زائر · صدرا همسفر', { body: msg });
          }
        }
      }
    };

    const id = setInterval(checkTimers, 25000);
    return () => clearInterval(id);
  }, [showToast]);

  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id)
      ? favorites.filter((x) => x !== id)
      : [...favorites, id];
    setFavorites(next);
    safeWriteStorage('sadra_mafatih_favs', next);
  };

  const handleSaveHotelInfo = (info: HotelCardInfo) => {
    setHotelInfo(info);
    safeWriteStorage('sadra_hotel', info);
  };

  const handleSaveSos = (s: SosContacts) => {
    setSosContacts(s);
    safeWriteStorage('sadra_sos_contacts', s);
  };

  const handleSaveFlightGroup = (fg: FlightGroup | null) => {
    setFlightGroup(fg);
    if (fg) safeWriteStorage('sadra_flight_group_v1', fg);
    else localStorage.removeItem('sadra_flight_group_v1');
  };

  const handleSubmitTicket = async (
    t: Omit<SupportTicket, 'id' | 'status' | 'createdAt' | 'updatedAt'>
  ) => {
    try {
      const res = await fetch(apiUrl('/api/tickets'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(t),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ticket) {
        showToast(data?.error || 'خطا در ارسال پیام پشتیبانی.', 'warn');
        return;
      }
      const created = data.ticket as SupportTicket;
      const nextIds = [created.id, ...myTicketIds].slice(0, 50);
      setMyTicketIds(nextIds);
      safeWriteStorage(MY_TICKET_IDS_KEY, nextIds);
      setMyTickets((prev) => [created, ...prev]);
      showToast('پیام شما ثبت شد و به مدیر گروه مربوطه ارسال گردید.', 'ok');
    } catch {
      showToast('ارتباط با سرور برای ارسال پیام برقرار نشد.', 'warn');
    }
  };

  const handleInstallApp = async () => {
    if (!installPromptEvent) {
      const ua = navigator.userAgent || '';
      const instructions = /iPhone|iPad|iPod/i.test(ua)
        ? 'در iPhone یا iPad: صفحه را در Safari باز کنید، دکمه اشتراک‌گذاری را بزنید و «Add to Home Screen / افزودن به صفحه اصلی» را انتخاب کنید.'
        : /Android/i.test(ua)
          ? 'در Android: صفحه را در Chrome یا Samsung Internet باز کنید؛ از منوی سه‌نقطه گزینه «Install app / نصب برنامه» یا «Add to Home screen / افزودن به صفحه اصلی» را انتخاب کنید. اگر این گزینه را نمی‌بینید، ابتدا صفحه را در مرورگر اصلی باز کنید، نه مرورگر داخل برنامه‌ها.'
          : 'در رایانه: در Chrome یا Edge از منوی مرورگر گزینه Install page as app / نصب این صفحه به‌عنوان برنامه را انتخاب کنید.';
      window.alert(instructions);
      return;
    }
    try {
      await installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice;
      setInstallPromptEvent(null);
      if (choice.outcome === 'accepted') {
        setIsAppInstalled(true);
        setInstallHelpDismissed(true);
        showToast('درخواست نصب تأیید شد.', 'ok');
      } else {
        showToast('نصب تأیید نشد. می‌توانید از راهنمای نصب استفاده کنید.', 'info');
      }
    } catch {
      setInstallPromptEvent(null);
      showToast('مرورگر نصب مستقیم را نپذیرفت؛ راهنمای نصب را باز کنید.', 'warn');
    }
  };

  const handleOpenChrome = () => {
    const url = window.location.href.split('#')[0];
    const intentUrl = `intent://${window.location.host}${window.location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
    window.location.href = intentUrl;
  };

  return (
    <>
      {!isAppInstalled && !installHelpDismissed && (
        <div className="fixed bottom-3 inset-x-3 z-[100] mx-auto max-w-lg rounded-2xl border border-teal-200 dark:border-teal-800 bg-white dark:bg-slate-900 shadow-xl p-3" dir="rtl">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-black text-slate-900 dark:text-white">نصب برنامه صدرا روی گوشی</div>
              <p className="mt-1 text-[11px] leading-5 text-slate-600 dark:text-slate-300">
                {installPromptEvent
                  ? 'مرورگر شما نصب مستقیم را پشتیبانی می‌کند؛ دکمه نصب را بزنید.'
                  : 'در بعضی مرورگرها نصب مستقیم در دسترس نیست. راهنمای نصب را ببینید یا صفحه را در Chrome باز کنید.'}
              </p>
            </div>
            <button type="button" aria-label="بستن راهنمای نصب" onClick={() => setInstallHelpDismissed(true)} className="shrink-0 rounded-lg px-2 py-1 text-slate-500">×</button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={handleInstallApp} className="rounded-xl bg-teal-700 px-3 py-2 text-xs font-black text-white">
              {installPromptEvent ? 'نصب برنامه' : 'راهنمای نصب'}
            </button>
            {/Android/i.test(navigator.userAgent) && (
              <button type="button" onClick={handleOpenChrome} className="rounded-xl border border-teal-700 px-3 py-2 text-xs font-bold text-teal-800 dark:text-teal-300">
                باز کردن در Chrome
              </button>
            )}
          </div>
        </div>
      )}
      <AppShell
        workspace={workspace}
        onWorkspaceChange={setWorkspace}
        pilgrimTab={pilgrimTab}
        onPilgrimTabChange={setPilgrimTab}
        adminTab={adminTab}
        onAdminTabChange={setAdminTab}
        allowedAdminTabs={computeAllowedAdminTabs(adminSession)}
        adminAuthenticated={Boolean(adminSession && !adminSession.mustChangePassword)}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onOpenLostCard={() => {
          setLostModalTab('card');
          setLostModalOpen(true);
        }}
      >
        {workspace === 'pilgrim' ? (
          <>
            {pilgrimTab === 'home' && (
              <HomeDashboard
                hotelInfo={hotelInfo}
                flightGroup={flightGroup}
                approvedPlans={approvedPlans}
                onNavigate={setPilgrimTab}
                onOpenLostCard={(tab) => {
                  setLostModalTab(tab);
                  setLostModalOpen(true);
                }}
                onOpenTravelKit={() => setTravelKitOpen(true)}
                onToast={showToast}
              />
            )}
            {pilgrimTab === 'pilgrim' && (
              <PilgrimDossierView
                onLookupSuccess={({ groupNumber, approvedPlans: plansFromLookup }) => {
                  setActiveGroupNumber(groupNumber);
                  if (plansFromLookup) setApprovedPlans(plansFromLookup);
                }}
                onClearPersonalCache={() => {
                  setActiveGroupNumber('');
                }}
                onToast={showToast}
              />
            )}
            {pilgrimTab === 'iraq' && (
              <ZiyaratAndMafatihView
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                onOpenMafatih={setActiveMafatih}
              />
            )}
            {pilgrimTab === 'maps' && <CityMapsView />}
            {pilgrimTab === 'flights' && (
              <FlightsView
                flightGroup={flightGroup}
                onSaveFlightGroup={handleSaveFlightGroup}
                onToast={showToast}
              />
            )}
            {pilgrimTab === 'translate' && <TranslatorView onToast={showToast} />}
            {pilgrimTab === 'fx' && <FxAndExpensesView onToast={showToast} />}
            {(pilgrimTab === 'guides' || pilgrimTab === 'sos') && (
              <GuidesAndSosView
                mode={pilgrimTab}
                activeGroupNumber={activeGroupNumber}
                sosContacts={sosContacts}
                tickets={myTickets}
                onSaveSosContacts={handleSaveSos}
                onSubmitTicket={handleSubmitTicket}
                onToast={showToast}
              />
            )}
          </>
        ) : (
          <AdminWorkspace
            activeTab={adminTab}
            onSelectTab={setAdminTab}
            onSessionChange={setAdminSession}
            onPlansChanged={() => fetchPublicPlans(activeGroupNumber)}
            onToast={showToast}
          />
        )}
      </AppShell>

      <MafatihReaderModal
        item={activeMafatih}
        isFavorite={activeMafatih ? favorites.includes(activeMafatih.id) : false}
        onToggleFavorite={toggleFavorite}
        onClose={() => setActiveMafatih(null)}
      />

      <LostAndCompassModal
        open={lostModalOpen}
        initialTab={lostModalTab}
        hotelInfo={hotelInfo}
        onSaveHotelInfo={handleSaveHotelInfo}
        onClose={() => setLostModalOpen(false)}
        onToast={showToast}
      />

      <TravelKitModal
        open={travelKitOpen}
        onClose={() => setTravelKitOpen(false)}
      />

      <ToastBanner toast={toast} />
      <OfflineIndicator />
    </>
  );
}
