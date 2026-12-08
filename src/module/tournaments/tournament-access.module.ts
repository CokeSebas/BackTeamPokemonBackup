import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../../db/entities/user.entity';
import { Tournaments } from '../../db/entities/tournaments.entity';
import { CommonModule } from '../common/common.module';
import { TournamentAccessGuard } from './tournament-access.guard';

@Module({
  imports: [TypeOrmModule.forFeature([User, Tournaments]), CommonModule],
  providers: [TournamentAccessGuard],
  exports: [TournamentAccessGuard, TypeOrmModule, CommonModule],
})
export class TournamentAccessModule {}
