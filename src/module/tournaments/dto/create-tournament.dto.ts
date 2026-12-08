import { Transform } from 'class-transformer';
import { IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

const numericId = ({ value }: { value: unknown }) =>
  typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;

export class CreateTournamentDto {
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @IsString()
  @IsNotEmpty()
  tipo_torneo: string; 

  @IsDateString({ strict: true })
  fecha_torneo: string;

  @IsOptional()
  @Transform(numericId)
  @IsInt()
  @Min(1)
  user_id?: number;

  @IsOptional()
  @Transform(numericId)
  @IsInt()
  @Min(1)
  userId?: number;

  @IsString()
  @IsNotEmpty()
  formato_torneo: string;
}
