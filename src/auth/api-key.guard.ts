import { ApiUnauthorizedException, ApiError } from '../module/common/http/api-response';

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { timingSafeEqual } from 'crypto';
import { IS_PUBLIC_KEY } from './public.decorator';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();

    const apiKey = request.headers['x-api-key'];
    const validApiKey = this.configService.get<string>('API_KEY');

    if (!validApiKey) {
      throw new InternalServerErrorException(
        'API Key no configurada en el servidor',
      );
    }

    if (typeof apiKey !== 'string') {
      throw new ApiUnauthorizedException('API Key requerida', ApiError.Key);
    }

    const provided = Buffer.from(apiKey);
    const expected = Buffer.from(validApiKey);

    if (
      provided.length !== expected.length ||
      !timingSafeEqual(provided, expected)
    ) {
      throw new ApiUnauthorizedException('API Key inválida', ApiError.Key);
    }

    return true;
  }
}
