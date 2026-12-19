import { toEnDigits } from '@/src/utils/jalali';

function bufferToBase64url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64urlToBuffer(str: string): Uint8Array {
  const padded = str + '='.repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hexToBuffer(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

function bufferToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function randomBytesHex(length: number): string {
  const buf = crypto.getRandomValues(new Uint8Array(length));
  return bufferToHex(buf.buffer);
}

export async function hashSecret(pass: string, salt?: string): Promise<{ salt: string; hash: string }> {
  const s = salt || randomBytesHex(16);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pass),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const derived = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: new TextEncoder().encode(s),
      iterations: 100000,
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  );
  const raw = await crypto.subtle.exportKey('raw', derived);
  return { salt: s, hash: bufferToHex(raw) };
}

export async function verifySecret(pass: string, salt: string, expectedHex: string): Promise<boolean> {
  const { hash } = await hashSecret(pass, salt);
  const a = hexToBuffer(hash);
  const b = hexToBuffer(expectedHex);
  if (a.length !== b.length) return false;
  // Constant-time comparison
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function safeEqualString(a: string, b: string): Promise<boolean> {
  const ha = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(a));
  const hb = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(b));
  if (ha.byteLength !== hb.byteLength) return false;
  let diff = 0;
  const va = new Uint8Array(ha);
  const vb = new Uint8Array(hb);
  for (let i = 0; i < va.length; i++) {
    diff |= va[i] ^ vb[i];
  }
  return diff === 0;
}

export async function signToken(secret: string, payload: unknown): Promise<string> {
  const full = { ...(payload as Record<string, unknown>), exp: Date.now() + 1000 * 60 * 60 * 12 };
  const data = bufferToBase64url(new TextEncoder().encode(JSON.stringify(full)).buffer);
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return `${data}.${bufferToBase64url(sig)}`;
}

export async function verifyToken(secret: string, token: string): Promise<unknown | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
  const expectedSig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  const bufA = base64urlToBuffer(sig);
  const bufB = new Uint8Array(await expectedSig);
  if (bufA.length !== bufB.length) return null;
  let diff = 0;
  for (let i = 0; i < bufA.length; i++) {
    diff |= bufA[i] ^ bufB[i];
  }
  if (diff !== 0) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(base64urlToBuffer(data)));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function toEnDigitsLocal(input: unknown): string {
  return toEnDigits(input as string | number | null | undefined);
}
