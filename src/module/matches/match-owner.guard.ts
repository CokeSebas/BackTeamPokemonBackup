import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { Reflector } from '@nestjs/core';

export const MATCH_USER_SOURCE = 'matchUserSource';

@Injectable()
export class MatchOwnerGuard implements CanActivate {
  constructor(private readonly jwt: JwtTokenService, private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization;
    const match = typeof header === 'string' && /^Bearer\s+(\S+)$/i.exec(header);
    if (!match) throw new UnauthorizedException('Token de autenticación requerido');
    let payload: any;
    try {
      payload = await this.jwt.validateSessionToken(match[1]);
    } catch {
      throw new UnauthorizedException('Token inválido');
    }
    const userId = Number(payload?.userId);
    if (!Number.isSafeInteger(userId) || userId <= 0 || payload?.purpose) {
      throw new UnauthorizedException('Token inválido');
    }
    const source = this.reflector.get<string>(MATCH_USER_SOURCE, context.getHandler());
    const requestedUserId = source === 'param' ? request.params?.id : request.body?.userId;
    if (Number(requestedUserId) !== userId) throw new ForbiddenException('Usuario no autorizado');
    request.user = { userId };
    return true;
  }
}
