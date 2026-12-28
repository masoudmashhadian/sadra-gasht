const rawBase = (import.meta.env.VITE_API_BASE as string | undefined) ?? 'https://sadra-gasht-api.masoudapivpn.workers.dev';

export const API_BASE = rawBase.replace(/\/+$/, '');

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

const rawAnnouncementsBase = (import.meta.env.VITE_ANNOUNCEMENTS_API_BASE as string | undefined) ?? 'https://sadra-announcements.masoudapivpn.workers.dev';

export const ANNOUNCEMENTS_API_BASE = rawAnnouncementsBase.replace(/\/+$/, '');

export function announcementsApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : '/' + path;
  return ANNOUNCEMENTS_API_BASE + normalized;
}

const rawMomentsBase = (import.meta.env.VITE_MOMENTS_API_BASE as string | undefined) ?? 'https://sadra-moments.masoudapivpn.workers.dev';

export const MOMENTS_API_BASE = rawMomentsBase.replace(/\/+$/, '');

export function momentsApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : '/' + path;
  return MOMENTS_API_BASE + normalized;
}
