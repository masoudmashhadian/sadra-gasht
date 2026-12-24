import type { KVNamespace } from '@cloudflare/workers-types';
import type {
  StoreData,
  StoredAdminAuth,
  StoredManager,
  StoredPilgrim,
  StoredInsuranceCard,
  StoredPlan,
  StoredTicket,
  StoredAnnouncement,
  StoredTafwij,
  AdminPermission,
} from '@/src/types/app';

const STORE_KEY = 'sadra_store_v1';

export function emptyStore(): StoreData {
  return {
    adminAuth: null,
    managers: [],
    pilgrims: {},
    insuranceCards: {},
    plans: [],
    tickets: [],
    announcements: [],
    tafwij: { hotels: [], rooms: [], plans: [], guests: [] },
  };
}

function normalizePermissionsList(raw: unknown): string[] {
  const ALL_PERMISSIONS = [
    'plans_view', 'plans_approve', 'tafwij', 'pilgrims_import',
    'insurance_upload', 'support_desk',
  ] as const;
  const DEFAULT_GUIDE_PERMISSIONS = [
    'plans_view', 'tafwij', 'pilgrims_import', 'insurance_upload', 'support_desk',
  ];
  if (!Array.isArray(raw)) return [...DEFAULT_GUIDE_PERMISSIONS];
  const valid = new Set<string>(ALL_PERMISSIONS);
  return Array.from(new Set(raw.map((x) => String(x)).filter((x) => valid.has(x))));
}

export async function loadStore(kv: KVNamespace): Promise<StoreData> {
  try {
    const raw = await kv.get(STORE_KEY);
    if (!raw) return emptyStore();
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
              mustChangePassword: Boolean(rawAuth.mustChangePassword),
            }
          : null,
      managers: rawManagers.map((m) => ({
        ...m,
        username: String(m.username || m.nationalCode || '').trim().toLowerCase(),
        permissions: Array.isArray(m.permissions)
          ? normalizePermissionsList(m.permissions) as AdminPermission[]
          : ['plans_view', 'tafwij', 'pilgrims_import', 'insurance_upload', 'support_desk'] as AdminPermission[],
      })),
      pilgrims: parsed.pilgrims && typeof parsed.pilgrims === 'object' ? parsed.pilgrims : {},
      insuranceCards:
        parsed.insuranceCards && typeof parsed.insuranceCards === 'object'
          ? parsed.insuranceCards
          : {},
      plans: Array.isArray(parsed.plans) ? parsed.plans : [],
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements as StoredAnnouncement[] : [],
      tafwij: parsed.tafwij || { hotels: [], rooms: [], plans: [], guests: [] },
    };
  } catch {
    return emptyStore();
  }
}

export async function saveStore(kv: KVNamespace, store: StoreData): Promise<void> {
  await kv.put(STORE_KEY, JSON.stringify(store));
}
