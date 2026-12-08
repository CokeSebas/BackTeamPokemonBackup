import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateTeamDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  teamName: string;

  @IsOptional()
  @IsString()
  urlPaste?: string;

  @IsInt()
  @Min(1)
  formatId: number;

  @IsOptional()
  @IsDateString()
  dateCreated?: string;

  @IsOptional()
  @IsString()
  descUso?: string;

  @IsOptional()
  @IsString()
  tournamentUsing?: string;

  @IsOptional()
  @IsString()
  musFav?: string;

  @IsOptional()
  @IsString()
  counters?: string;

  @IsOptional()
  @IsString()
  damageCalcs?: string;

  @IsBoolean()
  isPublic: boolean;

  @IsInt()
  @Min(1)
  userId: number;

  @IsInt()
  @Min(1)
  subFormatId: number;

  @IsOptional()
  @IsString()
  poke1?: string;
  @IsOptional()
  @IsString()
  poke2?: string;
  @IsOptional()
  @IsString()
  poke3?: string;
  @IsOptional()
  @IsString()
  poke4?: string;
  @IsOptional()
  @IsString()
  poke5?: string;
  @IsOptional()
  @IsString()
  poke6?: string;

  @IsOptional()
  @IsString()
  codeRental?: string;

  @ValidateIf((team) => !team.urlPaste || team.rawInput != null)
  @IsString()
  @Matches(/\S/)
  rawInput?: string;

  @IsOptional()
  @IsString()
  showdownText?: string;
}
