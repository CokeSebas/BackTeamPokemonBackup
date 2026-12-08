import { IsString, IsArray, ArrayMinSize, IsNotEmpty } from 'class-validator';

export class CreateTournamentTopPlayerInputDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  lastName: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  pokemons: string[]; // nombres
}
