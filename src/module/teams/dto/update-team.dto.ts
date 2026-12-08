import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateTeamDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) teamName?: string;
  @IsOptional() @IsString() urlPaste?: string;
  @IsOptional() @IsInt() @Min(1) formatId?: number;
  @IsOptional() @IsInt() @Min(1) userId?: number;
  @IsOptional() @IsDateString() dateCreated?: string;
  @IsOptional() @IsString() descUso?: string;
  @IsOptional() @IsString() tournamentUsing?: string;
  @IsOptional() @IsString() musFav?: string;
  @IsOptional() @IsString() counters?: string;
  @IsOptional() @IsString() damageCalcs?: string;
  @IsOptional() @IsBoolean() isPublic?: boolean;
  @IsOptional() @IsString() poke1?: string;
  @IsOptional() @IsString() poke2?: string;
  @IsOptional() @IsString() poke3?: string;
  @IsOptional() @IsString() poke4?: string;
  @IsOptional() @IsString() poke5?: string;
  @IsOptional() @IsString() poke6?: string;
  @IsOptional() @IsString() codeRental?: string;
}
