import {
  IsString,
  IsArray,
  ValidateNested,
  ArrayMinSize,
  IsInt,
  IsNotEmpty,
  IsObject,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { MatchItemDto } from './match-item.dto';

export class CreateBulkMatchDto {
  @IsInt()
  @Min(1)
  userId: number;

  @IsString()
  @IsNotEmpty()
  tournamentName: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => MatchItemDto)
  matches: MatchItemDto[];
}
