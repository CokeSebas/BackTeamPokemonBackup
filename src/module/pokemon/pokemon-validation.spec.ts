import { BadRequestException, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { PokemonAccessGuard } from './pokemon-access.guard';
import { PokemonController } from './pokemon.controller';
import { PokemonResolver } from './pokemon.resolver';
import { PokemonService } from './pokemon.service';

describe('validación HTTP de Pokémon', () => {
  let app: INestApplication;
  const jwt = new JwtService({ secret: 'test-secret' });
  const pokemon = {
    findOne: jest.fn().mockResolvedValue({ id: 5, userId: 1 }),
  };
  const resolver = {
    create: jest.fn().mockResolvedValue([{ status: 'success', code: 200 }]),
    editPokemon: jest
      .fn()
      .mockResolvedValue([{ code: 200, data: { status: 'success' } }]),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PokemonController],
      providers: [
        PokemonAccessGuard,
        { provide: PokemonService, useValue: pokemon },
        { provide: PokemonResolver, useValue: resolver },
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
  const payload = {
    pasteSd: 'Pikachu @ Light Ball',
    userId: 1,
    subFormatId: 7,
    isPublic: false,
    spreadUse: '',
    teamMates: '',
    calculosPrincipales: '',
    nickPoke: '',
  };
  it('acepta la entrada de Showdown utilizada por el frontend', async () => {
    await request(app.getHttpServer())
      .post('/pokemon')
      .set('Authorization', token())
      .send(payload)
      .expect(200);
    expect(resolver.create).toHaveBeenCalledWith(
      expect.objectContaining({ pasteSd: payload.pasteSd, subFormatId: 7 }),
    );
  });
  it.each([
    { ...payload, pasteSd: '   ' },
    { ...payload, subFormatId: 0 },
    { ...payload, isPublic: 'false' },
    { ...payload, spreadUse: 4 },
  ])('rechaza entrada inválida antes de crear', async (invalid) => {
    await request(app.getHttpServer())
      .post('/pokemon')
      .set('Authorization', token())
      .send(invalid)
      .expect(400);
    expect(resolver.create).not.toHaveBeenCalled();
  });
  it('requiere el texto de Showdown al editar e impide cambiar de propietario', async () => {
    await request(app.getHttpServer())
      .post('/pokemon/edit/5')
      .set('Authorization', token())
      .send({ pasteSd: payload.pasteSd, isPublic: true, id: 200 })
      .expect(200);
    expect(resolver.editPokemon.mock.calls[0][1]).not.toHaveProperty('id');
    resolver.editPokemon.mockClear();
    await request(app.getHttpServer())
      .post('/pokemon/edit/5')
      .set('Authorization', token())
      .send({ isPublic: true })
      .expect(400);
    await request(app.getHttpServer())
      .post('/pokemon/edit/5')
      .set('Authorization', token())
      .send({ pasteSd: payload.pasteSd, userId: 2 })
      .expect(403);
    expect(resolver.editPokemon).not.toHaveBeenCalled();
  });
});

describe('estructura mínima del texto de Showdown', () => {
  it('procesa el formato actual sin Tera Type ni IVs', async () => {
    const resolver = new PokemonResolver({} as any, { log: jest.fn() } as any, { checkImageExists: jest.fn().mockResolvedValue(true) } as any, {} as any);
    const pasteSd = ['Primarina @ Life Orb', 'Ability: Liquid Voice', 'EVs: 15 HP / 11 Def / 17 SpA / 23 Spe', 'Modest Nature', '- Hyper Voice', '- Moonblast', '- Icy Wind', '- Protect'].join('\n');
    expect(await resolver.preparePokemon({ pasteSd, userId: 1, subFormatId: 7 })).toEqual(expect.objectContaining({
      name: 'Primarina', item: 'Life Orb', ability: 'Liquid Voice', teraType: '',
      evsHp: 15, evsAtk: 0, evsDef: 11, evsSpa: 17, evsSpd: 0, evsSpe: 23,
      ivsHp: 31, ivsAtk: 31, ivsDef: 31, ivsSpa: 31, ivsSpd: 31, ivsSpe: 31,
      nature: 'Modest', move1: 'Hyper Voice', move2: 'Moonblast', move3: 'Icy Wind', move4: 'Protect',
    }));
  });

  it('acepta SPs y Tera Type sin requerir IVs', async () => {
    const resolver = new PokemonResolver({} as any, { log: jest.fn() } as any, { checkImageExists: jest.fn().mockResolvedValue(true) } as any, {} as any);
    const pasteSd = ['Pikachu @ Light Ball', 'Ability: Static', 'Tera Type: Normal', 'SPs: 10 HP / 10 Atk / 10 Def / 10 SpA / 10 SpD / 10 Spe', 'Timid Nature', '- Move 1', '- Move 2', '- Move 3', '- Move 4'].join('\n');
    expect(await resolver.preparePokemon({ pasteSd })).toEqual(expect.objectContaining({ teraType: 'Normal', evsHp: 10, evsAtk: 10, evsSpe: 10, ivsAtk: 31, move4: 'Move 4' }));
  });
  it('rechaza texto incompleto con un error de entrada', async () => {
    const resolver = new PokemonResolver(
      {} as any,
      { log: jest.fn() } as any,
      {} as any,
      {} as any,
    );
    await expect(
      resolver.preparePokemon({ pasteSd: 'Pikachu @ Light Ball' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('procesa un texto completo con EVs, IVs y cuatro movimientos', async () => {
    const imageValidator = {
      checkImageExists: jest.fn().mockResolvedValue(true),
    };
    const resolver = new PokemonResolver(
      {} as any,
      { log: jest.fn() } as any,
      imageValidator as any,
      {} as any,
    );
    const pasteSd = [
      'Pikachu @ Light Ball',
      'Ability: Lightning Rod',
      'Tera Type: Electric',
      'EVs: 252 SpA / 4 SpD / 252 Spe',
      'Timid Nature',
      'IVs: 0 Atk',
      '- Thunderbolt',
      '- Protect',
      '- Volt Switch',
      '- Grass Knot',
    ].join('\n');
    const result = await resolver.preparePokemon({
      pasteSd,
      userId: 1,
      subFormatId: 7,
      isPublic: false,
    });
    expect(result).toEqual(
      expect.objectContaining({
        name: 'Pikachu',
        ability: 'Lightning Rod',
        teraType: 'Electric',
        ivsAtk: 0,
        move4: 'Grass Knot',
        userId: 1,
      }),
    );
  });
});
