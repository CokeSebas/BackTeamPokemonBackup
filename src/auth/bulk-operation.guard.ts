import { CanActivate, ExecutionContext, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';

@Injectable()
export class BulkOperationGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expectedToken = this.config.get<string>('BULK_OPERATION_TOKEN');
    if (!expectedToken || !expectedToken.trim()) {
      throw new ServiceUnavailableException('Token de operaciones masivas no configurado');
    }
    const providedToken = context.switchToHttp().getRequest().headers['x-bulk-operation-token'];
    if (typeof providedToken !== 'string') throw new UnauthorizedException('Token de operaciones masivas requerido');
    const provided = Buffer.from(providedToken, 'utf8');
    const expected = Buffer.from(expectedToken, 'utf8');
    if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      throw new UnauthorizedException('Token de operaciones masivas inválido');
    }
    return true;
  }
}
