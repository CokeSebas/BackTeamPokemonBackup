import {
  Controller,
  Post,
  Param,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
  Get,
  ParseIntPipe,
  UseGuards,
  SetMetadata,
} from '@nestjs/common';
import { TournamentAccessGuard, TOURNAMENT_ID_SOURCE } from '../tournaments/tournament-access.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import { TournamentStandingService } from './tournament-standing.service';
import { HTML_UPLOAD_OPTIONS, validateHtmlUpload } from '../common/html-upload';

@Controller('tournament-standing')
export class TournamentStandingController {
  constructor(
    private readonly tournamentStandingService: TournamentStandingService,
  ) {}

  @Post('upload-standing/:tournamentId')
  @UseGuards(TournamentAccessGuard)
  @SetMetadata(TOURNAMENT_ID_SOURCE, 'tournamentId')
  @UseInterceptors(FileInterceptor('file', HTML_UPLOAD_OPTIONS))
  async uploadStanding(
    @Param('tournamentId') tournamentId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    await this.tournamentStandingService.registerStandingFromHtml(
      Number(tournamentId),
      validateHtmlUpload(file),
    );

    return {
      message: 'Standing cargado correctamente',
    };
  }

  @Get(':tournamentId')
  async getStandingByTournament(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
  ) {
    return this.tournamentStandingService.getStandingByTournamentId(
      tournamentId,
    );
  }
}
