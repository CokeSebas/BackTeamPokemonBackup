import { CONTRACT } from '../src/module/common/http/api-response';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { configureApp } from '../src/app-setup';
import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';
import { ApiKeyGuard } from '../src/auth/api-key.guard';
import { NotificationController } from '../src/module/notification/notification.controller';
import { NotificationService } from '../src/module/notification/notification.service';
import { TournamentAccessGuard } from '../src/module/tournaments/tournament-access.guard';
import { TournamentStandingController } from '../src/module/tournamet-standing/tournament-standing.controller';
import { TournamentStandingService } from '../src/module/tournamet-standing/tournament-standing.service';
import { TournamentRoundsController } from '../src/module/tournament-rounds/tournament-rounds.controller';
import { TournamentRoundsService } from '../src/module/tournament-rounds/tournament-rounds.service';
import { TournamentRoundResultController } from '../src/module/tournament-results/tournament-round-result.controller';
import { TournamentRoundResultService } from '../src/module/tournament-results/tournament-round-result.service';

describe('API HTTP (integración con servicios simulados)', () => {
  let app: INestApplication;
  const createNotification = jest.fn().mockResolvedValue({ id: 1 });
  const save = jest.fn().mockResolvedValue({ ok: true });
  const key = 'test-api-key';

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AppController, NotificationController, TournamentStandingController, TournamentRoundsController, TournamentRoundResultController],
      providers: [AppService,
        { provide: ConfigService, useValue: { get: () => key } },
        { provide: APP_GUARD, useClass: ApiKeyGuard },
        { provide: NotificationService, useValue: { createNotification, getAllNotifications: jest.fn().mockResolvedValue([]) } },
        { provide: TournamentStandingService, useValue: { registerStandingFromHtml: save } },
        { provide: TournamentRoundsService, useValue: { parseAndSave: save } },
        { provide: TournamentRoundResultService, useValue: { parseAndSave: save } },
      ],
    }).overrideGuard(TournamentAccessGuard).useValue({ canActivate: () => true }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
  });

  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());

  it('aplica el prefijo y exige la API key global', async () => {
    await request(app.getHttpServer()).get('/api').expect(401);
    await request(app.getHttpServer()).get('/api').set('x-api-key', key).expect(200, 'Hello World!');
    await request(app.getHttpServer()).get('/').set('x-api-key', key).expect(404);
  });

  it('permite consultar notificaciones con la API key', async () => {
    await request(app.getHttpServer()).get('/api/notification').set('x-api-key', key).expect(200, []);
  });

  it('no permite crear notificaciones por HTTP ni con una API key correcta', async () => {
    const body = { textId: 'test-1', title: 'Título', message: 'Mensaje', link: '/teams', publishDate: '2026-11-27' };
    await request(app.getHttpServer()).post('/api/notification').set('x-api-key', key).send(body).expect(404);
    expect(createNotification).not.toHaveBeenCalled();
  });

  it('negotiates lists and guard errors without changing existing clients', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/notification').set('x-api-key', key).expect(200, []);
    const list = await request(server).get('/api/notification').set('Accept', CONTRACT).set('x-api-key', key).expect(200);
    expect(list.body).toMatchObject({ status: 'success', code: 200, data: [] });
    expect(list.headers.vary).toContain('Accept');
    const error = await request(server).get('/api/notification').set('Accept', CONTRACT).expect(401);
    expect(error.body).toMatchObject({ status: 'error', code: 401, errorCode: 'INVALID_API_KEY', data: null });
  });

  it('normalizes multipart success and errors', async () => {
    const upload = () => request(app.getHttpServer()).post('/api/tournament-rounds/upload-round/1')
      .set('Accept', CONTRACT).set('x-api-key', key);
    const saved = await upload().attach('file', Buffer.from('<html></html>'), 'round.html').expect(201);
    expect(saved.body).toMatchObject({ code: 201, data: { ok: true } });
    const bad = await upload().attach('file', Buffer.from('invalid'), 'round.html').expect(400);
    expect(bad.body).toMatchObject({ code: 400, status: 'error', data: null });
  });

  it.each(['/api/tournament-standing/upload-standing/1', '/api/tournament-rounds/upload-round/1', '/api/tournament-results/upload-results/1'])(
    'valida archivos HTML y limita su tamaño en %s', async (url) => {
      await request(app.getHttpServer()).post(url).set('x-api-key', key).attach('file', Buffer.from('<html><body>Test</body></html>'), 'test.html').expect(201);
      expect(save).toHaveBeenCalledTimes(1);
      await request(app.getHttpServer()).post(url).set('x-api-key', key).attach('file', Buffer.from('texto plano'), 'test.html').expect(400);
      await request(app.getHttpServer()).post(url).set('x-api-key', key).attach('file', Buffer.from('<html></html>'), 'test.txt').expect(400);
      await request(app.getHttpServer()).post(url).set('x-api-key', key).attach('file', Buffer.alloc(1024 * 1024 + 1), 'test.html').expect(413);
      expect(save).toHaveBeenCalledTimes(1);
    },
  );
});
