import { TeamsResolver } from './teams.resolver';
import { TeamsService } from './teams.service';

describe('team detail visits', () => {
  const team = { userId: 7, subformat: { id: 1 }, urlPaste: 'https://pokepast.es/0123456789abcdef' };
  const query = jest.fn();
  const logger = { log: jest.fn(), warn: jest.fn() };
  const service = new TeamsService({ query } as any, logger as any, null, null, null);
  const resolver = new TeamsResolver(service, logger as any, null, null, null, null);

  beforeEach(() => {
    jest.clearAllMocks();
    query.mockResolvedValue([[{ views_count: '42' }], 1]);
    jest.spyOn(service, 'findOneJoin').mockResolvedValue(team as any);
    jest.spyOn(resolver, 'getTeamJson').mockResolvedValue({ paste: 'Ditto' } as any);
    jest.spyOn(resolver, 'getDetailTeam').mockResolvedValue({ pokemons: [] } as any);
  });

  it('increments the same counter for public and owner views', async () => {
    const [publicView] = await resolver.getTeamById(12, true);
    const [privateView] = await resolver.getUserTeam(12, 7, true);
    expect(publicView.data).toHaveProperty('viewsCount', '42');
    expect(privateView.data).not.toHaveProperty('viewsCount');
    expect(query).toHaveBeenCalledTimes(2);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('views_count + 1'), [12]);
  });

  it('skips sheets, denied access, missing teams and failed loads', async () => {
    await resolver.getTeamById(12);
    await resolver.getUserTeam(12, 8, true);
    jest.mocked(service.findOneJoin).mockResolvedValueOnce(null);
    await resolver.getTeamById(12, true);
    jest.mocked(resolver.getTeamJson).mockRejectedValueOnce(new Error('offline'));
    await expect(resolver.getTeamById(12, true)).rejects.toThrow('offline');
    expect(query).not.toHaveBeenCalled();
  });

  it('keeps the team available when counting fails', async () => {
    query.mockRejectedValueOnce(new Error('unavailable'));
    const [response] = await resolver.getUserTeam(12, 7, true);
    expect(response.status).toBe('success');
    expect(logger.warn).toHaveBeenCalled();
  });
});
