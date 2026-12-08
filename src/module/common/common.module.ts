import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MyLoggerService } from './logger/myLogger.service';
import { PasswordEncriptService } from './password-encript/password-encript.service';
import { ImageValidatorService } from './img-validator/img-validator.service';
import { JwtTokenService } from './jwt-token/jwt-token.service';
import { JwtMiddleware } from './jwt-token/jwt.middleware';
import { MailService } from './mail/mail.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../../db/entities/user.entity';

@Module({
  imports: [
    ConfigModule, // Importamos el módulo de configuración
    HttpModule,
    TypeOrmModule.forFeature([User]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const secret = configService.get<string>('JWT_SECRET');
        if (!secret || !secret.trim()) throw new Error('JWT_SECRET es obligatorio');
        return { secret, signOptions: { expiresIn: '1d' } };
      },
    }),
  ],
  providers: [
    MyLoggerService,
    PasswordEncriptService,
    ImageValidatorService,
    JwtTokenService,
    JwtMiddleware,
    MailService,
  ],
  exports: [
    MyLoggerService,
    PasswordEncriptService,
    ImageValidatorService,
    JwtTokenService,
    JwtMiddleware,
    MailService
  ],
})
export class CommonModule {}
