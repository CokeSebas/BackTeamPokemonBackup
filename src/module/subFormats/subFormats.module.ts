import { Module } from '@nestjs/common';
import { CommonModule } from '../common/common.module';
import { UserAccessGuard } from '../common/jwt-token/user-access.guard';
import { SubFormat } from "../../db/entities/subFormat.entity";
import { TypeOrmModule } from "@nestjs/typeorm";
import { MyLoggerService } from "../common/logger/myLogger.service";
import { SubFormatsController } from "./subFormats.controller";
import { SubFormatsService } from "./subFormats.service";

@Module({
  imports: [
    CommonModule,
    TypeOrmModule.forFeature([
      SubFormat
    ])
  ],
  controllers: [
    SubFormatsController
  ],
  providers: [
    SubFormatsService, MyLoggerService, UserAccessGuard
  ],
  exports: [
    SubFormatsService, TypeOrmModule
  ]
})
export class SubFormatsModule {}
