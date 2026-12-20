import { ApiUnauthorizedException } from '../common/http/api-response';
import { BadRequestException, CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../db/entities/user.entity';
import { Tournaments } from '../../db/entities/tournaments.entity';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';

export const TOURNAMENT_ID_SOURCE = 'tournamentIdSource';

@Injectable()
export class TournamentAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtTokenService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Tournaments) private readonly tournaments: Repository<Tournaments>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization;
    const bearer = typeof header === 'string' && /^Bearer\s+(\S+)$/i.exec(header);
    if (!bearer) throw new ApiUnauthorizedException('Token de autenticación requerido');
    let payload: any;
    try { payload = await this.jwt.validateSessionToken(bearer[1]); }
    catch { throw new ApiUnauthorizedException('Token inválido'); }
    const userId = Number(payload?.userId);
    if (!Number.isSafeInteger(userId) || userId <= 0 || payload?.purpose) throw new ApiUnauthorizedException('Token inválido');
    const source = this.reflector.get<string>(TOURNAMENT_ID_SOURCE, context.getHandler());
    if (source === 'create') {
      const user = await this.users.findOne({ where: { id: userId } });
      if (!user) throw new ApiUnauthorizedException('Usuario no encontrado');
      const claimedOwner = request.body?.user_id;
      if (claimedOwner !== undefined && Number(claimedOwner) !== userId) {
        throw new ForbiddenException('No puedes crear un torneo para otro usuario');
      }
      request.user = { userId };
      return true;
    }
    const rawId = source === 'body' ? request.body?.tournamentId : request.params?.[source];
    const tournamentId = Number(rawId);
    if (!Number.isSafeInteger(tournamentId) || tournamentId <= 0) throw new BadRequestException('ID de torneo inválido');
    const [user, tournament] = await Promise.all([
      this.users.findOne({ where: { id: userId } }),
      this.tournaments.findOne({ where: { id: tournamentId } }),
    ]);
    if (!user) throw new ApiUnauthorizedException('Usuario no encontrado');
    if (!tournament) throw new NotFoundException('Torneo no encontrado');
    if (!user.isAdmin && !(user.isOrganizer && Number(tournament.userId) === userId)) {
      throw new ForbiddenException('No tienes permiso para modificar este torneo');
    }
    request.user = { userId };
    return true;
  }
}
