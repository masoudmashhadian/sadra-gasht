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
import { apiUrl, announcementsApiUrl } from '@/src/utils/api';
import {
  AdminTab,
  AppWorkspace,
  FlightGroup,
  HotelCardInfo,
  MafatihItem,
  PilgrimTab,
  PlanItem,
  StoredAnnouncement,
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
import { AppUpdateButton } from '@/src/components/shared/AppUpdateButton';
import { ToastBanner, ToastItem } from '@/src/components/shared/Toast';
import { MafatihReaderModal } from '@/src/components/shared/MafatihReaderModal';
import { LostAndCompassModal } from '@/src/components/shared/LostAndCompassModal';
import { TravelKitModal } from '@/src/components/shared/TravelKitModal';
import { HomeDashboard } from '@/src/components/pilgrim/HomeDashboard';
import { WalletView } from '@/src/components/pilgrim/WalletView';
import { RegistrationView } from '@/src/components/pilgrim/RegistrationView';
import { MomentsView } from '@/src/components/pilgrim/MomentsView';
import { PilgrimDossierView } from '@/src/components/pilgrim/PilgrimDossierView';
import { ZiyaratAndMafatihView } from '@/src/components/pilgrim/ZiyaratAndMafatihView';
import { CityMapsView } from '@/src/components/pilgrim/CityMapsView';
import { FlightsView } from '@/src/components/pilgrim/FlightsView';
import { TranslatorView } from '@/src/components/pilgrim/TranslatorView';
import { FxAndExpensesView } from '@/src/components/pilgrim/FxAndExpensesView';
import { GuidesAndSosView } from '@/src/components/pilgrim/GuidesAndSosView';
import { AdminSessionInfo, AdminWorkspace } from '@/src/components/admin/AdminWorkspace';
import { VoiceAssistant } from '@/src/components/pilgrim/VoiceAssistant';
import { MAFATIH_DATA } from '@/src/data/mafatihData';

const MY_TICKET_IDS_KEY = 'sadra_my_ticket_ids_v1';

function computeAllowedAdminTabs(session: AdminSessionInfo | null): AdminTab[] | undefined {
  if (!session) return undefined;
  if (session.role === 'sadra_admin') {
    return ['overview', 'tafwij', 'pilgrims', 'insurance', 'managers', 'support', 'announcements', 'stories', 'moments', 'walletGifts'];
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

  const [pilgrimTab, setPilgrimTab] = useState<PilgrimTab>('home');

  const handleVoiceCommand = useCallback((spoken: string): string => {
    const command = spoken.normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200f]/g, ' ').replace(/[،؛,.!?؟]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    const spokenAscii = command.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));
    const travelCities = ['مشهد','قم','کربلا','نجف','کاظمین','سامرا','مکه','مدینه','کیش','قشم'];
    const travelCity = travelCities.find(city => spokenAscii.includes(city));
    if (travelCity && (spokenAscii.includes('تور') || spokenAscii.includes('سفر') || spokenAscii.includes('برم') || spokenAscii.includes('برو'))) {
      const months = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
      const dateMatch = spokenAscii.match(/(\d{1,2})\s*(فروردین|اردیبهشت|خرداد|تیر|مرداد|شهریور|مهر|آبان|آذر|دی|بهمن|اسفند)/);
      const dateSuffix = dateMatch ? '/' + String(months.indexOf(dateMatch[2]) + 1).padStart(2, '0') + '/' + String(Number(dateMatch[1])).padStart(2, '0') : undefined;
      setPilgrimTab('home');
      window.setTimeout(() => window.dispatchEvent(new CustomEvent('sadra-plan-voice-search', { detail: { city: travelCity, dateSuffix } })), 350);
      return 'برنامه‌های تأییدشده مقصد ' + travelCity + (dateMatch ? ' برای تاریخ گفته‌شده' : '') + ' را بررسی می‌کنم.';
    }
    const registrationProvinces = ['آذربایجان شرقی','آذربایجان غربی','اردبیل','اصفهان','البرز','ایلام','بوشهر','تهران','چهارمحال و بختیاری','خراسان جنوبی','خراسان رضوی','خراسان شمالی','خوزستان','زنجان','سمنان','سیستان و بلوچستان','فارس','قزوین','قم','کردستان','کرمان','کرمانشاه','کهگیلویه و بویراحمد','گلستان','گیلان','لرستان','مازندران','مرکزی','هرمزگان','همدان','یزد'];
    const hasProvince = registrationProvinces.some((name) => command.includes(name));
    const hasTravelDates = /\d/.test(command) || ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند','فردا','پس فردا'].some((word) => command.includes(word));
    if ((command.includes('استان') && (hasProvince || hasTravelDates)) || (hasProvince && hasTravelDates) || command.includes('جستجوی سفر')) {
      setPilgrimTab('registration');
      window.setTimeout(() => window.dispatchEvent(new CustomEvent('sadra-registration-voice', { detail: { spoken } })), 350);
      return 'اطلاعات سفر را از روی صدایتان وارد می‌کنم و جستجو را انجام می‌دهم.';
    }
    if (command.includes('چک لیست') || command.includes('چکلیست') || command.includes('وسایل ضروری')) {
      setTravelKitOpen(true);
      return 'چک‌لیست وسایل ضروری سفر را باز کردم.';
    }
    if ((command.includes('ارز') || command.includes('عرض')) && command.includes('مسافرتی')) {
      setPilgrimTab('guides');
      window.setTimeout(() => document.getElementById('sadra-travel-currency')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350);
      return 'بخش ارز مسافرتی را باز کردم.';
    }
    if (command.includes('عوارض') || command.includes('عوارض خروج')) {
      setPilgrimTab('guides');
      window.setTimeout(() => document.getElementById('sadra-exit-tax')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350);
      return 'بخش محاسبه و پرداخت عوارض خروج از کشور را باز کردم.';
    }
    if (command.includes('صلوات') || command.includes('تسبیحات')) {
      const mode = command.includes('زهرا') ? 'zahra' : 'salawat';
      setPilgrimTab('home');
      window.setTimeout(() => window.dispatchEvent(new CustomEvent('sadra-voice-tasbih', { detail: mode })), 180);
      return mode === 'zahra' ? 'تسبیحات حضرت زهرا را باز کردم.' : 'صلوات‌شمار را باز کردم.';
    }
    let ziyarat = null as (typeof MAFATIH_DATA)[number] | null;
    if (command.includes('زیارت عاشورا') || command.includes('عاشورا')) ziyarat = MAFATIH_DATA.find((item) => item.id === 'ashura') || null;
    else if (command.includes('زیارت وارث') || command.includes('وارث')) ziyarat = MAFATIH_DATA.find((item) => item.id === 'waarith') || null;
    else if (command.includes('زیارت عباس') || command.includes('ابوالفضل')) ziyarat = MAFATIH_DATA.find((item) => item.id === 'abbas') || null;
    if (ziyarat) { setPilgrimTab('iraq'); setActiveMafatih(ziyarat); return ziyarat.title + ' را باز کردم.'; }
    if (command.includes('قبله') || command.includes('قطب نما')) { setLostModalTab('compass'); setLostModalOpen(true); return 'قبله‌نما را باز کردم.'; }
    if (command.includes('گم') || command.includes('کارت هتل')) { setLostModalTab('card'); setLostModalOpen(true); return 'کارت اطلاعات هتل و گمشدگان را باز کردم.'; }
    const routes: { words: string[]; tab: PilgrimTab; reply: string }[] = [
      { words: ['ثبت نام', 'ثبت‌نام', 'نام نویسی'], tab: 'registration', reply: 'بخش ثبت‌نام سفر را باز کردم.' },
      { words: ['خانه', 'صفحه اصلی'], tab: 'home', reply: 'صفحه اصلی را باز کردم.' },
      { words: ['پرونده', 'بیمه'], tab: 'pilgrim', reply: 'پرونده و بیمه شما را باز کردم.' },
      { words: ['اعمال', 'مفاتیح'], tab: 'iraq', reply: 'بخش اعمال و مفاتیح را باز کردم.' },
      { words: ['نقشه', 'حرم'], tab: 'maps', reply: 'نقشه اماکن زیارتی را باز کردم.' },
      { words: ['پرواز'], tab: 'flights', reply: 'بخش پرواز را باز کردم.' },
      { words: ['مترجم', 'ترجمه'], tab: 'translate', reply: 'مترجم عراقی را باز کردم.' },
      { words: ['ارز', 'مخارج', 'هزینه'], tab: 'fx', reply: 'بخش ارز و مخارج را باز کردم.' },
      { words: ['راهنما', 'مدیر کاروان'], tab: 'guides', reply: 'راهنمای سفر را باز کردم.' },
      { words: ['پشتیبانی', 'اضطراری', 'کمک'], tab: 'sos', reply: 'بخش پشتیبانی و تماس اضطراری را باز کردم.' },
    ];
    const route = routes.find((item) => item.words.some((word) => command.includes(word)));
    if (route) { setPilgrimTab(route.tab); return route.reply; }
    return 'این فرمان را هنوز نمی‌شناسم. مثلاً بگویید صلوات‌شمار، زیارت عاشورا، قبله‌نما، پرونده یا پرواز.';
  }, []);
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
  const [announcements, setAnnouncements] = useState<StoredAnnouncement[]>([]);
  const knownAnnouncementIds = useRef<Set<string> | null>(null);
  const [myTicketIds, setMyTicketIds] = useState<string[]>(() =>
    safeReadStorage<string[]>(MY_TICKET_IDS_KEY, [])
  );
  const [myTickets, setMyTickets] = useState<SupportTicket[]>([]);

  const fetchAnnouncements = useCallback(async () => {
    try {
      const res = await fetch(announcementsApiUrl('/api/public/announcements'));
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.announcements)) {
        const next = data.announcements as StoredAnnouncement[];
        const nextIds = new Set(next.map(item => item.id));
        const previous = knownAnnouncementIds.current;
        knownAnnouncementIds.current = nextIds;
        if (previous && next.length && 'Notification' in window && Notification.permission === 'granted' && localStorage.getItem('sadra_notice_notifications_v1') === '1') {
          const fresh = next.find(item => !previous.has(item.id));
          if (fresh && 'serviceWorker' in navigator) {
            void navigator.serviceWorker.ready.then(registration => registration.showNotification('اطلاعیه جدید صدرا گشت', { body: fresh.title, icon: '/pwa-192x192.png', tag: 'sadra-announcement-' + fresh.id, data: { url: '/sadra-gasht/' } })).catch(() => undefined);
          }
        }
        setAnnouncements(next);
      }
    } catch { /* keep last known announcements */ }
  }, []);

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
    fetchAnnouncements();
    const id = window.setInterval(fetchAnnouncements, 30000);
    return () => window.clearInterval(id);
  }, [fetchAnnouncements]);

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
              new Notification('یادآور اوقات شرعی · همیار سفر با صدرا گشت', { body: msg });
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
            new Notification('همراه روزانه زائر · همیار سفر با صدرا گشت', { body: msg });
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

  return (
    <>
      <AppUpdateButton />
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
            {pilgrimTab === 'wallet' && <WalletView />}
            {pilgrimTab === 'registration' && <RegistrationView />}
            {pilgrimTab === 'moments' && <MomentsView />}
            {pilgrimTab === 'home' && (
              <HomeDashboard
                hotelInfo={hotelInfo}
                flightGroup={flightGroup}
                approvedPlans={approvedPlans}
                announcements={announcements}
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

      {workspace === 'pilgrim' && <VoiceAssistant onCommand={handleVoiceCommand} />}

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
