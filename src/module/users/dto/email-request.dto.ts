import { IsEmail, MaxLength } from 'class-validator';

export class EmailRequestDto {
  @IsEmail()
  @MaxLength(255)
  email: string;
}
