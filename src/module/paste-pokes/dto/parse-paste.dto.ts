// dto/parse-paste.dto.ts
import { IsInt, IsNotEmpty, IsString, Matches, Min } from 'class-validator';

export class ParsePasteDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  url: string;

  @IsInt()
  @Min(1)
  subformat: number;
}
