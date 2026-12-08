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
  const getTournamentDetail = jest.fn().mockResolvedValue([]);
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
          useValue: { createBulk, getUserTournamentStats, getTournamentDetail },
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
    await request(app.getHttpServer())
      .post('/matches/tournament-detail')
      .set('Authorization', `Bearer ${token}`)
      .send({ userId: 1, name: 'Torneo' })
      .expect(201);
    expect(getTournamentDetail).toHaveBeenCalledWith(1, 'Torneo');
    getTournamentDetail.mockClear();
    await request(app.getHttpServer())
      .post('/matches/tournament-detail')
      .set('Authorization', `Bearer ${token}`)
      .send({ userId: 1, name: '' })
      .expect(400);
    expect(getTournamentDetail).not.toHaveBeenCalled();
  });
});
