import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as request from 'supertest';
import { User } from '../../db/entities/user.entity';
import { Tournaments } from '../../db/entities/tournaments.entity';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { TournamentAccessGuard } from './tournament-access.guard';
import { TournamentsController } from './tournaments.controller';
import { TournamentResolver } from './tournament.resolver';
import { TournamentsService } from './tournaments.service';

describe('creación HTTP de torneos', () => {
  let app: INestApplication;
  const jwt = new JwtService({ secret: 'test-secret' });
  const users = { findOne: jest.fn() };
  const tournaments = { findOne: jest.fn(), create: jest.fn(data => data), save: jest.fn(data => Promise.resolve(data)) };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [TournamentsController],
      providers: [TournamentAccessGuard, TournamentResolver, TournamentsService,
        { provide: getRepositoryToken(User), useValue: users },
        { provide: getRepositoryToken(Tournaments), useValue: tournaments },
        { provide: JwtTokenService, useValue: { validateSessionToken: (token: string) => jwt.verify(token) } },
        { provide: MyLoggerService, useValue: { log: jest.fn(), verbose: jest.fn() } }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => { jest.clearAllMocks(); users.findOne.mockResolvedValue({ id: 1 }); });
  afterAll(async () => app.close());

  const tournament = { nombre: 'Regional', tipo_torneo: 'VGC', fecha_torneo: '2026-11-22', formato_torneo: 'vgc' };

  it('rechaza tokens ausentes, falsificados y usuarios inexistentes', async () => {
    await request(app.getHttpServer()).post('/tournaments').send(tournament).expect(401);
    const invalid = new JwtService({ secret: 'wrong' }).sign({ userId: 1 });
    await request(app.getHttpServer()).post('/tournaments').set('Authorization', `Bearer ${invalid}`).send(tournament).expect(401);
    users.findOne.mockResolvedValueOnce(null);
    await request(app.getHttpServer()).post('/tournaments').set('Authorization', `Bearer ${jwt.sign({ userId: 1 })}`).send(tournament).expect(401);
    expect(tournaments.save).not.toHaveBeenCalled();
  });

  it('impide suplantar al propietario, incluso mediante propiedades adicionales', async () => {
    const token = jwt.sign({ userId: 1 });
    await request(app.getHttpServer()).post('/tournaments').set('Authorization', `Bearer ${token}`).send({ ...tournament, user_id: 2 }).expect(403);
    expect(tournaments.save).not.toHaveBeenCalled();
    await request(app.getHttpServer()).post('/tournaments').set('Authorization', `Bearer ${token}`).send({ ...tournament, user_id: 1, userId: 2 }).expect(200);
    expect(tournaments.save).toHaveBeenCalledWith(expect.objectContaining({ userId: 1 }));
    expect(tournaments.save.mock.calls[0][0]).not.toHaveProperty('user_id');
  });

  it('acepta la fecha y el userId enviados por el frontend', async () => {
    const token = jwt.sign({ userId: 1 });
    await request(app.getHttpServer()).post('/tournaments').set('Authorization', `Bearer ${token}`)
      .send({ ...tournament, userId: 1 }).expect(200);
    expect(tournaments.save).toHaveBeenCalledWith(expect.objectContaining({ userId: 1, fecha_torneo: '2026-11-22' }));
  });

  it.each([
    { ...tournament, nombre: '' },
    { ...tournament, fecha_torneo: '2026-02-30' },
    { ...tournament, fecha_torneo: 'not-a-date' },
    { ...tournament, formato_torneo: null },
    { ...tournament, userId: 'invalid' },
  ])('rechaza datos de torneo inválidos sin guardar', async payload => {
    const token = jwt.sign({ userId: 1 });
    await request(app.getHttpServer()).post('/tournaments').set('Authorization', `Bearer ${token}`).send(payload).expect(400);
    expect(tournaments.save).not.toHaveBeenCalled();
  });
});
