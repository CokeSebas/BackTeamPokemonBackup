import { PokemonService } from '../pokemon/pokemon.service';
import { TeamsService } from '../teams/teams.service';

describe('consultas de la página de inicio', () => {
  const logger = { log: jest.fn() } as any;

  function queryFixture() {
    const query = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    const repository = { createQueryBuilder: jest.fn().mockReturnValue(query) };
    return { query, repository };
  }

  it('consulta hasta nueve Pokémon públicos, del más reciente al más antiguo', async () => {
    const { query, repository } = queryFixture();
    const service = new PokemonService(repository as any, logger, {} as any);
    await service.findAllPokesHomeJoin();
    expect(query.where).toHaveBeenCalledWith('p.isPublic = :isPublic', { isPublic: true });
    expect(query.orderBy).toHaveBeenCalledWith('p.id', 'DESC');
    expect(query.limit).toHaveBeenCalledWith(9);
    expect(query.getMany).toHaveBeenCalledTimes(1);
  });

  it('consulta hasta doce equipos públicos, del más reciente al más antiguo', async () => {
    const { query, repository } = queryFixture();
    const service = new TeamsService(repository as any, logger, {} as any, {} as any, {} as any);
    await service.findAllHomeJoin();
    expect(query.where).toHaveBeenCalledWith('t.is_public = :isPublic', { isPublic: true });
    expect(query.orderBy).toHaveBeenCalledWith('t.id', 'DESC');
    expect(query.limit).toHaveBeenCalledWith(12);
    expect(query.getMany).toHaveBeenCalledTimes(1);
  });
});
