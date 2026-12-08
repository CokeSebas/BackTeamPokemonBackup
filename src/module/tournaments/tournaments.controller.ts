import { Body, Controller, Get, Param, Post, Res, Req, SetMetadata, UseGuards, ValidationPipe } from '@nestjs/common';
import { TournamentsService } from './tournaments.service';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { Response } from 'express';
import { TournamentResolver } from "./tournament.resolver";
import { TournamentAccessGuard, TOURNAMENT_ID_SOURCE } from './tournament-access.guard';

@Controller('tournaments')
export class TournamentsController {
  constructor(
    private readonly tournamentsService: TournamentsService,
    private readonly logger: MyLoggerService,
    private readonly tournamentResolver: TournamentResolver
  ) {}

  @Get()
  findAll() {
    this.logger.log('(C) Getting all tournaments: ', TournamentsController.name);
    return this.tournamentsService.findAll();
  }

  @Post()
  @UseGuards(TournamentAccessGuard)
  @SetMetadata(TOURNAMENT_ID_SOURCE, 'create')
  async create(@Body(new ValidationPipe({ transform: true })) createTournamentDto: CreateTournamentDto, @Res() res: Response, @Req() req: any): Promise<Object> {
    this.logger.log('(C) Creating tournament', TournamentsController.name);

    const salida = await this.tournamentResolver.create(createTournamentDto, req.user.userId);

    if(salida[0].status == 'success'){
      return res.status(salida[0].code).json({salida});
    }else{
      return res.status(salida[0].code).json({salida});
    }
  }

  @Get('torneos-user/:id')
  async getTournamentsByUser(
    @Res() res: Response,
    @Param('id') id: number,
  ) {
    this.logger.log('(C) Getting tournaments by user: ', TournamentsController.name);

    let salida;

    if (Number(id) === 1) {
      salida = await this.tournamentResolver.getAllTournaments();
    } else {
      salida = await this.tournamentResolver.getTournamentsByUser(id);
    }

    return res.status(salida[0].code).json(salida[0]);
  }


  /**
   * Retorna todos los torneos con su standing (si existe)
   */
  @Get('with-standing/:id')
  async getTournamentsWithStanding(@Param('id') id: number) {
    return this.tournamentsService.getTournamentWithStanding(id);
  }
  
}
