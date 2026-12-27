export type ThemeMode = 'light' | 'dark';

export type AppWorkspace = 'pilgrim' | 'admin';

export type PilgrimTab =
  | 'home'
  | 'wallet'
  | 'registration'
  | 'moments'
  | 'pilgrim'
  | 'iraq'
  | 'maps'
  | 'flights'
  | 'translate'
  | 'fx'
  | 'guides'
  | 'sos';

export type AdminTab =
  | 'overview'
  | 'tafwij'
  | 'pilgrims'
  | 'insurance'
  | 'managers'
  | 'support'
  | 'announcements'
  | 'stories'
  | 'moments'
  | 'walletGifts';

export interface PrayerTimes {
  imsak: string;
  fajr: string;
  sunrise: string;
  dhuhr: string;
  sunset: string;
  maghrib: string;
  midnight: string;
}

export interface CityInfo {
  id: 'najaf' | 'karbala' | 'kazemain' | 'samarra';
  name: string;
  lat: number;
  lon: number;
  besat: string[];
  prayerRule: string;
  actions: string[];
  prayers: string[];
}

export interface MafatihVerse {
  ar: string;
  fa?: string;
  counterKey?: 'ashura_laan' | 'ashura_salam' | string;
}

export interface MafatihItem {
  id: string;
  category: 'ziyarat' | 'dua' | 'travel';
  title: string;
  subtitle: string;
  verses: MafatihVerse[];
}

export interface CityMapPlace {
  name: string;
  desc: string;
  lat: number;
  lon: number;
}

export interface CityMapData {
  title: string;
  sub: string;
  lat: number;
  lon: number;
  story_title: string;
  story: string[];
  places: CityMapPlace[];
}

export interface PhraseItem {
  c: 'taxi' | 'hotel' | 'shop' | 'sos' | 'general';
  fa: string;
  ar: string;
  pr: string;
}

export interface HotelCardInfo {
  caravan: string;
  guide: string;
  phone: string;
  hotelNajaf: string;
  addrNajaf: string;
  hotelKarbala: string;
  addrKarbala: string;
  hotelKazemain: string;
  addrKazemain: string;
}

export interface SosContacts {
  leaderName: string;
  leaderPhone: string;
  familyPhone: string;
}

export interface FlightPassenger {
  name: string;
  nationalCode: string;
  seat?: string;
}

export interface FlightGroup {
  airline: string;
  flightNo: string;
  originCode: string;
  originName: string;
  destCode: string;
  destName: string;
  jYear: number;
  jMonth: number;
  jDay: number;
  depTime: string;
  arrTime: string;
  terminal?: string;
  gate?: string;
  notes?: string;
  passengers: FlightPassenger[];
  updatedAt: string;
}

export interface FxRates {
  iqdPer100kToman: number;
  usdToman: number;
  eurToman: number;
  iqdPerUsd: number;
  updatedAt?: string;
}

export interface ExpenseItem {
  id: string;
  title: string;
  amount: number;
  currency: 'IQD' | 'IRT' | 'USD';
  category: string;
  date: string;
}

export interface PilgrimRecord {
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
  departureDate: string; // e.g. 1404/02/15
  tripType?: string; // هوایی / زمینی / ترکیبی
  firstCity?: string;
  routeSummary?: string;
  hotelNajaf?: string;
  hotelKarbala?: string;
  hotelKazemain?: string;
  roomNumber?: string;
  flightInfo?: string;
  passportNo?: string;
  notes?: string;
  raw?: Record<string, string>;
}

