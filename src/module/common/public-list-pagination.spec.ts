import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { PokemonController } from '../pokemon/pokemon.controller';
import { PokemonResolver } from '../pokemon/pokemon.resolver';
import { PokemonService } from '../pokemon/pokemon.service';
import { TeamsController } from '../teams/teams.controller';
import { TeamsResolver } from '../teams/teams.resolver';
import { TeamsService } from '../teams/teams.service';
import { MyLoggerService } from './logger/myLogger.service';
import { searchPattern } from './public-list-search';
import { PokemonAccessGuard } from '../pokemon/pokemon-access.guard';
import { TeamAccessGuard } from '../teams/team-access.guard';
import { BulkOperationGuard } from '../../auth/bulk-operation.guard';

describe('paginación de listas públicas', () => {
  let app: INestApplication;
  const response = [{ message: 'ok', status: 'success', code: 200, data: [] }];
  const pokemonResolver = { getAll: jest.fn().mockResolvedValue(response) };
  const teamsResolver = { getAll: jest.fn().mockResolvedValue(response) };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PokemonController, TeamsController],
      providers: [
        { provide: PokemonResolver, useValue: pokemonResolver },
        { provide: TeamsResolver, useValue: teamsResolver },
        { provide: PokemonService, useValue: {} },
        { provide: TeamsService, useValue: {} },
        { provide: MyLoggerService, useValue: { log: jest.fn() } },
      ],
    }).overrideGuard(PokemonAccessGuard).useValue({ canActivate: () => true })
      .overrideGuard(TeamAccessGuard).useValue({ canActivate: () => true })
      .overrideGuard(BulkOperationGuard).useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());

  it.each(['/teams', '/pokemon'])('valida y transforma los parámetros de %s', async (path) => {
    await request(app.getHttpServer()).get(path).query({ page: 2, limit: 10, search: 'Pikachu', subFormatId: 7 }).expect(200);
    const resolver = path === '/teams' ? teamsResolver : pokemonResolver;
    expect(resolver.getAll).toHaveBeenCalledWith(expect.objectContaining({ page: 2, limit: 10, search: 'Pikachu', subFormatId: 7 }));
  });

  it.each(['/teams', '/pokemon'])('rechaza páginas y tamaños inválidos en %s', async (path) => {
    for (const query of [{ page: 0 }, { page: 1.5 }, { page: 'x' }, { limit: 101 }, { limit: 0 }, { subFormatId: -1 }]) {
      await request(app.getHttpServer()).get(path).query(query).expect(400);
    }
  });

  it('escapa comodines de búsqueda y normaliza acentos', () => {
    expect(searchPattern('  Flabébé_100%  ')).toBe('%flabebe\\_100\\%%');
  });
});

describe.each([
  ['equipos', TeamsService, 't', 't.is_public = :isPublic'],
  ['pokémon', PokemonService, 'p', 'p.is_public = :isPublic'],
] as const)('consulta paginada de %s', (_name, Service, alias, publicCondition) => {
  it('filtra antes de contar y limita la consulta', async () => {
    const builder: any = {};
    for (const method of ['innerJoinAndSelect', 'where', 'andWhere', 'orderBy', 'skip', 'take']) builder[method] = jest.fn().mockReturnValue(builder);
    builder.getManyAndCount = jest.fn().mockResolvedValue([[{ id: 4 }], 21]);
    const repository = { createQueryBuilder: jest.fn().mockReturnValue(builder) };
    const service = new (Service as any)(repository, { log: jest.fn() }, {}, {}, {});
    const result = await service.findPublicPage({ page: 2, limit: 10, search: 'Pika', subFormatId: 7 });
    expect(builder.where).toHaveBeenCalledWith(publicCondition, { isPublic: true });
    expect(builder.andWhere).toHaveBeenCalledWith('s.id = :subFormatId', { subFormatId: 7 });
    expect(builder.andWhere).toHaveBeenCalledWith(expect.stringContaining('LIKE :search'), { search: '%pika%' });
    expect(builder.orderBy).toHaveBeenCalledWith(`${alias}.id`, 'DESC');
    expect(builder.skip).toHaveBeenCalledWith(10);
    expect(builder.take).toHaveBeenCalledWith(10);
    expect(result).toEqual({ items: [{ id: 4 }], total: 21, page: 2, limit: 10, totalPages: 3 });
  });
});

describe.each([
  ['equipos', TeamsResolver],
  ['pokémon', PokemonResolver],
] as const)('respuesta de %s', (_name, Resolver) => {
  it('mantiene la respuesta anterior sin parámetros y agrega metadatos al paginar', async () => {
    const service = {
      findAllJoin: jest.fn().mockResolvedValue([]),
      findPublicPage: jest.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 10, totalPages: 0 }),
    };
    const resolver = new (Resolver as any)(service, { log: jest.fn() });
    const [legacy] = await resolver.getAll();
    expect(legacy).not.toHaveProperty('pagination');
    expect(service.findAllJoin).toHaveBeenCalledTimes(1);
    const [paged] = await resolver.getAll({ page: 1 });
    expect(paged).toMatchObject({ data: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } });
    expect(service.findPublicPage).toHaveBeenCalledWith({ page: 1 });
  });
});
