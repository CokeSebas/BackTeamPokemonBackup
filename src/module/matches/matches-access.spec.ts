import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import * as request from 'supertest';
import { MatchesController } from './matches.controller';
import { MatchesService } from './matches.service';
import { MatchOwnerGuard } from './match-owner.guard';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';

describe('autorización HTTP de partidas', () => {
  let app: INestApplication;
  const jwt = new JwtService({ secret: 'test-secret' });
  const createBulk = jest.fn().mockResolvedValue({ saved: true });
  const getUserTournamentStats = jest.fn().mockResolvedValue([]);
  const saveRun = jest.fn().mockResolvedValue({ saved: true });
  const getRunDetail = jest.fn().mockResolvedValue({ team: [], matches: [] });
  const validMatch = {
    opponentName: 'Rival',
    result: 'win',
    round: 1,
    pokemons: Array.from({ length: 6 }, (_, index) => ({
      id: index + 1,
      name: `Pokemon ${index + 1}`,
    })),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [MatchesController],
      providers: [
        MatchOwnerGuard,
        {
          provide: MatchesService,
          useValue: { createBulk, getUserTournamentStats, saveRun, getRunDetail },
        },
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

  it('permite guardar el equipo solo o junto a una ronda, únicamente al propietario', async () => {
    const token = jwt.sign({ userId: 1 });
    const payload = { userId: 1, tournamentName: 'Torneo', teamPokemonIds: [2, 1] };
    const patchRun = () => request(app.getHttpServer())
      .patch('/matches/run')
      .set('Authorization', `Bearer ${token}`);

    await patchRun().send({ ...payload, userId: 2 }).expect(403);
    await patchRun().send({ ...payload, matches: [validMatch, validMatch] }).expect(400);
    await patchRun().send({ ...payload, teamPokemonIds: null }).expect(400);
    expect(saveRun).not.toHaveBeenCalled();

    await patchRun().send(payload).expect(200);
    await patchRun().send({ ...payload, matches: [validMatch] }).expect(200);
    expect(saveRun).toHaveBeenNthCalledWith(1, expect.objectContaining(payload));
    expect(saveRun).toHaveBeenNthCalledWith(2, expect.objectContaining({
      ...payload, matches: [validMatch],
    }));
  });

  it('restringe el detalle de la run al propietario', async () => {
    const token = jwt.sign({ userId: 1 });
    const detail = () => request(app.getHttpServer())
      .post('/matches/run-detail')
      .set('Authorization', `Bearer ${token}`);

    await detail().send({ userId: 2, name: 'Torneo' }).expect(403);
    expect(getRunDetail).not.toHaveBeenCalled();
    await detail().send({ userId: 1, name: 'Torneo' }).expect(201);
    expect(getRunDetail).toHaveBeenCalledWith(1, 'Torneo');
  });

  it('rechaza peticiones sin JWT o con firma inválida', async () => {
    await request(app.getHttpServer())
      .post('/matches/bulk')
      .send({ userId: 1 })
      .expect(401);
    const token = new JwtService({ secret: 'wrong-secret' }).sign({
      userId: 1,
    });
    await request(app.getHttpServer())
      .post('/matches/bulk')
      .set('Authorization', `Bearer ${token}`)
      .send({ userId: 1 })
      .expect(401);
    expect(createBulk).not.toHaveBeenCalled();
  });

  it('impide registrar partidas para otro usuario y acepta las propias', async () => {
    const token = jwt.sign({ userId: 1 });
    await request(app.getHttpServer())
      .post('/matches/bulk')
      .set('Authorization', `Bearer ${token}`)
      .send({ userId: 2 })
      .expect(403);
    await request(app.getHttpServer())
      .post('/matches/bulk')
      .set('Authorization', `Bearer ${token}`)
      .send({
        userId: 1,
        tournamentName: 'Torneo externo',
        matches: [validMatch],
      })
      .expect(201);
    expect(createBulk).toHaveBeenCalledTimes(1);
    expect(createBulk).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 1 }),
    );
  });

  it('rechaza partidas inválidas antes de guardar', async () => {
    const token = jwt.sign({ userId: 1 });
    for (const matches of [
      [],
      [{ ...validMatch, result: 'unknown' }],
      [{ ...validMatch, round: 0 }],
      [{ ...validMatch, pokemons: [{ id: 1, name: 'A' }] }],
      [{ ...validMatch, pokemons: [null, ...validMatch.pokemons.slice(1)] }],
    ]) {
      await request(app.getHttpServer())
        .post('/matches/bulk')
        .set('Authorization', `Bearer ${token}`)
        .send({ userId: 1, tournamentName: 'Torneo', matches })
        .expect(400);
    }
    expect(createBulk).not.toHaveBeenCalled();
  });

  it('restringe estadísticas y detalle al propietario', async () => {
    const token = jwt.sign({ userId: 1 });
    await request(app.getHttpServer())
      .get('/matches/tournament-users/2')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/matches/tournament-users/1')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    await request(app.getHttpServer())
      .post('/matches/tournament-detail')
      .set('Authorization', `Bearer ${token}`)
      .send({ userId: 2, name: 'Torneo' })
      .expect(403);
    expect(getRunDetail).not.toHaveBeenCalled();
    const tournamentDetail = {
      tournamentName: 'Torneo',
      team: [{ id: 25, name: 'Pikachu', image: null, slot: 1 }],
      matches: [{ id: 1, ...validMatch }],
    };
    getRunDetail.mockResolvedValueOnce(tournamentDetail);
    await request(app.getHttpServer())
      .post('/matches/tournament-detail')
      .set('Authorization', `Bearer ${token}`)
      .send({ userId: 1, name: 'Torneo' })
      .expect(201, tournamentDetail);
    expect(getRunDetail).toHaveBeenCalledWith(1, 'Torneo');
    getRunDetail.mockClear();
    await request(app.getHttpServer())
      .post('/matches/tournament-detail')
      .set('Authorization', `Bearer ${token}`)
      .send({ userId: 1, name: '' })
      .expect(400);
    expect(getRunDetail).not.toHaveBeenCalled();
  });
});
