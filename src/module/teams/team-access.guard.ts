import { ApiUnauthorizedException } from '../common/http/api-response';
import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { TeamsService } from './teams.service';

export const TEAM_ACCESS = 'teamAccess';
export type TeamAccess = 'optional' | 'create' | 'user' | 'team';

@Injectable()
export class TeamAccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtTokenService, private readonly teams: TeamsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const access = this.reflector.get<TeamAccess>(TEAM_ACCESS, context.getHandler());
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization;
    if (access === 'optional' && header === undefined) return true;
    const match = typeof header === 'string' && /^Bearer\s+(\S+)$/i.exec(header);
    if (!match) throw new ApiUnauthorizedException('Token de autenticación requerido');

    let payload: any;
    try {
      payload = await this.jwt.validateSessionToken(match[1]);
    } catch {
      throw new ApiUnauthorizedException('Token inválido');
    }
    const userId = Number(payload?.userId);
    if (!Number.isSafeInteger(userId) || userId <= 0 || payload?.purpose) throw new ApiUnauthorizedException('Token inválido');
    request.user = { userId };

    if (access === 'create' && Number(request.body?.userId) !== userId) throw new ForbiddenException('Usuario no autorizado');
    if (access === 'user' && Number(request.params.id) !== userId) throw new ForbiddenException('Usuario no autorizado');
    if (access === 'team') {
      const team = await this.teams.findOne(Number(request.params.id));
      if (!team) throw new NotFoundException('Team not found');
      if (Number(team.userId) !== userId) throw new ForbiddenException('Usuario no es dueño del team');
    }
    return true;
  }
}
