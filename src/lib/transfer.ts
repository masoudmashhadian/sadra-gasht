/* Resilient JSON upload for weak or throttled mobile links.
 * A fixed 30 s total timeout kills a slow-but-working upload; here the request only fails when
 * NOTHING moves for `stallMs`, and transfer errors are retried a few times. */
export type TransferResult = { status: number; data: any };
export class TransferError extends Error {
  kind: 'stall' | 'network';
  constructor(kind: 'stall' | 'network') { super(kind); this.kind = kind; }
}

export function sendJson(url: string, method: string, token: string, payload: unknown, opts: { stallMs?: number; onProgress?: (pct: number) => void; onUploadComplete?: () => void } = {}): Promise<TransferResult> {
  const stallMs = opts.stallMs ?? 45000;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let timer: number | undefined;
    const arm = () => { window.clearTimeout(timer); timer = window.setTimeout(() => { xhr.abort(); reject(new TransferError('stall')); }, stallMs); };
    xhr.open(method, url);
    xhr.setRequestHeader('Authorization', 'Bearer ' + token);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.responseType = 'text';
    xhr.upload.onprogress = e => { arm(); if (e.lengthComputable && opts.onProgress) opts.onProgress(Math.min(100, Math.round((e.loaded / e.total) * 100))); };
    xhr.upload.onload = () => { arm(); opts.onUploadComplete?.(); };
    xhr.onprogress = arm;
    xhr.onload = () => {
      window.clearTimeout(timer);
      let data: any = {};
      try { data = JSON.parse(xhr.responseText || '{}'); } catch { /* non-JSON error page */ }
      resolve({ status: xhr.status, data });
    };
    xhr.onerror = () => { window.clearTimeout(timer); reject(new TransferError('network')); };
    arm();
    xhr.send(JSON.stringify(payload));
  });
}

export async function sendJsonWithRetry(url: string, method: string, token: string, payload: unknown, opts: { stallMs?: number; attempts?: number; backoffMs?: number; onProgress?: (pct: number) => void; onUploadComplete?: () => void; onRetry?: (attempt: number) => void } = {}): Promise<TransferResult> {
  const attempts = opts.attempts ?? 3;
  let last: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      const r = await sendJson(url, method, token, payload, opts);
      if ([408, 425, 429, 500, 502, 503, 504, 520, 522, 524].includes(r.status) && i < attempts) { last = new TransferError('network'); }
      else return r;
    } catch (e) {
      if (!(e instanceof TransferError)) throw e;
      last = e;
    }
    if (i < attempts) { opts.onRetry?.(i + 1); await new Promise(res => window.setTimeout(res, (opts.backoffMs ?? 1500) * i)); }
  }
  throw last instanceof Error ? last : new TransferError('network');
}
