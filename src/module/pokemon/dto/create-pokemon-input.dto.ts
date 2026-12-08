import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';

export class CreatePokemonInputDto {
  @IsString() @Matches(/\S/) pasteSd: string;
  @IsInt() @Min(1) userId: number;
  @IsInt() @Min(1) subFormatId: number;
  @IsBoolean() isPublic: boolean;
  @IsOptional() @IsString() spreadUse?: string;
  @IsOptional() @IsString() teamMates?: string;
  @IsOptional() @IsString() calculosPrincipales?: string;
  @IsOptional() @IsString() nickPoke?: string;
}
