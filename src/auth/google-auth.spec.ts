import { Controller, INestApplication, Post, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import axios from 'axios';
import * as request from 'supertest';
import { QueryFailedError } from 'typeorm';
import { configureApp } from '../app-setup';
import { User } from '../db/entities/user.entity';
import { JwtTokenService } from '../module/common/jwt-token/jwt-token.service';
import { UserAccessGuard } from '../module/common/jwt-token/user-access.guard';
import { MyLoggerService } from '../module/common/logger/myLogger.service';
import { UsersService } from '../module/users/users.service';
import { ApiKeyGuard } from './api-key.guard';
import { AuthController } from './auth.controller';
import { GoogleAuthService } from './google-auth.service';

@Controller('protected-test')
class ProtectedTestController {
  @Post(':id')
  @UseGuards(UserAccessGuard)
  update() {
    return { ok: true };
  }
}

describe('Google OAuth HTTP', () => {
  const localFrontend = 'http://localhost:3000';
  const productionFrontend = 'https://pokecircuit.com';
  const localCallback = 'http://localhost:4000/api/auth/google/callback';
  const productionCallback = 'https://backupteamsapis.ue.r.appspot.com/api/auth/google/callback';
  const jwt = new JwtService({ secret: 'test-jwt', signOptions: { expiresIn: '1d' } });
  const repo = {
    findOne: jest.fn(), existsBy: jest.fn(), create: jest.fn(), save: jest.fn(),
  };
  const post = jest.spyOn(axios, 'post');
  const get = jest.spyOn(axios, 'get');
  const googleProfile = {
    sub: 'google-sub', email: 'Test@example.com', email_verified: true, given_name: 'Test',
  };
  const profile = { id: 7, name: 'Test', email: 'test@example.com', isActive: true };
  let app: INestApplication;
  let callbackUrl: string;
  const originalEnv = process.env;

  async function init(production = false) {
    const frontend = production ? productionFrontend : localFrontend;
    process.env = { ...originalEnv, NODE_ENV: production ? 'production' : 'test', FRONTEND_URL: frontend };
    callbackUrl = production ? productionCallback : localCallback;
    const config = new ConfigService({
      GOOGLE_CLIENT_ID: 'test-client',
      GOOGLE_CLIENT_SECRET: 'test-google-secret',
      GOOGLE_CALLBACK_URL: callbackUrl,
      API_KEY: 'test-api-key',
    });
    const module = await Test.createTestingModule({
      controllers: [AuthController, ProtectedTestController],
      providers: [
        GoogleAuthService, UsersService, JwtTokenService, UserAccessGuard,
        { provide: APP_GUARD, useClass: ApiKeyGuard },
        { provide: ConfigService, useValue: config },
        { provide: JwtService, useValue: jwt },
        { provide: MyLoggerService, useValue: { log: jest.fn(), error: jest.fn() } },
        { provide: getRepositoryToken(User), useValue: repo },
      ],
    }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    return request(app.getHttpServer());
  }

  function cookie(response: request.Response, name: string) {
    return (response.headers['set-cookie'] as unknown as string[])
      .find((header) => header.includes(`pokecircuit_${name}=`));
  }

  async function start(http: Awaited<ReturnType<typeof init>>) {
    const response = await http.get('/api/auth/google').expect(302);
    const target = new URL(response.headers.location);
    expect(target.origin).toBe('https://accounts.google.com');
    expect(target.searchParams.get('scope')).toBe('openid email profile');
    expect(target.searchParams.get('redirect_uri')).toBe(callbackUrl);
    expect(target.searchParams.get('code_challenge_method')).toBe('S256');
    expect(target.searchParams.has('client_secret')).toBe(false);
    const flow = cookie(response, 'google_flow');
    expect(flow).toContain('HttpOnly');
    expect(flow).toContain('SameSite=Lax');
    return { state: target.searchParams.get('state'), flow };
  }

  beforeEach(() => {
    jest.resetAllMocks();
    repo.findOne.mockResolvedValue(null);
    repo.existsBy.mockResolvedValue(false);
    repo.create.mockImplementation((user) => user);
    repo.save.mockResolvedValue(profile);
    post.mockResolvedValue({ data: { access_token: 'google-access' } });
    get.mockResolvedValue({ data: googleProfile });
  });

  afterEach(async () => {
    process.env = originalEnv;
    await app?.close();
  });
  it('renueva solo sesiones vigentes desde el frontend', async () => {
    const http = await init();
    repo.findOne.mockResolvedValue(profile);
    const refresh = (token: string) => http.post('/api/auth/refresh')
      .set('Origin', localFrontend).set('Authorization', 'Bearer ' + token);
    await refresh(jwt.sign({ userId: 7 }, { expiresIn: -1 })).expect(401);
    await refresh(jwt.sign({ email: profile.email })).expect(401);
    const result = await refresh(jwt.sign({ userId: 7 })).expect(200);
    const payload = jwt.verify(result.body.token);
    expect(payload.exp - payload.iat).toBe(10800);
    expect(payload.userId).toBe(7);
  });

  afterAll(() => jest.restoreAllMocks());

  it('registra por sub, devuelve un perfil sin credenciales y elimina la sesión del navegador', async () => {
    const http = await init();
    const { state, flow } = await start(http);
    await http.get('/api/api/auth/google').set('x-api-key', 'test-api-key').expect(404);
    await http.get('/auth/google').set('x-api-key', 'test-api-key').expect(404);
    await http.get('/api/auth/me').expect(401);
    const completed = await http.get('/api/auth/google/callback')
      .query({ code: 'authorization-code', state }).set('Cookie', flow.split(';')[0])
      .expect(302).expect('Location', `${localFrontend}/auth/callback`);
    expect(cookie(completed, 'google_flow')).toContain('Expires=');
    const session = cookie(completed, 'session');
    expect(session).toContain('HttpOnly');
    expect(session).toContain('Max-Age=10800');
    expect(session).toContain('SameSite=Lax');
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({
      googleId: 'google-sub', provider: 'google', email: 'test@example.com',
      isActive: true, isAdmin: false, isOrganizer: false,
    }));
    expect(new URLSearchParams(post.mock.calls[0][1] as string).get('code_verifier'))
      .toBe(flow.split(';')[0].split('=')[1]);

    repo.findOne.mockResolvedValue(profile);
    const renewed = await http.post('/api/auth/refresh').set('Origin', localFrontend)
      .set('Cookie', session.split(';')[0]).expect(200, {});
    expect(cookie(renewed, 'session')).toContain('Max-Age=10800');
    await http.get('/api/auth/me').set('Cookie', session.split(';')[0])
      .set('Origin', localFrontend).expect(200, profile)
      .expect('Access-Control-Allow-Credentials', 'true');
    await http.post('/api/protected-test/7').set('Origin', localFrontend)
      .set('Cookie', session.split(';')[0]).expect(401);
    await http.post('/api/protected-test/7').set('Origin', 'https://untrusted.example')
      .set('x-api-key', 'test-api-key').set('Cookie', session.split(';')[0]).expect(401);
    await http.post('/api/protected-test/7').set('Origin', localFrontend)
      .set('x-api-key', 'test-api-key').set('Cookie', session.split(';')[0]).expect(201);
    await http.post('/api/auth/logout').set('Origin', 'https://untrusted.example')
      .set('Cookie', session.split(';')[0]).expect(403);
    const logout = await http.post('/api/auth/logout').set('Origin', localFrontend)
      .set('Cookie', session.split(';')[0]).expect(204);
    expect(cookie(logout, 'session')).toMatch(/^pokecircuit_session=;/);
  });

  it('rechaza state inválido o cancelación antes de llamar a Google', async () => {
    const http = await init();
    const { state, flow } = await start(http);
    for (const query of [{ code: 'code', state: 'x'.repeat(43) }, { error: 'access_denied', state }]) {
      await http.get('/api/auth/google/callback').query(query).set('Cookie', flow.split(';')[0])
        .expect(302).expect('Location', `${localFrontend}/auth/callback?error=google_auth_failed`);
    }
    expect(post).not.toHaveBeenCalled();
    expect(repo.findOne).not.toHaveBeenCalled();
  });

  it.each(['unverified', 'email conflict', 'inactive', 'provider failure'])(
    'redirige sin token ante %s', async (failure) => {
      const http = await init();
      const { state, flow } = await start(http);
      if (failure === 'unverified') get.mockResolvedValue({ data: { ...googleProfile, email_verified: false } });
      if (failure === 'email conflict') repo.existsBy.mockResolvedValue(true);
      if (failure === 'inactive') repo.findOne.mockResolvedValue({ ...profile, isActive: false });
      if (failure === 'provider failure') post.mockRejectedValue(new Error('sensitive upstream detail'));
      const response = await http.get('/api/auth/google/callback')
        .query({ code: 'code', state }).set('Cookie', flow.split(';')[0])
        .expect(302).expect('Location', `${localFrontend}/auth/callback?error=google_auth_failed`);
      expect(cookie(response, 'session')).toBeUndefined();
      expect(repo.save).not.toHaveBeenCalled();
    },
  );

  it('resuelve una carrera de registro solo si el sub ya se guardó', async () => {
    const http = await init();
    const { state, flow } = await start(http);
    repo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(profile);
    const uniqueViolation = Object.assign(new Error('Unique violation'), { code: '23505' });
    repo.save.mockRejectedValue(new QueryFailedError('INSERT', [], uniqueViolation));
    await http.get('/api/auth/google/callback').query({ code: 'code', state })
      .set('Cookie', flow.split(';')[0]).expect(302).expect('Location', `${localFrontend}/auth/callback`);
    expect(repo.findOne).toHaveBeenLastCalledWith({ where: { googleId: 'google-sub' } });
  });

  it('reutiliza una cuenta por sub, emite cookie de producción y limita CORS', async () => {
    const http = await init(true);
    const { state, flow } = await start(http);
    expect(flow).toMatch(/^__Host-pokecircuit_google_flow=/);
    expect(flow).toContain('Secure');
    repo.findOne.mockResolvedValue(profile);
    const response = await http.get('/api/auth/google/callback').query({ code: 'code', state })
      .set('Cookie', flow.split(';')[0]).expect(302).expect('Location', `${productionFrontend}/auth/callback`);
    const session = cookie(response, 'session');
    expect(session).toMatch(/^__Host-pokecircuit_session=/);
    expect(session).toContain('Secure');
    expect(session).toContain('SameSite=None');
    expect(repo.existsBy).not.toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
    await http.get('/api/auth/me').set('Authorization', `Bearer ${jwt.sign({ userId: 7 })}`)
      .set('Origin', productionFrontend).expect(200, profile)
      .expect('Access-Control-Allow-Origin', productionFrontend);
    const untrusted = await http.get('/api/auth/me').set('Origin', 'https://untrusted.example').expect(401);
    expect(untrusted.headers['access-control-allow-origin']).toBeUndefined();
    expect(untrusted.headers['access-control-allow-credentials']).toBeUndefined();
  });
});
