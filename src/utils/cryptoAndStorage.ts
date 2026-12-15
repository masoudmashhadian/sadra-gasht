import { InsuranceCardEntry, PilgrimRecord } from '@/src/types/app';

export function safeReadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeWriteStorage<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/* ---------- Spreadsheet Formula-Injection Sanitization ---------- */
export function sanitizeSpreadsheetCell(value: unknown): string {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

/* ---------- Single-Pilgrim Personal Dossier Cache (Pilgrim Device Only) ---------- */
export interface PersonalDossierCache {
  groupNumber: string;
  nationalCode: string;
  pilgrim: PilgrimRecord | null;
  insuranceCard: InsuranceCardEntry | null;
  cachedAt: string;
}

const MY_DOSSIER_KEY = 'sadra_my_dossier_v1';

export function readMyPersonalDossier(): PersonalDossierCache | null {
  return safeReadStorage<PersonalDossierCache | null>(MY_DOSSIER_KEY, null);
}

export function saveMyPersonalDossier(cache: PersonalDossierCache | null): void {
  try {
    if (cache) localStorage.setItem(MY_DOSSIER_KEY, JSON.stringify(cache));
    else localStorage.removeItem(MY_DOSSIER_KEY);
  } catch {
    // ignore storage quota errors
  }
}

/* ---------- Cleanup of Legacy Bulk Browser Databases (Privacy Guarantee) ---------- */
export function wipeLegacyBulkSensitiveStores(): void {
  try {
    [
      'sadra_pilgrims_fallback_v2',
      'sadra_insurance_fallback_v2',
      'sadra_caravan_managers_v1',
      'sadra_admin_auth_v2',
      'sadra_plans_v1',
      'sadra_support_tickets_v1',
      'sadra_tafwij_v1',
    ].forEach((k) => localStorage.removeItem(k));
    sessionStorage.removeItem('sadra_admin_session_v2');
    if (typeof indexedDB !== 'undefined') {
      indexedDB.deleteDatabase('sadra_pilgrim_db_v2');
    }
  } catch {
    // ignore cleanup errors
  }
}
