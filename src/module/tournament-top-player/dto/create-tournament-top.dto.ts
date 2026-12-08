import { IsInt, ValidateNested, ArrayMinSize, IsArray, IsIn, Min } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { CreateTournamentTopPlayerInputDto } from './create-tournament-top-player-input.dto';

export class CreateTournamentTopDto {
  @Transform(({ value }) => typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value)
  @IsInt()
  @Min(1)
  tournamentId: number;

  @IsIn(['vgc', 'tcg'])
  formatoTorneo: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateTournamentTopPlayerInputDto)
  @ArrayMinSize(1)
  players: CreateTournamentTopPlayerInputDto[];
}
