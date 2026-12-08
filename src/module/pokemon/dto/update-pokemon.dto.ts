import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';

export class UpdatePokemonDto {
  @IsString() @Matches(/\S/) pasteSd: string;
  @IsOptional() @IsInt() @Min(1) userId?: number;
  @IsOptional() @IsBoolean() isPublic?: boolean;
  @IsOptional() @IsString() spreadUse?: string;
  @IsOptional() @IsString() teamMates?: string;
  @IsOptional() @IsString() calculosPrincipales?: string;
  @IsOptional() @IsString() nickPoke?: string;
}
