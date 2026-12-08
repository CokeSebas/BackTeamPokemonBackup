import {
  IsString,
  IsEmail,
  IsOptional,
  IsIn,
  IsBoolean,
  IsNotEmpty,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string; // Nombre completo del usuario

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  lastName: string;

  @IsEmail()
  @MaxLength(255)
  email: string; // Correo electrónico del usuario (debe ser válido)

  @ValidateIf((user) => user.provider !== 'google' || user.passwordHash != null)
  @IsString()
  @IsNotEmpty()
  passwordHash: string; // Contraseña del usuario (opcional si se utiliza OAuth)

  @IsString()
  @IsOptional() // Este campo es opcional si el usuario se registra a través de Google
  @MaxLength(255)
  avatarUrl?: string; // URL de la imagen de perfil del usuario

  @IsIn(['local', 'google'])
  provider: 'local' | 'google'; // Proveedor de autenticación

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsString()
  @IsOptional()
  nickName?: string;

  @IsBoolean()
  @IsOptional()
  isOrganizer?: boolean;
}
