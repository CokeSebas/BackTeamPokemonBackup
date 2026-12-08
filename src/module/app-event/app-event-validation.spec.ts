import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppEventController } from './app-event.controller';
import { AppEventService } from './app-event.service';

describe('validación HTTP de eventos de la aplicación', () => {
  let app: INestApplication;
  const createEvent = jest.fn().mockResolvedValue({ id: 1 });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AppEventController],
      providers: [{ provide: AppEventService, useValue: { createEvent } }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());

  it('acepta el formato usado por el frontend con campos nulos', async () => {
    const body = { eventType: 'view_team', teamName: 'Equipo', actionType: null, language: null, userAgent: null };
    await request(app.getHttpServer()).post('/app-events').send(body).expect(201);
    expect(createEvent).toHaveBeenCalledWith({ ...body, userId: null });
  });

  it('acepta un identificador de usuario y campos opcionales válidos', async () => {
    await request(app.getHttpServer()).post('/app-events')
      .send({ userId: 2, eventType: 'login', actionType: 'success', language: 'es', userAgent: 'browser' }).expect(201);
    expect(createEvent).toHaveBeenCalledTimes(1);
  });

  it('acepta hasta 255 caracteres en todos los campos de texto', async () => {
    const value = 'x'.repeat(255);
    const body = { eventType: value, teamName: value, actionType: value, language: value, userAgent: value };
    await request(app.getHttpServer()).post('/app-events').send(body).expect(201);
    expect(createEvent).toHaveBeenCalledWith({ ...body, userId: null });
  });

  it.each([
    {},
    { eventType: null },
    { eventType: '   ' },
    { eventType: 'x'.repeat(256) },
    { eventType: 'view', userId: '2' },
    { eventType: 'view', userId: 2147483648 },
    { eventType: 'view', teamName: 'x'.repeat(256) },
    { eventType: 'view', actionType: 'x'.repeat(256) },
    { eventType: 'view', language: 'x'.repeat(256) },
    { eventType: 'view', userAgent: 'x'.repeat(256) },
    { eventType: 'view', userAgent: 10 },
  ])('rechaza datos inválidos antes de guardarlos: %j', async (body) => {
    await request(app.getHttpServer()).post('/app-events').send(body).expect(400);
    expect(createEvent).not.toHaveBeenCalled();
  });
});
