import crypto from 'node:crypto';

export const SESSION_COOKIE_NAME = 'ac_admin_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const LOGIN_FAIL_DELAY_MS = 350;

export interface AuthEnv {
  ADMIN_PASSCODE?: string;
  ADMIN_SESSION_SECRET?: string;
  NODE_ENV?: string;
  VERCEL?: string;
}

export function getPasscode(env: AuthEnv = process.env): string {
  return typeof env.ADMIN_PASSCODE === 'string' ? env.ADMIN_PASSCODE.trim() : '';
}

export function isPasscodeConfigured(env: AuthEnv = process.env): boolean {
  return getPasscode(env).length > 0;
}

export function deriveSessionSecret(env: AuthEnv = process.env): string {
  const explicit = typeof env.ADMIN_SESSION_SECRET === 'string' ? env.ADMIN_SESSION_SECRET.trim() : '';
  if (explicit.length >= 16) {
    return explicit;
  }
  const passcode = getPasscode(env);
  if (!passcode) return '';
  return crypto
    .createHmac('sha256', 'aircrushin-portfolio::admin-session-key::v1')
    .update(passcode, 'utf8')
    .digest('hex');
}

export function verifyPasscode(candidate: unknown, expected: string): boolean {
  if (typeof candidate !== 'string' || !expected) return false;
  const trimmedCandidate = candidate.trim();
  if (!trimmedCandidate) return false;
  const hashA = crypto.createHash('sha256').update(trimmedCandidate, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(expected.trim(), 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

export interface SessionPayload {
  v: 1;
  iat: number;
  exp: number;
  nonce: string;
}

export function signSessionToken(
  env: AuthEnv = process.env,
  nowSeconds = Math.floor(Date.now() / 1000)
): string {
  const secret = deriveSessionSecret(env);
  if (!secret) {
    throw new Error('Cannot sign session token without ADMIN_PASSCODE or ADMIN_SESSION_SECRET.');
  }
  const payload: SessionPayload = {
    v: 1,
    iat: nowSeconds,
    exp: nowSeconds + SESSION_TTL_SECONDS,
    nonce: crypto.randomBytes(12).toString('hex'),
  };
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(payloadB64, 'utf8').digest();
  return `${payloadB64}.${base64UrlEncode(sig)}`;
}

export function verifySessionToken(
  token: string | undefined,
  env: AuthEnv = process.env,
  nowSeconds = Math.floor(Date.now() / 1000)
): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const secret = deriveSessionSecret(env);
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64, 'utf8').digest();
  let actualSig: Buffer;
  try {
    actualSig = base64UrlDecode(sigB64);
  } catch {
    return null;
  }
  if (actualSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(actualSig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as Partial<SessionPayload>;
    if (decoded.v !== 1) return null;
    if (typeof decoded.iat !== 'number' || typeof decoded.exp !== 'number') return null;
    if (decoded.exp <= nowSeconds) return null;
    if (typeof decoded.nonce !== 'string' || decoded.nonce.length < 8) return null;
    return decoded as SessionPayload;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function isAuthenticatedFromCookieHeader(
  cookieHeader: string | null | undefined,
  env: AuthEnv = process.env,
  nowSeconds?: number
): boolean {
  const cookies = parseCookies(cookieHeader);
  const token = cookies[SESSION_COOKIE_NAME];
  return verifySessionToken(token, env, nowSeconds) !== null;
}

export function buildSessionCookie(token: string, secure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookie(secure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
