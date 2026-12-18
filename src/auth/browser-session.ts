import type { CookieOptions, Request } from 'express';

export const API_PREFIX = 'api';

export function frontendOrigin(): string {
  const fallback = process.env.NODE_ENV === 'production'
    ? 'https://pokecircuit.com'
    : 'http://localhost:3000';
  const url = new URL(process.env.FRONTEND_URL || fallback);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
      (process.env.NODE_ENV === 'production' && url.protocol !== 'https:')) {
    throw new Error('FRONTEND_URL inválida');
  }
  return url.origin;
}

export function frontendOrigins(): string[] {
  return [frontendOrigin(), 'http://localhost:3000', 'https://pokecircuit.com'];
}

export function authCookie(name: 'session' | 'google_flow') {
  const secure = process.env.NODE_ENV === 'production';
  const options: CookieOptions = {
    httpOnly: true,
    secure,
    sameSite: secure && name === 'session' ? 'none' : 'lax',
    path: secure ? '/' : `/${API_PREFIX}`,
  };
  return { name: `${secure ? '__Host-' : ''}pokecircuit_${name}`, options };
}

export function readAuthCookie(request: Request, name: 'session' | 'google_flow') {
  const prefix = `${authCookie(name).name}=`;
  const cookies = request.headers.cookie?.split(';').map((cookie) => cookie.trim()) ?? [];
  const matches = cookies.filter((cookie) => cookie.startsWith(prefix));
  // Reject ambiguous cookies. Both values (JWT and PKCE verifier) are URL-safe.
  return matches.length === 1 ? matches[0].slice(prefix.length) : undefined;
}
