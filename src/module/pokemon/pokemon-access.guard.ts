import { ApiUnauthorizedException } from '../common/http/api-response';
import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { PokemonService } from './pokemon.service';

export const POKEMON_ACCESS = 'pokemonAccess';

@Injectable()
export class PokemonAccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtTokenService, private readonly pokemon: PokemonService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const access = this.reflector.get<string>(POKEMON_ACCESS, context.getHandler());
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization;
    const match = typeof header === 'string' && /^Bearer\s+(\S+)$/i.exec(header);
    if (!match) throw new ApiUnauthorizedException('Token de autenticación requerido');
    let payload: any;
    try { payload = await this.jwt.validateSessionToken(match[1]); }
    catch { throw new ApiUnauthorizedException('Token inválido'); }
    const userId = Number(payload?.userId);
    if (!Number.isSafeInteger(userId) || userId <= 0 || payload?.purpose) throw new ApiUnauthorizedException('Token inválido');
    request.user = { userId };
    if (access === 'create' && Number(request.body?.userId) !== userId) throw new ForbiddenException('Usuario no autorizado');
    if (access === 'user' && Number(request.params.id) !== userId) throw new ForbiddenException('Usuario no autorizado');
    if (access === 'pokemon') {
      const pokemon = await this.pokemon.findOne(Number(request.params.id));
      if (!pokemon) throw new NotFoundException('Pokemon no encontrado');
      if (Number(pokemon.userId) !== userId) throw new ForbiddenException('Usuario no autorizado');
    }
    return true;
  }
}
