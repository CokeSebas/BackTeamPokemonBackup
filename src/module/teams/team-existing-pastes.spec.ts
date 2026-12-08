import { TeamsService } from './teams.service';

describe('búsqueda de Poképastes existentes', () => {
  it('consulta las candidatas únicas en lotes y devuelve coincidencias sin duplicados', async () => {
    const where = jest.fn();
    const builder = {
      select: jest.fn().mockReturnThis(),
      distinct: jest.fn().mockReturnThis(),
      where: where.mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValueOnce([{ url: 'https://pokepast.es/1' }]).mockResolvedValueOnce([{ url: 'https://pokepast.es/1' }, { url: 'https://pokepast.es/500' }]),
    };
    const repository = { createQueryBuilder: jest.fn().mockReturnValue(builder) };
    const service = new TeamsService(repository as any, {} as any, {} as any, {} as any, {} as any);
    const urls = Array.from({ length: 501 }, (_, i) => `https://pokepast.es/${i}`);
    expect(await service.findExistingNormalizedUrlPastes([...urls, urls[0]])).toEqual(['https://pokepast.es/1', 'https://pokepast.es/500']);
    expect(where).toHaveBeenCalledTimes(2);
    expect(where.mock.calls[0][1].urls).toHaveLength(500);
    expect(where.mock.calls[1][1].urls).toEqual([urls[500]]);
    expect(builder.select.mock.calls[0][0]).toContain("split_part(t.url_paste, '?', 1)");
    expect(builder.select.mock.calls[0][0]).toContain('chr(65279)');
  });

  it('no consulta la base de datos si no hay candidatas', async () => {
    const repository = { createQueryBuilder: jest.fn() };
    const service = new TeamsService(repository as any, {} as any, {} as any, {} as any, {} as any);
    await expect(service.findExistingNormalizedUrlPastes([])).resolves.toEqual([]);
    expect(repository.createQueryBuilder).not.toHaveBeenCalled();
  });
});
