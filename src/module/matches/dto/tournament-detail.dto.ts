import { IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class TournamentDetailDto {
  @IsInt()
  @Min(1)
  userId: number;

  @IsString()
  @IsNotEmpty()
  name: string;
}
