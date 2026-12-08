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

  it('valida y acepta notificaciones con el formato de la entidad', async () => {
    const body = { textId: 'test-1', title: 'Título', message: 'Mensaje', link: '/teams', publishDate: '2026-11-27' };
    await request(app.getHttpServer()).post('/api/notification').set('x-api-key', key).send(body).expect(201);
    expect(createNotification).toHaveBeenCalledWith(body);
    await request(app.getHttpServer()).post('/api/notification').set('x-api-key', key).send({ ...body, publishDate: 'inválida' }).expect(400);
    await request(app.getHttpServer()).post('/api/notification').set('x-api-key', key).send({ ...body, title: 'x'.repeat(256) }).expect(400);
    expect(createNotification).toHaveBeenCalledTimes(1);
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
