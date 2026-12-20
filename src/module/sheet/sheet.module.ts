import { Module } from '@nestjs/common';
import { SheetService } from './sheet.service';
import { SheetController } from './sheet.controller';
import { TeamsModule } from '../teams/teams.module';
import { NotificationModule } from '../notification/notification.module';
import { BulkOperationGuard } from '../../auth/bulk-operation.guard';
import { ConfigModule } from '@nestjs/config';
import { CommonModule } from '../common/common.module';
import { UserAccessGuard } from '../common/jwt-token/user-access.guard';
import { SheetSyncGuard } from './sheet-sync.guard';

@Module({
  imports: [
    TeamsModule,
    NotificationModule,
    ConfigModule,
    CommonModule,
  ],
  controllers: [SheetController],
  providers: [SheetService, BulkOperationGuard, UserAccessGuard, SheetSyncGuard],
})
export class SheetModule {}
