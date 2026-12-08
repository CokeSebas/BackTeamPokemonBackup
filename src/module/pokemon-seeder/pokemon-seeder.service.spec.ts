import { Repository } from 'typeorm';
import { Pokemon } from '../../db/entities/list-pokemons.entity';
import { PokemonSeederService } from './pokemon-seeder.service';

describe('PokemonSeederService', () => {
  const originalFetch = global.fetch;
  const stored = new Set<string>();
  let writes: string[][];
  let failingName: string | undefined;
  let active: number;
  let maxActive: number;
  let names: string[];
  let service: PokemonSeederService;

  beforeEach(() => {
    stored.clear();
    writes = [];
    failingName = undefined;
    active = 0;
    maxActive = 0;
    names = ['bulbasaur', 'ivysaur', 'venusaur'];
    global.fetch = jest.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('?limit=')) return { ok: true, json: async () => ({ results: names.map(name => ({ name })) }) } as Response;
      const name = url.split('/').pop();
      active++;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active--;
      if (name === failingName) return { ok: false, status: 503 } as Response;
      return { ok: true, json: async () => ({ name, sprites: { other: { 'official-artwork': { front_default: `https://images.test/${name}` } }, front_default: null } }) } as Response;
    }) as typeof fetch;
    let values: { name: string }[] = [];
    const builder = {
      insert: () => builder,
      into: () => builder,
      values: (rows: { name: string }[]) => { values = rows; return builder; },
      orIgnore: () => builder,
      execute: async () => { writes.push(values.map(row => row.name)); values.forEach(row => stored.add(row.name)); },
    };
    const repository = {
      find: jest.fn(async () => [...stored].map(name => ({ name }))),
      createQueryBuilder: () => builder,
    } as unknown as Repository<Pokemon>;
    service = new PokemonSeederService(repository);
  });

  afterEach(() => { global.fetch = originalFetch; });

  it('omite registros existentes y guarda los faltantes en lotes con concurrencia limitada', async () => {
    stored.add('bulbasaur');
    await service.seed();
    expect(writes).toEqual([['ivysaur', 'venusaur']]);
    expect(maxActive).toBeLessThanOrEqual(5);
    expect(global.fetch).not.toHaveBeenCalledWith(expect.stringContaining('/bulbasaur'), expect.anything());
  });

  it('permite reanudar después de un fallo sin repetir los lotes guardados', async () => {
    names = Array.from({ length: 51 }, (_, index) => `pokemon-${index}`);
    failingName = names[50];
    await expect(service.seed()).rejects.toThrow('503');
    expect(stored.size).toBe(50);
    failingName = undefined;
    await service.seed();
    expect(writes.map(batch => batch.length)).toEqual([50, 1]);
    expect(stored.size).toBe(51);
    expect(maxActive).toBe(5);
  });

  it('no guarda un lote cuando falla la descarga de uno de sus elementos', async () => {
    failingName = 'ivysaur';
    await expect(service.seed()).rejects.toThrow('503');
    expect(writes).toEqual([]);
  });
});