export interface InsuranceCardEntry {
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

export interface GroupUploadSummary {
  groupNumber: string;
  count: number;
  departureDate?: string;
  tripType?: string;
  updatedAt?: string;
}

export interface PlanItem {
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

export type AdminPermission =
  | 'plans_view'
  | 'plans_approve'
  | 'tafwij'
  | 'pilgrims_import'
  | 'insurance_upload'
  | 'support_desk';

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'plans_view',
  'plans_approve',
  'tafwij',
  'pilgrims_import',
  'insurance_upload',
  'support_desk',
];

export const DEFAULT_GUIDE_PERMISSIONS: AdminPermission[] = [
  'plans_view',
  'tafwij',
  'pilgrims_import',
  'insurance_upload',
  'support_desk',
];

export const ADMIN_PERMISSION_LABELS: Record<AdminPermission, string> = {
  plans_view: 'مشاهده و ثبت برنامه اعزام',
  plans_approve: 'تأیید و رد نهایی برنامه اعزام',
  tafwij: 'تفویج و نقشه هتل',
  pilgrims_import: 'ورود اکسل زائران گروه',
  insurance_upload: 'بارگذاری کارت‌های بیمه',
  support_desk: 'مرکز پیام‌ها و پشتیبانی',
};

export interface CaravanManager {
  id: string;
  groupNumber: string; // specific group number or '*' for all groups
  username: string;
  nationalCode?: string;
  fullName: string;
  mobile: string;
  caravanTitle: string;
  passwordHash?: string;
  salt?: string;
  permissions: AdminPermission[];
  active: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  groupNumber?: string;
  senderName: string;
  nationalCode?: string;
  phone?: string;
  category: 'پرواز و بار' | 'اسکان و هتل' | 'بیمه و پرونده' | 'اورژانس و گمشدگان' | 'سایر';
  message: string;
  reply?: string;
  status: 'open' | 'answered' | 'closed';
  createdAt: string;
  updatedAt: string;
}

export interface TafwijHotel {
  id: string;
  groupNumber?: string;
  name: string;
  city: string;
  manager: string;
  phone: string;
  address: string;
  notes: string;
}

export interface TafwijRoom {
  id: string;
  groupNumber?: string;
  hotelId: string;
  number: string;
  floor: string;
  beds: number;
  type: 'خانوادگی' | 'معمولی' | 'ویژه آقایان' | 'ویژه بانوان';
  col: number;
  row: number;
}

export interface TafwijPlan {
  id: string;
  groupNumber?: string;
  title: string;
  date: string;
  city: string;
  notes: string;
}

export interface TafwijGuest {
  id: string;
  groupNumber?: string;
  name: string;
  nationalCode: string;
  gender: 'مرد' | 'زن';
  relation: 'سرپرست خانوار' | 'همسر' | 'فرزند' | 'پدر' | 'مادر' | 'خواهر' | 'برادر' | 'سایر';
  ageGroup: 'بزرگسال' | 'کودک';
  category: 'خانوادگی' | 'انفرادی' | 'VIP';
  planId: string;
  notes: string;
  roomId: string;
  bed: number;
  groupId?: string;
}

export interface TafwijState {
  hotels: TafwijHotel[];
  rooms: TafwijRoom[];
  plans: TafwijPlan[];
  guests: TafwijGuest[];
}

export interface StoredAdminAuth {
  username: string;
  salt: string;
  hash: string;
  mustChangePassword?: boolean;
}

export interface StoredManager {
  id: string;
  groupNumber: string;
  username: string;
  nationalCode?: string;
  fullName: string;
  mobile: string;
  caravanTitle: string;
  passwordHash?: string;
  salt?: string;
  permissions: AdminPermission[];
  active: boolean;
  createdAt: string;
}

export interface StoredPilgrim {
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
  updatedAt: string;
}

export interface StoredInsuranceCard {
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

export interface StoredPlan {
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

export interface StoredTicket {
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

export interface StoredTafwij {
  hotels: any[];
  rooms: any[];
  plans: any[];
  guests: any[];
}

export interface StoredAnnouncement { id: string; title: string; message: string; images?: string[]; active: boolean; createdAt: string; }

export interface StoreData {
  sessionSecret?: string;
  adminAuth: StoredAdminAuth | null;
  managers: StoredManager[];
  pilgrims: Record<string, StoredPilgrim>;
  insuranceCards: Record<string, StoredInsuranceCard>;
  plans: StoredPlan[];
  tickets: StoredTicket[];
  announcements: StoredAnnouncement[];
  tafwij: StoredTafwij;
}
