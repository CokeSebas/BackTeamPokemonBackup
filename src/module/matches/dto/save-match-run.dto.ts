import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsString,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { MatchItemDto } from './match-item.dto';

export class SaveMatchRunDto {
  @IsInt()
  @Min(1)
  userId: number;

  @IsString()
  @IsNotEmpty()
  tournamentName: string;

  @ValidateIf((dto: SaveMatchRunDto) => dto.teamPokemonIds !== undefined)
  @IsArray()
  @ArrayMaxSize(6)
  @IsInt({ each: true })
  @Min(1, { each: true })
  teamPokemonIds?: number[];

  @ValidateIf((dto: SaveMatchRunDto) => dto.matches !== undefined)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((match: MatchItemDto | null) => match?.round)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => MatchItemDto)
  matches?: MatchItemDto[];
}
