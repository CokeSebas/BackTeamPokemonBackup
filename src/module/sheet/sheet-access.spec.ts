import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { ApiKeyGuard } from '../../auth/api-key.guard';
import { BulkOperationGuard } from '../../auth/bulk-operation.guard';
import { SheetController } from './sheet.controller';
import { SheetService } from './sheet.service';

describe('acceso HTTP a la carga masiva', () => {
  let app: INestApplication;
  let bulkToken: string | undefined = 'bulk-test-secret';
  const sync = jest.fn().mockResolvedValue({ totalNewTeams: 0 });
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SheetController],
      providers: [BulkOperationGuard,
        { provide: APP_GUARD, useClass: ApiKeyGuard },
        { provide: SheetService, useValue: { syncFromGoogleSheet: sync } },
        { provide: ConfigService, useValue: { get: (key: string) => key === 'API_KEY' ? 'api-test-secret' : bulkToken } }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => { jest.clearAllMocks(); bulkToken = 'bulk-test-secret'; });
  afterAll(async () => app.close());

  it('requiere tanto la API key como el token independiente', async () => {
    await request(app.getHttpServer()).post('/sheet/sync-sheet').set('x-bulk-operation-token', bulkToken).send({}).expect(401);
    await request(app.getHttpServer()).post('/sheet/sync-sheet').set('x-api-key', 'api-test-secret').send({}).expect(401);
    await request(app.getHttpServer()).post('/sheet/sync-sheet').set('x-api-key', 'api-test-secret').set('x-bulk-operation-token', 'wrong').send({}).expect(401);
    expect(sync).not.toHaveBeenCalled();
  });

  it('permite sincronizar con ambas credenciales', async () => {
    await request(app.getHttpServer()).post('/sheet/sync-sheet')
      .set('x-api-key', 'api-test-secret').set('x-bulk-operation-token', bulkToken)
      .send({ url: 'https://example.com/sheet.csv', subFormatId: 7 }).expect(201);
    expect(sync).toHaveBeenCalledWith('https://example.com/sheet.csv', 7);
  });

  it.each([
    {},
    { url: '   ', subFormatId: 7 },
    { url: 'https://docs.google.com/sheet', subFormatId: 0 },
    { url: 'https://docs.google.com/sheet', subFormatId: 1.5 },
    { url: 'https://docs.google.com/sheet', subFormatId: '7' },
  ])('rechaza datos inválidos antes de sincronizar: %j', async (body) => {
    await request(app.getHttpServer()).post('/sheet/sync-sheet')
      .set('x-api-key', 'api-test-secret').set('x-bulk-operation-token', bulkToken)
      .send(body).expect(400);
    expect(sync).not.toHaveBeenCalled();
  });

  it('mantiene la operación deshabilitada si no se configura el token', async () => {
    bulkToken = undefined;
    await request(app.getHttpServer()).post('/sheet/sync-sheet')
      .set('x-api-key', 'api-test-secret').set('x-bulk-operation-token', 'anything').send({}).expect(503);
    expect(sync).not.toHaveBeenCalled();
  });
});
