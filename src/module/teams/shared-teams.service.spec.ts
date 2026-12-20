import { NotFoundException } from '@nestjs/common';
import { SharedTeamsService } from './shared-teams.service';
import { TeamsResolver } from './teams.resolver';

describe('SharedTeamsService', () => {
  const query = jest.fn();
  const createEvent = jest.fn();
  const team = { userId: 7, isPublic: true, urlPaste: 'https://pokepast.es/0123456789abcdef' };
  const pokemon = { species: 'Ditto', moves: ['Transform'], ivs: 'private', nickname: 'secret' };
  const resolver = { getTeamJson: jest.fn(), getDetailTeam: jest.fn() };
  const db = { query, transaction: fn => fn({ query, getRepository: () => ({}) }) };
  const findOneJoin = jest.fn();
  const service = new SharedTeamsService(db as any, { findOneJoin } as any,
    resolver as any, { createEvent } as any);

  beforeEach(() => {
    jest.resetAllMocks();
    team.isPublic = true;
    findOneJoin.mockImplementation(async () => ({ ...team, subformat: { id: 1 } }));
    resolver.getDetailTeam.mockResolvedValue({ pokemons: [pokemon] });
  });

  it('loads the subformat required by the real detail parser before sharing', async () => {
    resolver.getTeamJson.mockResolvedValue({ paste: 'Ditto @ Choice Scarf\nAbility: Imposter\n- Transform' });
    resolver.getDetailTeam.mockImplementation(TeamsResolver.prototype.getDetailTeam);
    query.mockResolvedValueOnce([{ id: '42' }]);
    await service.create(6606, null);
    expect(findOneJoin).toHaveBeenCalledWith(6606, true);
    expect(JSON.parse(query.mock.calls[0][1][3])).toEqual([
      { species: 'Ditto', item: 'Choice Scarf', ability: 'Imposter', nature: '', moves: ['Transform'] },
    ]);
  });

  it.each([null, 9])('records the creator %s and only public fields', async userId => {
    query.mockResolvedValueOnce([{ id: '42' }]);
    const { code } = await service.create(3, userId);
    expect(code).toMatch(/^[\w-]{16}$/);
    expect(JSON.parse(query.mock.calls[0][1][3])).toEqual([
      { species: 'Ditto', moves: ['Transform'], item: '', ability: '', nature: '' },
    ]);
    expect(createEvent).toHaveBeenCalledWith(expect.objectContaining({
      userId, eventType: 'SHARED_TEAM_CREATED',
    }), expect.anything());
  });

  it('reuses an active link without another event', async () => {
    team.isPublic = false;
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ code: 'existing' }]);
    await expect(service.create(3, 7)).resolves.toEqual({ code: 'existing' });
    expect(createEvent).not.toHaveBeenCalled();
  });

  it.each([null, 9])('denies private access to %s before fetching paste', async userId => {
    team.isPublic = false;
    await expect(service.create(3, userId)).rejects.toThrow(NotFoundException);
    expect(resolver.getTeamJson).not.toHaveBeenCalled();
  });

  it('counts only active links and returns the updated snapshot', async () => {
    const code = 'abcdefghijklmnop';
    const row = { viewsCount: '1', team: [] };
    query.mockResolvedValueOnce([[row], 1]).mockResolvedValueOnce([[], 0]);
    await expect(service.open(code)).resolves.toEqual(row);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('AND is_active'), [code]);
    await expect(service.open(code)).rejects.toThrow(NotFoundException);
    await expect(service.open('bad')).rejects.toThrow(NotFoundException);
    expect(query).toHaveBeenCalledTimes(2);
  });
});
