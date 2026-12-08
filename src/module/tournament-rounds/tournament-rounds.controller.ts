import { Controller, Get, Post, Body, Patch, Param, Delete, UseInterceptors, UploadedFile, BadRequestException, ParseIntPipe, NotFoundException, UseGuards, SetMetadata } from '@nestjs/common';
import { TournamentAccessGuard, TOURNAMENT_ID_SOURCE } from '../tournaments/tournament-access.guard';
import { TournamentRoundsService } from './tournament-rounds.service';
import { FileInterceptor } from '@nestjs/platform-express';
import { HTML_UPLOAD_OPTIONS, validateHtmlUpload } from '../common/html-upload';

@Controller('tournament-rounds')
export class TournamentRoundsController {
  constructor(private readonly tournamentRoundsService: TournamentRoundsService) {}

  @Post('/upload-round/:id')
  @UseGuards(TournamentAccessGuard)
  @SetMetadata(TOURNAMENT_ID_SOURCE, 'id')
  @UseInterceptors(FileInterceptor('file', HTML_UPLOAD_OPTIONS))
  async uploadRound( @UploadedFile() file: Express.Multer.File, @Param('id') idTorneo: number) {
    return this.tournamentRoundsService.parseAndSave(
      validateHtmlUpload(file),idTorneo
    );
  }
  

  @Get('/latest-round/:id')
  async getLatestRound(
    @Param('id', ParseIntPipe) tournamentId: number,
  ) {
    const round =
      await this.tournamentRoundsService.findLatestRound(
        tournamentId,
      );

    if (!round) {
      throw new NotFoundException(
        'El torneo no tiene rondas registradas',
      );
    }

    return round;
  }

}
