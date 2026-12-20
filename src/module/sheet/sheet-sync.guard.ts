import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { BulkOperationGuard } from '../../auth/bulk-operation.guard';
import { UserAccessGuard } from '../common/jwt-token/user-access.guard';

@Injectable()
export class SheetSyncGuard implements CanActivate {
  constructor(
    private readonly bulk: BulkOperationGuard,
    private readonly users: UserAccessGuard,
  ) {}

  canActivate(context: ExecutionContext) {
    const { headers } = context.switchToHttp().getRequest();
    // Never fall back to session access after a failed bulk credential.
    return headers['x-bulk-operation-token'] !== undefined
      ? this.bulk.canActivate(context)
      : this.users.canActivate(context);
  }
}
