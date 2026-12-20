import { ApiUnauthorizedException } from '../http/api-response';
import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtTokenService } from './jwt-token.service';

export const ADMIN_ONLY = 'users:admin-only';
export const AdminOnly = () => SetMetadata(ADMIN_ONLY, true);

@Injectable()
export class UserAccessGuard implements CanActivate {
  constructor(private readonly jwt: JwtTokenService, private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization;
    const match = typeof header === 'string' && /^Bearer\s+(\S+)$/i.exec(header);
    if (!match) throw new ApiUnauthorizedException('Token de autenticación requerido');
    let payload: any;
    try { payload = await this.jwt.validateSessionToken(match[1]); }
    catch { throw new ApiUnauthorizedException('Token inválido'); }
    const userId = Number(payload?.userId);
    if (!Number.isSafeInteger(userId) || userId <= 0 || payload?.purpose) throw new ApiUnauthorizedException('Token inválido');
    const adminOnly = this.reflector.get<boolean>(ADMIN_ONLY, context.getHandler());
    if (adminOnly ? payload.isAdmin !== true : Number(request.params.id) !== userId) {
      throw new ForbiddenException('Usuario no autorizado');
    }
    request.user = { userId };
    return true;
  }
}
