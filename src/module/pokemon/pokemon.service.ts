import { Injectable, NotFoundException } from '@nestjs/common';
import { CreatePokemonDto } from './dto/create-pokemon.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Pokemon } from '../../db/entities/pokemon.entity';
import { Repository } from 'typeorm';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { SubFormat } from '../../db/entities/subFormat.entity';
import { PublicListQueryDto } from '../common/dto/public-list-query.dto';
import { normalizedSql, searchPattern } from '../common/public-list-search';

@Injectable()
export class PokemonService {

  constructor(
    @InjectRepository(Pokemon)
    private readonly pokemonRepository: Repository<Pokemon>,
    private readonly logger: MyLoggerService,
    @InjectRepository(SubFormat)
    private readonly subformatRepository: Repository<SubFormat>,
  ) {}

  async create(createPokemonDto: CreatePokemonDto): Promise<Pokemon> {
    this.logger.log('(S) Creating pokemon: ', PokemonService.name);

    const { subFormatId, ...pokeData } = createPokemonDto;

    // Busca el subformato y asegúrate de que existe
    const subFormat = await this.subformatRepository.findOne({ where: { id: createPokemonDto['subFormatId'] } });
    if (!subFormat) {
      throw new NotFoundException('Subformat not found');
    }

    const pokemon = this.pokemonRepository.create({
      ...pokeData,
      subFormat,
    });

    return this.pokemonRepository.save(pokemon);
  }

  async findAll() {
    this.logger.log('(S) Fetching all pokemons: ', PokemonService.name);
    return this.pokemonRepository.find({ where: { isPublic: true } });
  }

  async findAllJoin() {
    this.logger.log('(S) Fetching all pokemons: ', PokemonService.name);
    return this.pokemonRepository
      .createQueryBuilder('p')                  // Alias 'p' para la tabla pokemon
      .innerJoinAndSelect('p.subFormat', 's')   // INNER JOIN con la tabla subformats
      .where('p.is_public = :isPublic', { isPublic: true }) // Condición para is_public = true
      .orderBy('p.id', 'DESC')
      .getMany();                               // Devuelve los resultados
  }

  async findPublicPage(options: PublicListQueryDto) {
    const page = options.page ?? 1;
    const limit = options.limit ?? 10;
    const query = this.pokemonRepository.createQueryBuilder('p')
      .innerJoinAndSelect('p.subFormat', 's')
      .where('p.is_public = :isPublic', { isPublic: true });
    if (options.subFormatId !== undefined) {
      query.andWhere('s.id = :subFormatId', { subFormatId: options.subFormatId });
    }
    if (options.search?.trim()) {
      query.andWhere(`${normalizedSql('p.name')} LIKE :search`, { search: searchPattern(options.search) });
    }
    const [items, total] = await query.orderBy('p.id', 'DESC')
      .skip((page - 1) * limit).take(limit).getManyAndCount();
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findAllPokesHomeJoin(){
    this.logger.log('(S) Fetching all pokemons: ', PokemonService.name);
    return this.pokemonRepository
      .createQueryBuilder('p')
      .innerJoinAndSelect('p.subFormat', 's')
      .where('p.isPublic = :isPublic', { isPublic: true })
      .orderBy('p.id', 'DESC')
      .limit(9)
      .getMany();
  }

  async findAllPokesHome(){
    this.logger.log('(S) Fetching all pokemons: ', PokemonService.name);
    return this.pokemonRepository.find({where: { isPublic: true }, order: {id: 'desc'}});
  }

  async findOne(id: number) {
    this.logger.log('(S) Fetching pokemon by id: '+id, PokemonService.name);
    return this.pokemonRepository.findOne({ where: { id } });
  }

  async findOneJoin(id: number, onlyPublic = false) {
    this.logger.log('(S) Fetching pokemon by id: '+id, PokemonService.name);
    const query = this.pokemonRepository
      .createQueryBuilder('p')                  // Alias 'p' para la tabla pokemon
      .innerJoinAndSelect('p.subFormat', 's')   // INNER JOIN con la tabla subformats
      .where('p.id = :id', { id });
    if (onlyPublic) query.andWhere('p.is_public = :isPublic', { isPublic: true });
    return query.getOne();
  }

  async findPokesByUser(userId: number) {
    this.logger.log('(S) Fetching pokemon by user: '+userId, PokemonService.name);
    return this.pokemonRepository.find({ where: { userId } });
  }

  async findPokesByUserJoin(userId: number) {
    this.logger.log('(S) Fetching pokemon by user: '+userId, PokemonService.name);
    return this.pokemonRepository
      .createQueryBuilder('p')                  // Alias 'p' para la tabla pokemon
      .innerJoinAndSelect('p.subFormat', 's')   // INNER JOIN con la tabla subformats
      .where('p.user_id = :userId', { userId })           // Condición para el id
      .orderBy('p.id', 'DESC')
      .getMany();                              // Devuelve el primer resultado
  }

  async update(id: number, updatePokemonDto: Partial<Pokemon>, userId: number) {
    this.logger.log('(S) Updating pokemon: '+id, PokemonService.name);
    const { userId: ignoredOwner, ...updates } = updatePokemonDto;
    return this.pokemonRepository.update({ id, userId }, updates);
  }

  remove(id: number) {
    return `This action removes a #${id} pokemon`;
  }
}
