import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TournamentTopPlayerService } from './tournament-top-player.service';
import { NotificationService } from '../notification/notification.service';
import { Tournaments } from '../../db/entities/tournaments.entity';
import { TournamentTopPlayer } from '../../db/entities/tournament-top-player.entity';
import { TournamentTopPlayerPokemon } from '../../db/entities/tournament-top-player-pokemon.entity';
import { Pokemon } from '../../db/entities/list-pokemons.entity';
import { Notification } from '../../db/entities/notification.entity';

describe('consulta del top por torneo', () => {
  it('solicita jugadores por posición y sus Pokémon por slot ascendente', async () => {
    const players = [{ position: 1, pokemons: [{ slot: 1 }, { slot: 2 }] }];
    const find = jest.fn().mockResolvedValue(players);
    const service = new TournamentTopPlayerService({ find } as any, {} as any, {} as any);

    await expect(service.findByTournament(8)).resolves.toEqual(players);
    expect(find).toHaveBeenCalledWith({
      where: { tournamentId: 8 },
      relations: ['tournament', 'pokemons', 'pokemons.pokemon'],
      order: { position: 'ASC', pokemons: { slot: 'ASC' } },
    });
  });
});

describe('creación transaccional de tops', () => {
  const database: any[] = [];
  let staged: any[];
  let failRelations: boolean;
  let failNotification: boolean;
  let existingPositions: number[];
  const pokemon = ['A', 'B', 'C', 'D', 'E', 'F'].map((name, index) => ({
    id: index + 1,
    name,
  }));
  const tournamentRepo = { findOne: jest.fn() };
  const playerRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((data) => data),
    save: jest.fn(async (data) => {
      const item = {
        ...data,
        id: staged.filter((x) => x.type === 'player').length + 1,
      };
      staged.push({ type: 'player', data: item });
      return item;
    }),
  };
  const relationRepo = {
    create: jest.fn((data) => data),
    save: jest.fn(async (data) => {
      if (failRelations) throw new Error('relation failed');
      staged.push({ type: 'relations', data });
      return data;
    }),
  };
  const pokemonRepo = { findBy: jest.fn() };
  const notificationRepo = {
    create: jest.fn((data) => data),
    save: jest.fn(async (data) => {
      if (failNotification) throw new Error('notification failed');
      staged.push({ type: 'notification', data });
      return data;
    }),
  };
  const manager = {
    getRepository: (entity: any) => {
      if (entity === Tournaments) return tournamentRepo;
      if (entity === TournamentTopPlayer) return playerRepo;
      if (entity === TournamentTopPlayerPokemon) return relationRepo;
      if (entity === Pokemon) return pokemonRepo;
      if (entity === Notification) return notificationRepo;
      throw new Error('Unexpected repository');
    },
  };
  const dataSource = {
    transaction: jest.fn(async (callback) => {
      staged = [];
      const result = await callback(manager);
      database.push(...staged);
      return result;
    }),
  };
  const service = new TournamentTopPlayerService(
    {} as any,
    new NotificationService({} as any),
    dataSource as any,
  );
  const bulk = {
    tournamentId: 8,
    formatoTorneo: 'vgc',
    players: [
      { name: 'Uno', lastName: 'Jugador', pokemons: ['D', 'B', 'A', 'C'] },
      { name: 'Dos', lastName: 'Jugador', pokemons: ['A', 'B', 'C', 'D'] },
    ],
  };
  beforeEach(() => {
    jest.clearAllMocks();
    database.length = 0;
    staged = [];
    failRelations = false;
    failNotification = false;
    existingPositions = [];
    tournamentRepo.findOne.mockResolvedValue({ id: 8, nombre: 'Regional' });
    playerRepo.find.mockImplementation(async () =>
      existingPositions.map((position) => ({ position })),
    );
    playerRepo.findOne.mockResolvedValue(null);
    pokemonRepo.findBy.mockResolvedValue([...pokemon].reverse());
  });

  it('guarda todo el top y la notificación preservando el orden de Pokémon', async () => {
    await expect(service.createTop(bulk)).resolves.toEqual({
      message: 'Top registrado correctamente',
    });
    expect(pokemonRepo.findBy).toHaveBeenCalledTimes(1);
    expect(tournamentRepo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
    );
    expect(database.map((item) => item.type)).toEqual([
      'player',
      'relations',
      'player',
      'relations',
      'notification',
    ]);
    expect(database[1].data.map((item) => [item.pokemonId, item.slot])).toEqual(
      [
        [4, 1],
        [2, 2],
        [1, 3],
        [3, 4],
      ],
    );
    expect(database[4].data.message).toContain('Regional');
  });

  it('valida todos los jugadores antes de escribir si falta un Pokémon', async () => {
    const invalid = {
      ...bulk,
      players: [
        bulk.players[0],
        { ...bulk.players[1], pokemons: ['A', 'B', 'C', 'missing'] },
      ],
    };
    await expect(service.createTop(invalid)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(playerRepo.save).not.toHaveBeenCalled();
    expect(database).toHaveLength(0);
  });

  it('no confirma cambios si falla una relación o la notificación', async () => {
    failRelations = true;
    await expect(service.createTop(bulk)).rejects.toThrow('relation failed');
    expect(database).toHaveLength(0);
    expect(notificationRepo.save).not.toHaveBeenCalled();
    failRelations = false;
    failNotification = true;
    await expect(service.createTop(bulk)).rejects.toThrow(
      'notification failed',
    );
    expect(database).toHaveLength(0);
  });

  it('rechaza posiciones ocupadas y torneos inexistentes sin escritura', async () => {
    existingPositions = [2];
    await expect(service.createTop(bulk)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(playerRepo.save).not.toHaveBeenCalled();
    tournamentRepo.findOne.mockResolvedValue(null);
    await expect(service.createTop(bulk)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('revierte el jugador individual si fallan sus relaciones', async () => {
    failRelations = true;
    const dto = {
      tournamentId: 8,
      position: 1,
      firstName: 'Uno',
      lastName: 'Jugador',
      pokemons: pokemon.map((p, index) => ({
        pokemonId: p.id,
        slot: index + 1,
      })),
    };
    await expect(service.create(dto)).rejects.toThrow('relation failed');
    expect(database).toHaveLength(0);
  });
});
