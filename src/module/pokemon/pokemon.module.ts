import { Module } from '@nestjs/common';
import { PokemonService } from './pokemon.service';
import { PokemonController } from './pokemon.controller';
import { PokemonResolver } from './pokemon.resolver';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Pokemon } from '../../db/entities/pokemon.entity';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { ImageValidatorService } from '../common/img-validator/img-validator.service';
import { HttpModule } from '@nestjs/axios';
import { CommonModule } from '../common/common.module';
import { PokemonAccessGuard } from './pokemon-access.guard';
import { SubFormatsModule } from '../subFormats/subFormats.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Pokemon
    ]),
    HttpModule,
    CommonModule,
    SubFormatsModule
  ],
  controllers: [PokemonController],
  providers: [PokemonService, PokemonResolver, MyLoggerService, ImageValidatorService, PokemonAccessGuard],
  exports: [PokemonResolver]
})

export class PokemonModule {}
