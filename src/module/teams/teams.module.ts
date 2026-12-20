import { Module } from '@nestjs/common';
import { TeamsService } from './teams.service';
import { TeamsController } from './teams.controller';
import { TeamsResolver } from './teams.resolver';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Teams } from '../../db/entities/team.entity';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { HttpModule } from '@nestjs/axios';
import { ImageValidatorService } from '../common/img-validator/img-validator.service';
import { CommonModule } from '../common/common.module';
import { SubFormatsModule } from '../subFormats/subFormats.module';
import { UsersModule } from '../users/users.module';
import { VisionModule } from '../vision/vision.module';
import { ParserModule } from '../parser/parser.module';
import { TeamAccessGuard } from './team-access.guard';
import { BulkOperationGuard } from '../../auth/bulk-operation.guard';

import { AppEventModule } from '../app-event/app-event.module';
import { SharedTeamsController } from './shared-teams.controller';
import { SharedTeamsService } from './shared-teams.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Teams]),
    HttpModule, AppEventModule,
    CommonModule,
    SubFormatsModule,
    UsersModule,
    VisionModule,
    ParserModule,
  ],
  controllers: [TeamsController, SharedTeamsController],
  providers: [SharedTeamsService, TeamsService, TeamsResolver, MyLoggerService, ImageValidatorService, TeamAccessGuard, BulkOperationGuard],
  exports: [TeamsResolver, TeamsService]

})

export class TeamsModule {}
