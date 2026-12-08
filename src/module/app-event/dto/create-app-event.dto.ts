import { IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export class CreateAppEventDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  userId?: number | null;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(255)
  eventType: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  teamName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  actionType?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  language?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  userAgent?: string | null;
}
