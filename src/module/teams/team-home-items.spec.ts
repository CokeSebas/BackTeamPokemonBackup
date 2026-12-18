import axios from 'axios';
import { TeamsResolver } from './teams.resolver';

describe('Team list item images', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each(['home', 'all', 'paginated', 'user'])('%s keeps item URLs aligned and tolerates unavailable pastes', async (list) => {
    const team = {
      id: 6470,
      urlPaste: 'https://pokepast.es/103f0ba48f85b960',
      subformat: { id: 10 },
      poke1: 'cobalion.png',
      poke2: 'rillaboom.png',
      poke3: 'latias.png',
    };
    const get = jest.spyOn(axios, 'get')
      .mockResolvedValueOnce({
        status: 200,
        data: JSON.stringify({
          paste: 'Cobalion @ Grassy Seed  \r\nAbility: Justified\r\n\r\n' +
            'Rillaboom\r\nAbility: Grassy Surge\r\n\r\nLatias (F) @ Haban Berry\r\n',
        }),
      })
      .mockRejectedValueOnce(new Error('Unavailable'));
    const teams = [team, { ...team, id: 6469, urlPaste: 'https://pokepast.es/other' }];
    const pagination = { page: 2, limit: 2, total: 4, totalPages: 2 };
    const findTeamsByUserJoin = jest.fn().mockResolvedValue(teams);
    const resolver = new TeamsResolver(
      {
        findAllHomeJoin: jest.fn().mockResolvedValue(teams),
        findAllJoin: jest.fn().mockResolvedValue(teams),
        findPublicPage: jest.fn().mockResolvedValue({ items: teams, ...pagination }),
        findTeamsByUserJoin,
      } as any,
      { log: jest.fn() } as any,
      null, null, null, null,
    );

    const loadList = {
      home: () => resolver.getTeamsHome(),
      all: () => resolver.getAll(),
      paginated: () => resolver.getAll({ page: 2, limit: 2 }),
      user: () => resolver.getTeamsByUser(123),
    };
    const [body] = await loadList[list]();
    const { data } = body;

    if (list === 'paginated') expect(body).toHaveProperty('pagination', pagination);
    else expect(body).not.toHaveProperty('pagination');
    if (list === 'user') expect(findTeamsByUserJoin).toHaveBeenCalledWith(123);
    expect(get).toHaveBeenCalledWith(`${team.urlPaste}/json`, expect.objectContaining({
      signal: expect.any(AbortSignal),
    }));
    expect(data[0]).toMatchObject({
      id: 6470,
      poke1: 'cobalion.png',
      item1: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/grassy-seed.png',
      item2: null,
      item3: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/haban-berry.png',
      item4: null,
      item5: null,
      item6: null,
    });
    expect(data[1]).toMatchObject({ id: 6469, poke1: 'cobalion.png', item1: null, item6: null });
  });
});
