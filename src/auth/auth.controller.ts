import { SESSION_SECONDS } from '../module/common/jwt-token/jwt-token.service';
import {
  Controller, ForbiddenException, Get, Header, HttpCode, HttpStatus, Post,
  Query, Req, Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Public } from './public.decorator';
import { authCookie, frontendOrigin, frontendOrigins, readAuthCookie } from './browser-session';
import { GoogleAuthService } from './google-auth.service';

@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly google: GoogleAuthService) {}

  @Get('google')
  @Header('Cache-Control', 'no-store')
  start(@Res() response: Response) {
    try {
      const { url, verifier } = this.google.start();
      const cookie = authCookie('google_flow');
      response.cookie(cookie.name, verifier, { ...cookie.options, maxAge: 10 * 60 * 1000 });
      return response.redirect(url);
    } catch {
      return response.redirect(this.frontendCallback(true));
    }
  }

  @Get('google/callback')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  async callback(
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Query('error') error: unknown,
    @Req() request: Request,
    @Res() response: Response,
  ) {
    const flow = authCookie('google_flow');
    response.clearCookie(flow.name, flow.options);
    if (error !== undefined) return response.redirect(this.frontendCallback(true));

    try {
      const token = await this.google.complete(code, state, readAuthCookie(request, 'google_flow'));
      const session = authCookie('session');
      response.cookie(session.name, token, { ...session.options, maxAge: SESSION_SECONDS * 1000 });
    } catch {
      return response.redirect(this.frontendCallback(true));
    }
    return response.redirect(this.frontendCallback());
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  me(@Req() request: Request) {
    return this.google.currentUser(this.sessionToken(request));
  }

  private sessionToken(request: Request) {
    const authorization = request.headers.authorization;
    return authorization === undefined
      ? readAuthCookie(request, 'session')
      : /^Bearer (\S+)$/i.exec(authorization)?.[1];
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    if (!frontendOrigins().includes(request.headers.origin)) {
      throw new ForbiddenException('Origen no permitido');
    }
    const current = this.sessionToken(request);
    const token = await this.google.renewSession(current);
    // The middleware also maps HttpOnly cookies to Authorization.
    if (current !== readAuthCookie(request, 'session')) return { token };

    const session = authCookie('session');
    response.cookie(session.name, token, { ...session.options, maxAge: SESSION_SECONDS * 1000 });
    return {};
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    if (!frontendOrigins().includes(request.headers.origin)) {
      throw new ForbiddenException('Origen no permitido');
    }
    const session = authCookie('session');
    response.clearCookie(session.name, session.options);
    const flow = authCookie('google_flow');
    response.clearCookie(flow.name, flow.options);
  }

  private frontendCallback(failed = false): string {
    const url = new URL('/auth/callback', frontendOrigin());
    if (failed) url.searchParams.set('error', 'google_auth_failed');
    return url.toString();
  }
}
