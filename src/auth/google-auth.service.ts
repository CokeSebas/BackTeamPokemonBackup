import { ApiUnauthorizedException } from '../module/common/http/api-response';
import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { isEmail } from 'class-validator';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { JwtTokenService } from '../module/common/jwt-token/jwt-token.service';
import { UsersService } from '../module/users/users.service';
import { API_PREFIX } from './browser-session';

const secretPattern = /^[A-Za-z0-9_-]{43}$/;
const googleRequestOptions = { timeout: 5000, maxRedirects: 0 };

function digest(value: string): string {
  return createHash('sha256').update(value).digest('base64url');
}

function profileName(value: unknown): string {
  return typeof value === 'string'
    ? Array.from(value.replace(/[\u0000-\u001f\u007f]/g, '').trim()).slice(0, 255).join('')
    : '';
}

@Injectable()
export class GoogleAuthService {
  constructor(
    private readonly config: ConfigService,
    private readonly users: UsersService,
    private readonly tokens: JwtTokenService,
  ) {}

  private googleConfig() {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID')?.trim();
    const clientSecret = this.config.get<string>('GOOGLE_CLIENT_SECRET')?.trim();
    const callbackUrl = this.config.get<string>('GOOGLE_CALLBACK_URL')?.trim();
    if (!clientId || !clientSecret || !callbackUrl) {
      throw new ServiceUnavailableException('Google OAuth no configurado');
    }
    const callback = new URL(callbackUrl);
    const localHttp = callback.protocol === 'http:' && callback.hostname === 'localhost' &&
      process.env.NODE_ENV !== 'production';
    if ((!localHttp && callback.protocol !== 'https:') ||
        callback.pathname !== `/${API_PREFIX}/auth/google/callback` ||
        callback.username || callback.password || callback.search || callback.hash) {
      throw new ServiceUnavailableException('Callback de Google inválido');
    }
    return { clientId, clientSecret, callbackUrl };
  }

  start() {
    const { clientId, callbackUrl } = this.googleConfig();
    const verifier = randomBytes(32).toString('base64url');
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      state: digest(`state:${verifier}`),
      code_challenge: digest(verifier),
      code_challenge_method: 'S256',
    }).toString();
    return { url: url.toString(), verifier };
  }

  async complete(code: unknown, state: unknown, verifier: string | undefined) {
    if (!verifier || !secretPattern.test(verifier) || typeof state !== 'string' ||
        !secretPattern.test(state) ||
        !timingSafeEqual(Buffer.from(state), Buffer.from(digest(`state:${verifier}`))) ||
        typeof code !== 'string' || !code.trim()) {
      throw new UnauthorizedException('Callback de Google inválido');
    }

    const { clientId, clientSecret, callbackUrl } = this.googleConfig();
    // Exchange the code for this client (with PKCE), then obtain the identity
    // directly from Google's authenticated OpenID UserInfo endpoint.
    const { data: token } = await axios.post<{ access_token?: unknown }>(
      'https://oauth2.googleapis.com/token',
      new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: callbackUrl,
        code_verifier: verifier,
      }).toString(),
      { ...googleRequestOptions, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
    );
    if (typeof token?.access_token !== 'string' || !/^[A-Za-z0-9._~+\/=-]+$/.test(token.access_token)) {
      throw new UnauthorizedException('Token de Google inválido');
    }
    const { data: profile } = await axios.get<Record<string, unknown>>(
      'https://openidconnect.googleapis.com/v1/userinfo',
      { ...googleRequestOptions, headers: { Authorization: `Bearer ${token.access_token}` } },
    );
    const email = typeof profile?.email === 'string' ? profile.email.trim().toLowerCase() : '';
    if (typeof profile?.sub !== 'string' || !/^[\x21-\x7e]{1,255}$/.test(profile.sub) ||
        profile.email_verified !== true || email.length > 255 || !isEmail(email)) {
      throw new UnauthorizedException('Identidad de Google no verificada');
    }

    const user = await this.users.findOrCreateGoogleUser({
      googleId: profile.sub,
      email,
      name: profileName(profile.given_name) || profileName(profile.name) || 'Usuario',
      lastName: profileName(profile.family_name),
    });
    if (!user.isActive) throw new UnauthorizedException('Cuenta no activa');
    return this.tokens.createToken('userId', user.id);
  }

  async renewSession(token: string | undefined) {
    const user = await this.currentUser(token);
    return this.tokens.createToken('userId', user.id);
  }

  async currentUser(token: string | undefined) {
    if (!token) throw new ApiUnauthorizedException('Sesión requerida');
    let userId: number;
    try {
      ({ userId } = await this.tokens.validateSessionToken(token));
    } catch {
      throw new ApiUnauthorizedException('Sesión inválida');
    }
    const user = await this.users.findSessionProfile(userId);
    if (!user?.isActive) throw new ApiUnauthorizedException('Cuenta no activa');
    return user;
  }
}
