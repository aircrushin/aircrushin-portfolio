import { MAX_JSON_BYTES } from './validation.js';

export function jsonResponse(payload: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(extraHeaders || {}),
    },
  });
}

export function isSecureRequest(request: Request, env: Record<string, string | undefined> = process.env): boolean {
  const forwardedProto = request.headers.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  try {
    const url = new URL(request.url);
    if (url.protocol === 'https:') return true;
  } catch {
    // ignore
  }
  return env.VERCEL === '1' || env.NODE_ENV === 'production';
}

export function getRequestHost(request: Request): string {
  const forwardedHost = request.headers.get('x-forwarded-host');
  if (forwardedHost) {
    return forwardedHost.split(',')[0].trim().toLowerCase();
  }
  const host = request.headers.get('host');
  if (host) return host.trim().toLowerCase();
  try {
    return new URL(request.url).host.toLowerCase();
  } catch {
    return '';
  }
}

export function verifyCsrfHeaders(request: Request): { ok: true } | { ok: false; error: string } {
  const adminHeader = request.headers.get('x-admin-request');
  if (adminHeader !== '1') {
    return { ok: false, error: 'Missing required X-Admin-Request header.' };
  }

  const expectedHost = getRequestHost(request);
  const origin = request.headers.get('origin');
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (expectedHost && originHost !== expectedHost) {
        return { ok: false, error: 'Cross-origin request rejected.' };
      }
    } catch {
      return { ok: false, error: 'Invalid Origin header.' };
    }
  } else {
    const referer = request.headers.get('referer');
    if (referer) {
      try {
        const refHost = new URL(referer).host.toLowerCase();
        if (expectedHost && refHost !== expectedHost) {
          return { ok: false, error: 'Cross-origin Referer rejected.' };
        }
      } catch {
        return { ok: false, error: 'Invalid Referer header.' };
      }
    }
  }

  return { ok: true };
}

export async function readJsonBodyLimited(
  request: Request,
  maxBytes = MAX_JSON_BYTES
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; error: string }> {
  const contentLength = request.headers.get('content-length');
  if (contentLength) {
    const len = Number(contentLength);
    if (Number.isFinite(len) && len > maxBytes) {
      return { ok: false, status: 413, error: 'Payload too large.' };
    }
  }

  const rawText = await request.text();
  if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
    return { ok: false, status: 413, error: 'Payload too large.' };
  }

  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON body.' };
  }
}
