import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as request from 'supertest';
import { SubFormat } from '../../db/entities/subFormat.entity';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { SubFormatsController } from './subFormats.controller';
import { SubFormatsService } from './subFormats.service';

describe('POST /subformats', () => {
  let app: INestApplication;
  const exists = jest.fn().mockResolvedValue(false);
  const save = jest.fn(async data => ({ ...data, id: 11 }));
  const repo = {
    createQueryBuilder: () => ({ where: () => ({ getExists: exists }) }),
    create: data => data,
    save,
  };
  const manager = { query: jest.fn(), getRepository: () => repo };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SubFormatsController],
      providers: [
        SubFormatsService,
        { provide: MyLoggerService, useValue: { log: jest.fn() } },
        { provide: JwtTokenService, useValue: {
          validateSessionToken: async (token: string) => ({ userId: 1, isAdmin: token === 'admin' }),
        } },
        { provide: getRepositoryToken(SubFormat), useValue: {
          manager: { transaction: fn => fn(manager) },
        } },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => jest.clearAllMocks());
  afterAll(() => app.close());

  const post = () => request(app.getHttpServer()).post('/subformats');
  it('requiere una sesión de administrador', async () => {
    await post().expect(401);
    await post().set('Authorization', 'Bearer user').expect(403);
    expect(manager.query).not.toHaveBeenCalled();
  });
  it.each([{ subFormatName: '  ' }, { subFormatName: 'A', id: 3 }, { subFormatName: 'A', abrevSubFormat: 4 }])(
    'rechaza %j', async body => {
      await post().set('Authorization', 'Bearer admin').send(body).expect(400);
      expect(save).not.toHaveBeenCalled();
    });
  it.each([undefined, null, '  ', ' A '])('normaliza la abreviatura %j', async abrevSubFormat => {
    await post().set('Authorization', 'Bearer admin').send({ subFormatName: ' Reg A ', abrevSubFormat })
      .expect(201, { id: 11, subFormatName: 'Reg A', abrevSubFormat: abrevSubFormat?.trim() || null });
  });
  it('evita duplicados', async () => {
    exists.mockResolvedValueOnce(true);
    await post().set('Authorization', 'Bearer admin').send({ subFormatName: 'Reg A' }).expect(409);
    expect(save).not.toHaveBeenCalled();
  });
});
