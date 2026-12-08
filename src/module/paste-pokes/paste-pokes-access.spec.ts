import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { ApiKeyGuard } from '../../auth/api-key.guard';
import { BulkOperationGuard } from '../../auth/bulk-operation.guard';
import { PastePokesController } from './paste-pokes.controller';
import { PastePokesService } from './paste-pokes.service';

describe('acceso HTTP a la importación administrativa de Poképaste', () => {
  let app: INestApplication;
  let token: string | undefined = 'bulk-test-secret';
  const importPaste = jest.fn().mockResolvedValue(undefined);
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PastePokesController],
      providers: [BulkOperationGuard, { provide: APP_GUARD, useClass: ApiKeyGuard },
        { provide: PastePokesService, useValue: { importPaste } },
        { provide: ConfigService, useValue: { get: (key: string) => key === 'API_KEY' ? 'api-test-secret' : token } }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => { jest.clearAllMocks(); token = 'bulk-test-secret'; });
  afterAll(async () => app.close());

  it('requiere la API key y el token especial', async () => {
    await request(app.getHttpServer()).post('/paste-pokes/import').set('x-bulk-operation-token', token).send({}).expect(401);
    await request(app.getHttpServer()).post('/paste-pokes/import').set('x-api-key', 'api-test-secret').send({}).expect(401);
    await request(app.getHttpServer()).post('/paste-pokes/import').set('x-api-key', 'api-test-secret').set('x-bulk-operation-token', 'wrong').send({}).expect(401);
    expect(importPaste).not.toHaveBeenCalled();
  });
  it('importa para el usuario 2 con ambas credenciales', async () => {
    await request(app.getHttpServer()).post('/paste-pokes/import').set('x-api-key', 'api-test-secret')
      .set('x-bulk-operation-token', token).send({ url: 'https://pokepast.es/test', subformat: 7 }).expect(201);
    expect(importPaste).toHaveBeenCalledWith('https://pokepast.es/test', 7, 2);
  });
  it.each([
    {},
    { url: '   ', subformat: 7 },
    { url: 'https://pokepast.es/test', subformat: -1 },
    { url: 'https://pokepast.es/test', subformat: 1.5 },
    { url: 'https://pokepast.es/test', subformat: '7' },
  ])('rechaza datos inválidos antes de importar: %j', async (body) => {
    await request(app.getHttpServer()).post('/paste-pokes/import')
      .set('x-api-key', 'api-test-secret').set('x-bulk-operation-token', token)
      .send(body).expect(400);
    expect(importPaste).not.toHaveBeenCalled();
  });
  it('bloquea la importación si no existe token configurado', async () => {
    token = undefined;
    await request(app.getHttpServer()).post('/paste-pokes/import').set('x-api-key', 'api-test-secret')
      .set('x-bulk-operation-token', 'anything').send({}).expect(503);
    expect(importPaste).not.toHaveBeenCalled();
  });
});
