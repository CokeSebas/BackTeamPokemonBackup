import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  SetMetadata,
  ValidationPipe,
} from '@nestjs/common';
import { TournamentAccessGuard, TOURNAMENT_ID_SOURCE } from '../tournaments/tournament-access.guard';
import { TournamentTopPlayerService } from './tournament-top-player.service';
import { CreateTournamentTopPlayerDto } from './dto/create-tournament-top-player.dto';
import { TournamentTopPlayer } from '../../db/entities/tournament-top-player.entity';
import { CreateTournamentTopDto } from './dto/create-tournament-top.dto';

@Controller('tournament-top-players')
export class TournamentTopPlayerController {
  constructor(
    private readonly topPlayerService: TournamentTopPlayerService,
  ) {}


  @Post('bulk')
  @UseGuards(TournamentAccessGuard)
  @SetMetadata(TOURNAMENT_ID_SOURCE, 'body')
  createTop(
    @Body(new ValidationPipe({ transform: true })) dto: CreateTournamentTopDto,
  ) {
    return this.topPlayerService.createTop(dto);
  }


  // ===============================
  // Registrar jugador Top
  // ===============================
  @Post()
  @UseGuards(TournamentAccessGuard)
  @SetMetadata(TOURNAMENT_ID_SOURCE, 'body')
  async create(
    @Body(new ValidationPipe({ transform: true })) dto: CreateTournamentTopPlayerDto,
  ): Promise<TournamentTopPlayer> {
    return this.topPlayerService.create(dto);
  }

  // ===============================
  // Obtener Top por torneo
  // ===============================
  @Get('tops/:tournamentId')
  async findByTournament(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
  ): Promise<TournamentTopPlayer[]> {
    //console.log('(C)Obteniendo tops para el torneo ID:', tournamentId);
    return this.topPlayerService.findByTournament(tournamentId);
  }
}
