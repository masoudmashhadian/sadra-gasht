const rawBase = (import.meta.env.VITE_API_BASE as string | undefined) ?? 'https://sadra-gasht.hamyar-karevan.workers.dev';

export const API_BASE = rawBase.replace(/\/+$/, '');

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

const rawAnnouncementsBase = (import.meta.env.VITE_ANNOUNCEMENTS_API_BASE as string | undefined) ?? 'https://sadra-announcements.masoudcloud-ai.workers.dev';

export const ANNOUNCEMENTS_API_BASE = rawAnnouncementsBase.replace(/\/+$/, '');

export function announcementsApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : \`/\${path}\`;
  return \`\${ANNOUNCEMENTS_API_BASE}\${normalized}\`;
}
