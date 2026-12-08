import { Controller, Get, Post, Body, Patch, Param, Delete, Res, Headers, Req, UseGuards, SetMetadata, ForbiddenException, ValidationPipe, Query } from '@nestjs/common';
import { Response } from 'express';
import { PokemonService } from './pokemon.service';
import { CreatePokemonInputDto } from './dto/create-pokemon-input.dto';
import { UpdatePokemonDto } from './dto/update-pokemon.dto';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { PokemonResolver } from './pokemon.resolver';
import { PokemonAccessGuard, POKEMON_ACCESS } from './pokemon-access.guard';
import { PublicListQueryDto } from '../common/dto/public-list-query.dto';

@Controller('pokemon')
export class PokemonController {
  constructor(
    private readonly pokemonService: PokemonService,
    private readonly logger: MyLoggerService,
    private readonly pokemonResolver: PokemonResolver, 
  ) {}

  @Post()
  @UseGuards(PokemonAccessGuard)
  @SetMetadata(POKEMON_ACCESS, 'create')
  async create(@Body(new ValidationPipe({ transform: true, whitelist: true })) createPokemonDto: CreatePokemonInputDto, @Res() res: Response) {
    this.logger.log('(C) Creating pokemon: ', PokemonController.name);
    const salida = await this.pokemonResolver.create(createPokemonDto);

    if(salida[0].status == 'success'){
      return res.status(salida[0].code).json({salida});
    }else{
      return res.status(salida[0].code).json({salida});
    }
  }

  @Get()
  async findAll(@Res() res: Response, @Query(new ValidationPipe({ transform: true })) query: PublicListQueryDto) {
    this.logger.log('(C) Getting all pokemons: ', PokemonController.name);
    const salida = await this.pokemonResolver.getAll(query);
    return res.status(salida[0].code).json(salida[0]);
  }

  @Get('pokes-home')
  async getPokesHome(@Res() res: Response) {
    this.logger.log('(C) Getting all pokemons: ', PokemonController.name);
    const salida = await this.pokemonResolver.getPokesHome();
    return res.status(salida[0].code).json(salida[0]);
  }

  @Get(':id')
  async findOne(@Res() res: Response, @Param('id') id: string) {
    this.logger.log('(C) Getting one pokemon: ', PokemonController.name);
    const salida = await this.pokemonResolver.getPokemonById(+id);
    return res.status(salida[0].code).json(salida[0].data);
  }

  @Get('poke-user/:id')
  @UseGuards(PokemonAccessGuard)
  @SetMetadata(POKEMON_ACCESS, 'pokemon')
  async getPokeByUser(@Res() res: Response, @Param('id') id: string, @Req() req: any) {
    this.logger.log('(C) Getting pokemon user: ', PokemonController.name);
    const salida = await this.pokemonResolver.pokemonByUser(+id, req.user.userId);
    return res.status(salida[0].code).json(salida[0]);
  }

  @Get('pokes-user/:id')
  @UseGuards(PokemonAccessGuard)
  @SetMetadata(POKEMON_ACCESS, 'user')
  async getPokesUser(@Res() res: Response, @Param('id') id: string) {
    this.logger.log('(C) Getting all pokemons by user: ', PokemonController.name);
    const salida = await this.pokemonResolver.pokemonsByUser(+id);
    return res.status(salida[0].code).json(salida[0]);
  }

  @Post('edit/:id')
  @UseGuards(PokemonAccessGuard)
  @SetMetadata(POKEMON_ACCESS, 'pokemon')
  async update(@Param('id') id: string, @Body(new ValidationPipe({ transform: true, whitelist: true })) updatePokemonDto: UpdatePokemonDto, @Res() res: Response, @Req() req: any) {
    this.logger.log('(C) Updating pokemon: '+id, PokemonController.name);
    if (updatePokemonDto.userId !== undefined && Number(updatePokemonDto.userId) !== req.user.userId) throw new ForbiddenException('No se puede cambiar el propietario');
    const salida = await this.pokemonResolver.editPokemon(+id, updatePokemonDto, req.user.userId);
    return res.status(salida[0].code).json(salida[0].data);
  }


  
  @Delete(':id')
  @UseGuards(PokemonAccessGuard)
  @SetMetadata(POKEMON_ACCESS, 'pokemon')
  remove(@Param('id') id: string) {
    return this.pokemonService.remove(+id);
  }
}
