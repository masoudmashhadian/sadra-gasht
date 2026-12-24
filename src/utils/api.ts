const rawBase = (import.meta.env.VITE_API_BASE as string | undefined) ?? 'https://sadra-gasht-entry.masoudcloud-ai.workers.dev';

export const API_BASE = rawBase.replace(/\/+$/, '');

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}
