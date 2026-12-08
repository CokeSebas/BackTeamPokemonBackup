import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Pokemon } from '../../db/entities/list-pokemons.entity';

interface PokemonListResponse {
  results: { name: string }[];
}

interface PokemonDetailResponse {
  name: string;
  sprites: {
    front_default: string | null;
    other?: { 'official-artwork'?: { front_default: string | null } };
  };
}

const POKEAPI_URL = 'https://pokeapi.co/api/v2/pokemon';
const FETCH_BATCH_SIZE = 5;
const INSERT_BATCH_SIZE = 50;

@Injectable()
export class PokemonSeederService {
  private readonly logger = new Logger(PokemonSeederService.name);

  constructor(
    @InjectRepository(Pokemon)
    private readonly pokemonRepo: Repository<Pokemon>,
  ) {}

  async seed(): Promise<void> {
    this.logger.log('🔄 Cargando Pokémon desde PokéAPI...');
    const data = await this.fetchJson<PokemonListResponse>(`${POKEAPI_URL}?limit=2000`);
    if (!Array.isArray(data?.results) || data.results.some(item => typeof item?.name !== 'string' || !/^[a-z0-9-]+$/.test(item.name))) {
      throw new Error('Lista de Pokémon inválida en PokéAPI');
    }

    const existing = await this.pokemonRepo.find({ select: ['name'] });
    const knownNames = new Set(existing.map(pokemon => pokemon.name));
    const missing = [...new Set(data.results.map(item => item.name))].filter(name => !knownNames.has(name));
    let processed = 0;

    for (let start = 0; start < missing.length; start += INSERT_BATCH_SIZE) {
      const names = missing.slice(start, start + INSERT_BATCH_SIZE);
      const pokemon: { name: string; imageUrl: string | null }[] = [];
      for (let offset = 0; offset < names.length; offset += FETCH_BATCH_SIZE) {
        const details = await Promise.all(names.slice(offset, offset + FETCH_BATCH_SIZE).map(async name => {
          const detail = await this.fetchJson<PokemonDetailResponse>(`${POKEAPI_URL}/${name}`);
          if (detail?.name !== name || !detail.sprites || typeof detail.sprites !== 'object') {
            throw new Error(`Datos inválidos de PokéAPI para ${name}`);
          }
          const imageUrl = detail.sprites.other?.['official-artwork']?.front_default ?? detail.sprites.front_default ?? null;
          if (imageUrl !== null && typeof imageUrl !== 'string') {
            throw new Error(`Imagen inválida de PokéAPI para ${name}`);
          }
          return { name, imageUrl };
        }));
        pokemon.push(...details);
      }
      await this.pokemonRepo.createQueryBuilder().insert().into(Pokemon).values(pokemon).orIgnore().execute();
      processed += pokemon.length;
    }

    this.logger.log(`✅ ${processed} Pokémon procesados; ${existing.length} ya existían`);
  }

  private async fetchJson<T>(url: string): Promise<T> {
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`PokéAPI respondió ${response.status} para ${url}`);
    return response.json() as Promise<T>;
  }

  async findAll() {
    this.logger.log('(S) Find all pokemons', PokemonSeederService.name);
    return this.pokemonRepo.find();
  }
}
