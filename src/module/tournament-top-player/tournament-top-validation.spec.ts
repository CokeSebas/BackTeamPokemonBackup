import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as request from 'supertest';
import { User } from '../../db/entities/user.entity';
import { Tournaments } from '../../db/entities/tournaments.entity';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { TournamentAccessGuard } from '../tournaments/tournament-access.guard';
import { TournamentTopPlayerController } from './tournament-top-player.controller';
import { TournamentTopPlayerService } from './tournament-top-player.service';

describe('validación HTTP de tops', () => {
  let app: INestApplication;
  const jwt = new JwtService({ secret: 'test-secret' });
  const createTop = jest.fn().mockResolvedValue({ message: 'ok' });
  const create = jest.fn().mockResolvedValue({ id: 1 });
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [TournamentTopPlayerController],
      providers: [TournamentAccessGuard,
        { provide: TournamentTopPlayerService, useValue: { createTop, create } },
        { provide: JwtTokenService, useValue: { validateSessionToken: (token: string) => jwt.verify(token) } },
        { provide: getRepositoryToken(User), useValue: { findOne: jest.fn().mockResolvedValue({ id: 1, isOrganizer: true }) } },
        { provide: getRepositoryToken(Tournaments), useValue: { findOne: jest.fn().mockResolvedValue({ id: 7, userId: 1 }) } }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());
  const token = () => `Bearer ${jwt.sign({ userId: 1 })}`;
  const player = { name: 'Jugador', lastName: '', pokemons: ['A', 'B', 'C', 'D', 'E', 'F'] };

  it('acepta el ID como texto y los seis Pokémon del frontend', async () => {
    await request(app.getHttpServer()).post('/tournament-top-players/bulk').set('Authorization', token())
      .send({ tournamentId: '7', formatoTorneo: 'vgc', players: [player] }).expect(201);
    expect(createTop).toHaveBeenCalledWith(expect.objectContaining({ tournamentId: 7, players: [expect.objectContaining(player)] }));
  });
  it('acepta equipos más pequeños que admite el servicio para VGC y TCG', async () => {
    for (const [format, pokemons] of [['vgc', ['A', 'B', 'C', 'D']], ['tcg', ['A']]] as const) {
      await request(app.getHttpServer()).post('/tournament-top-players/bulk').set('Authorization', token())
        .send({ tournamentId: 7, formatoTorneo: format, players: [{ ...player, pokemons }] }).expect(201);
    }
  });
  it.each([
    { tournamentId: '7', formatoTorneo: 'bad', players: [player] },
    { tournamentId: '7', formatoTorneo: 'vgc', players: [] },
    { tournamentId: '7', formatoTorneo: 'vgc', players: [{ ...player, pokemons: ['A', 3] }] },
    { tournamentId: '7', formatoTorneo: 'vgc', players: [{ ...player, name: null }] },
    { tournamentId: '7', formatoTorneo: 'vgc', players: [null] },
  ])('rechaza datos inválidos sin llamar al servicio', async payload => {
    await request(app.getHttpServer()).post('/tournament-top-players/bulk').set('Authorization', token()).send(payload).expect(400);
    expect(createTop).not.toHaveBeenCalled();
  });
  it('valida los Pokémon y posiciones del registro individual', async () => {
    const pokemons = Array.from({ length: 6 }, (_, index) => ({ pokemonId: index + 1, slot: index + 1 }));
    await request(app.getHttpServer()).post('/tournament-top-players').set('Authorization', token())
      .send({ tournamentId: '7', position: 1, firstName: 'Jugador', lastName: '', pokemons }).expect(201);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ tournamentId: 7 }));
    create.mockClear();
    pokemons[0].slot = 7;
    await request(app.getHttpServer()).post('/tournament-top-players').set('Authorization', token())
      .send({ tournamentId: '7', position: 1, firstName: 'Jugador', lastName: '', pokemons }).expect(400);
    expect(create).not.toHaveBeenCalled();
  });
});
