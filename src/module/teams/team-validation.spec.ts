import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { BulkOperationGuard } from '../../auth/bulk-operation.guard';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { TeamAccessGuard } from './team-access.guard';
import { TeamsController } from './teams.controller';
import { TeamsResolver } from './teams.resolver';
import { TeamsService } from './teams.service';

describe('validación HTTP de equipos', () => {
  let app: INestApplication;
  const jwt = new JwtService({ secret: 'test-secret' });
  const teams = { findOne: jest.fn().mockResolvedValue({ id: 9, userId: 1 }) };
  const resolver = {
    create: jest.fn().mockResolvedValue([{ status: 'success', code: 200 }]),
    editTeam: jest
      .fn()
      .mockResolvedValue([{ status: 'success', code: 200, data: {} }]),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [TeamsController],
      providers: [
        TeamAccessGuard,
        BulkOperationGuard,
        { provide: ConfigService, useValue: { get: () => 'bulk-secret' } },
        { provide: TeamsResolver, useValue: resolver },
        { provide: TeamsService, useValue: teams },
        { provide: MyLoggerService, useValue: { log: jest.fn() } },
        {
          provide: JwtTokenService,
          useValue: {
            validateSessionToken: (token: string) => jwt.verify(token),
          },
        },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());
  const token = () => `Bearer ${jwt.sign({ userId: 1 })}`;
  const team = {
    teamName: 'Mi equipo',
    rawInput: 'Pikachu @ Light Ball',
    urlPaste: null,
    showdownText: 'Pikachu @ Light Ball',
    formatId: 1,
    subFormatId: 7,
    dateCreated: '2026-11-24T12:00:00.000Z',
    userId: 1,
    isPublic: false,
    descUso: '',
    codeRental: '',
  };

  it('acepta los formatos del formulario de Showdown y Poképaste', async () => {
    await request(app.getHttpServer())
      .post('/teams')
      .set('Authorization', token())
      .send(team)
      .expect(200);
    await request(app.getHttpServer())
      .post('/teams')
      .set('Authorization', token())
      .send({
        ...team,
        urlPaste: 'https://pokepast.es/example',
        rawInput: 'https://pokepast.es/example',
        showdownText: null,
      })
      .expect(200);
    expect(resolver.create).toHaveBeenCalledTimes(2);
  });
  it.each([
    { ...team, teamName: '' },
    { ...team, formatId: '1' },
    { ...team, isPublic: 'false' },
    { ...team, rawInput: '' },
    { ...team, dateCreated: 'invalid' },
  ])('rechaza datos inválidos sin crear el equipo', async (payload) => {
    await request(app.getHttpServer())
      .post('/teams')
      .set('Authorization', token())
      .send(payload)
      .expect(400);
    expect(resolver.create).not.toHaveBeenCalled();
  });
  it('acepta cambios parciales, ignora campos no editables y mantiene el control de propietario', async () => {
    await request(app.getHttpServer())
      .post('/teams/edit/9')
      .set('Authorization', token())
      .send({ teamName: 'Otro nombre', isPublic: true, id: 100 })
      .expect(200);
    expect(resolver.editTeam).toHaveBeenCalledWith(
      9,
      expect.objectContaining({ teamName: 'Otro nombre', isPublic: true }),
      1,
    );
    expect(resolver.editTeam.mock.calls[0][1]).not.toHaveProperty('id');
    resolver.editTeam.mockClear();
    await request(app.getHttpServer())
      .post('/teams/edit/9')
      .set('Authorization', token())
      .send({ userId: 2 })
      .expect(403);
    await request(app.getHttpServer())
      .post('/teams/edit/9')
      .set('Authorization', token())
      .send({ isPublic: 'true' })
      .expect(400);
    expect(resolver.editTeam).not.toHaveBeenCalled();
  });
});
