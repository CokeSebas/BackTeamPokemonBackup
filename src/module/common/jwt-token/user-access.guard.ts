import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtTokenService } from './jwt-token.service';

@Injectable()
export class UserAccessGuard implements CanActivate {
  constructor(private readonly jwt: JwtTokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization;
    const match = typeof header === 'string' && /^Bearer\s+(\S+)$/i.exec(header);
    if (!match) throw new UnauthorizedException('Token de autenticación requerido');
    let payload: any;
    try { payload = await this.jwt.validateSessionToken(match[1]); }
    catch { throw new UnauthorizedException('Token inválido'); }
    const userId = Number(payload?.userId);
    if (!Number.isSafeInteger(userId) || userId <= 0 || payload?.purpose) throw new UnauthorizedException('Token inválido');
    if (Number(request.params.id) !== userId) throw new ForbiddenException('Usuario no autorizado');
    request.user = { userId };
    return true;
  }
}
