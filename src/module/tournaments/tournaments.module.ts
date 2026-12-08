import { Module } from '@nestjs/common';
import { TournamentsService } from './tournaments.service';
import { TournamentsController } from './tournaments.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tournaments } from '../../db/entities/tournaments.entity';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { TournamentResolver } from './tournament.resolver';
import { TournamentAccessModule } from './tournament-access.module';

@Module({
  imports: [
    TournamentAccessModule,
    TypeOrmModule.forFeature([
      Tournaments
    ])
  ],
  controllers: [TournamentsController],
  providers: [TournamentsService, MyLoggerService, TournamentResolver],
  exports: [TournamentResolver, TournamentsService],
})
export class TournamentsModule {}
