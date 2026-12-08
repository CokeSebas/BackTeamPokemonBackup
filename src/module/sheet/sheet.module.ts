import { Module } from '@nestjs/common';
import { SheetService } from './sheet.service';
import { SheetController } from './sheet.controller';
import { TeamsModule } from '../teams/teams.module';
import { NotificationModule } from '../notification/notification.module';
import { BulkOperationGuard } from '../../auth/bulk-operation.guard';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [
    TeamsModule,
    NotificationModule,
    ConfigModule,
  ],
  controllers: [SheetController],
  providers: [SheetService, BulkOperationGuard],
})
export class SheetModule {}
