import { Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../../db/entities/user.entity';
import { MyLoggerService } from '../logger/myLogger.service';

export const SESSION_SECONDS = 3 * 60 * 60;

@Injectable()
export class JwtTokenService {
  constructor(
    private readonly logger: MyLoggerService,
    private readonly jwtService: JwtService,
    @Optional() @InjectRepository(User) private readonly users?: Repository<User>,
  ) {}

  async createToken(key: string, variable: any): Promise<string> {
    this.logger.log('(S) Creating token: ', JwtTokenService.name);
    const payload = { [key] : variable };
    if (key === 'userId') return this.jwtService.sign(payload, { expiresIn: SESSION_SECONDS });
    return this.jwtService.sign(payload); // Usa la configuración del módulo JWT
  }

  async createPasswordResetToken(email: string): Promise<string> {
    return this.jwtService.sign({ email, purpose: 'password-reset' }, { expiresIn: '1h' });
  }

  async validateToken(token: string): Promise<any> {
    this.logger.log('(S) Validating token: ', JwtTokenService.name);
    try {
      return this.jwtService.verify(token); // Verifica el token usando el secret correcto
    } catch (err) {
      this.logger.error('Token validation failed', err);
      throw err;
    }
  }

  async validateSessionToken(token: string): Promise<{ userId: number; isAdmin: boolean }> {
    const payload = await this.validateToken(token);
    const userId = Number(payload?.userId);
    if (!Number.isSafeInteger(userId) || userId <= 0 || payload?.purpose || !this.users) {
      throw new UnauthorizedException('Token inválido');
    }
    const user = await this.users.findOne({ where: { id: userId }, select: ['id', 'isActive', 'isAdmin'] });
    if (!user || !user.isActive) throw new UnauthorizedException('Cuenta no activa');
    return { userId, isAdmin: user.isAdmin === true };
  }

  async decodeToken(token: string): Promise<any> {
    this.logger.log('(S) Decoding token: ', JwtTokenService.name);
    return this.jwtService.decode(token);
  }
}
