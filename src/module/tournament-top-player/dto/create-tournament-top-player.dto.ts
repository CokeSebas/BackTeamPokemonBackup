import {
  IsInt,
  IsString,
  Min,
  ValidateNested,
  ArrayMinSize,
  ArrayMaxSize,
  IsArray,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { CreateTopPlayerPokemonDto } from './create-top-player-pokemon.dto';

export class CreateTournamentTopPlayerDto {
  @Transform(({ value }) => typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value)
  @IsInt()
  @Min(1)
  tournamentId: number;

  @IsInt()
  @Min(1)
  position: number;

  @IsString()
  firstName: string;

  @IsString()
  lastName: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateTopPlayerPokemonDto)
  @ArrayMinSize(6)
  @ArrayMaxSize(6)
  pokemons: CreateTopPlayerPokemonDto[];
}
