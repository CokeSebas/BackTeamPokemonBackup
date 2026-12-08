import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../../db/entities/user.entity';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { PasswordEncriptService } from '../common/password-encript/password-encript.service';
import { UsersResolver } from './users.resolver';
import { CommonModule } from '../common/common.module';
import { MailService } from '../common/mail/mail.service';
import { UserAccessGuard } from '../common/jwt-token/user-access.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([User]),  // Registra la entidad User como un repositorio
    CommonModule,
  ],
  controllers: [UsersController],
  providers: [UsersService, MyLoggerService, PasswordEncriptService, UsersResolver, MailService, UserAccessGuard],
  exports: [UsersResolver, CommonModule],
})
export class UsersModule {}
