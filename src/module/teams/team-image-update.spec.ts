import { TeamsResolver } from './teams.resolver';

describe('actualización de imágenes de equipos', () => {
  const teamsService = { create: jest.fn(), getallTeamsUpdate: jest.fn(), updateTeamPokes: jest.fn() };
  const logger = { log: jest.fn(), error: jest.fn() };
  let resolver: TeamsResolver;

  beforeEach(() => {
    jest.resetAllMocks();
    resolver = new TeamsResolver(teamsService as any, logger as any, {} as any, {} as any, {} as any, {} as any);
    jest.spyOn(resolver, 'getTeamJson').mockResolvedValue({ paste: 'Pikachu' });
    jest.spyOn(resolver, 'getDetailTeam').mockResolvedValue([{ pokeImg: 'pikachu.png' }, { pokeImg: 'raichu.png' }]);
    teamsService.updateTeamPokes.mockResolvedValue(undefined);
  });

  it('al crear un equipo actualiza solo sus imágenes sin consultar equipos pendientes', async () => {
    teamsService.create.mockResolvedValue({ id: 42, urlPaste: 'https://pokepast.es/test', poke1: null });
    const result: any = await resolver.create({} as any);
    expect(result[0].status).toBe('success');
    expect(resolver.getTeamJson).toHaveBeenCalledWith('https://pokepast.es/test/json');
    expect(teamsService.updateTeamPokes).toHaveBeenCalledTimes(1);
    expect(teamsService.updateTeamPokes).toHaveBeenCalledWith(42, 'pikachu.png', 'raichu.png', null, null, null, null);
    expect(teamsService.getallTeamsUpdate).not.toHaveBeenCalled();
  });

  it('conserva las imágenes suministradas al crear el equipo', async () => {
    teamsService.create.mockResolvedValue({ id: 42, poke1: 'existing.png' });
    await resolver.create({} as any);
    expect(resolver.getTeamJson).not.toHaveBeenCalled();
    expect(teamsService.updateTeamPokes).not.toHaveBeenCalled();
  });

  it('mantiene la operación masiva para los equipos pendientes', async () => {
    teamsService.getallTeamsUpdate.mockResolvedValue([
      { id: 1, urlPaste: 'https://pokepast.es/one' },
      { id: 2, urlPaste: 'https://pokepast.es/two' },
    ]);
    const result = await resolver.actualizarPokes();
    expect(result.map(team => team.id)).toEqual([1, 2]);
    expect(teamsService.updateTeamPokes).toHaveBeenCalledTimes(2);
  });

  it('procesa la operación masiva con hasta tres equipos y conserva el orden de respuesta', async () => {
    let active = 0;
    let maxActive = 0;
    teamsService.getallTeamsUpdate.mockResolvedValue(Array.from({ length: 8 }, (_, i) => ({ id: i + 1, urlPaste: `https://pokepast.es/${i}` })));
    (resolver.getTeamJson as jest.Mock).mockImplementation(async (url: string) => {
      active++;
      maxActive = Math.max(maxActive, active);
      if (url.includes('/0/')) await new Promise(resolve => setTimeout(resolve, 15));
      else await new Promise(resolve => setImmediate(resolve));
      active--;
      return { paste: 'Pikachu' };
    });
    const result = await resolver.actualizarPokes();
    expect(maxActive).toBe(3);
    expect(result.map(team => team.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('detiene nuevos equipos y espera los que ya estaban en curso cuando ocurre un error', async () => {
    teamsService.getallTeamsUpdate.mockResolvedValue(Array.from({ length: 5 }, (_, i) => ({ id: i + 1, urlPaste: `https://pokepast.es/${i}` })));
    (resolver.getTeamJson as jest.Mock).mockImplementation(async (url: string) => {
      if (url.includes('/0/')) throw new Error('paste inaccesible');
      await new Promise(resolve => setImmediate(resolve));
      return { paste: 'Pikachu' };
    });
    await expect(resolver.actualizarPokes()).rejects.toThrow('paste inaccesible');
    expect(resolver.getTeamJson).toHaveBeenCalledTimes(3);
    expect(teamsService.updateTeamPokes).toHaveBeenCalledTimes(2);
  });

  it('reutiliza las verificaciones exitosas en la operación masiva', async () => {
    const checkImageExists = jest.fn().mockResolvedValue(true);
    const realResolver = new TeamsResolver(teamsService as any, logger as any, {} as any, { checkImageExists } as any, {} as any, {} as any);
    jest.spyOn(realResolver, 'getTeamJson').mockResolvedValue({ paste: 'Pikachu @ Light Ball\nAbility: Static' });
    teamsService.getallTeamsUpdate.mockResolvedValue([{ id: 1, urlPaste: 'https://pokepast.es/one' }, { id: 2, urlPaste: 'https://pokepast.es/two' }]);
    expect((await realResolver.actualizarPokes()).map(team => team.id)).toEqual([1, 2]);
    expect(checkImageExists).toHaveBeenCalledTimes(1);
  });

  it('procesa solamente los equipos importados y continúa si uno falla', async () => {
    (resolver.getTeamJson as jest.Mock).mockImplementation(async (url: string) => {
      if (url.includes('/bad/')) throw new Error('paste inaccesible');
      return { paste: 'Pikachu' };
    });
    const result = await resolver.updateImportedTeamImages([
      { id: 7, urlPaste: 'https://pokepast.es/one' },
      { id: 8, urlPaste: 'https://pokepast.es/bad' },
      { id: 9, urlPaste: 'https://pokepast.es/three' },
    ] as any);
    expect(result).toEqual({ updated: 2, failedTeamIds: [8] });
    expect(teamsService.updateTeamPokes.mock.calls.map(call => call[0]).sort()).toEqual([7, 9]);
    expect(teamsService.getallTeamsUpdate).not.toHaveBeenCalled();
  });

  it('reutiliza verificaciones de imagen exitosas entre equipos de una importación', async () => {
    const checkImageExists = jest.fn().mockResolvedValue(true);
    const realResolver = new TeamsResolver(teamsService as any, logger as any, {} as any, { checkImageExists } as any, {} as any, {} as any);
    jest.spyOn(realResolver, 'getTeamJson').mockResolvedValue({ paste: 'Pikachu @ Light Ball\nAbility: Static' });
    const result = await realResolver.updateImportedTeamImages([
      { id: 1, urlPaste: 'https://pokepast.es/one' },
      { id: 2, urlPaste: 'https://pokepast.es/two' },
    ] as any);
    expect(result).toEqual({ updated: 2, failedTeamIds: [] });
    expect(checkImageExists).toHaveBeenCalledTimes(1);
    expect(teamsService.updateTeamPokes).toHaveBeenCalledTimes(2);
  });

  it('informa el equipo pendiente cuando no encuentra ninguna imagen', async () => {
    const realResolver = new TeamsResolver(teamsService as any, logger as any, {} as any, { checkImageExists: jest.fn().mockResolvedValue(false) } as any, {} as any, {} as any);
    jest.spyOn(realResolver, 'getTeamJson').mockResolvedValue({ paste: 'Pikachu @ Light Ball' });
    expect(await realResolver.updateImportedTeamImages([{ id: 3, urlPaste: 'https://pokepast.es/three' }] as any))
      .toEqual({ updated: 0, failedTeamIds: [3] });
    expect(teamsService.updateTeamPokes).not.toHaveBeenCalled();
  });

  it('limita a tres los equipos procesados simultáneamente', async () => {
    let active = 0;
    let maxActive = 0;
    (resolver.getTeamJson as jest.Mock).mockImplementation(async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise(resolve => setImmediate(resolve));
      active--;
      return { paste: 'Pikachu' };
    });
    const teams = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, urlPaste: `https://pokepast.es/${i}` }));
    expect(await resolver.updateImportedTeamImages(teams as any)).toEqual({ updated: 8, failedTeamIds: [] });
    expect(maxActive).toBe(3);
  });
});
