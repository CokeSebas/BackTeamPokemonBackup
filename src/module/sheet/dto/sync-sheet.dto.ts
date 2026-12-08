// sync-sheet.dto.ts
import { IsInt, IsNotEmpty, IsString, Matches, Min } from 'class-validator';

export class SyncSheetDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  url: string;

  @IsInt()
  @Min(1)
  subFormatId: number;
}
