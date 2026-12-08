import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
  Param,
  ParseIntPipe,
  Get,
  UseGuards,
  SetMetadata,
} from '@nestjs/common';
import { TournamentAccessGuard, TOURNAMENT_ID_SOURCE } from '../tournaments/tournament-access.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import { TournamentRoundResultService } from './tournament-round-result.service';
import { HTML_UPLOAD_OPTIONS, validateHtmlUpload } from '../common/html-upload';

@Controller('tournament-results')
export class TournamentRoundResultController {
  constructor(
    private readonly resultService: TournamentRoundResultService,
  ) {}

  /**
   * POST /tournaments/rounds/:tournamentId/upload-results
   */
  @Post('/upload-results/:tournamentId')
  @UseGuards(TournamentAccessGuard)
  @SetMetadata(TOURNAMENT_ID_SOURCE, 'tournamentId')
  @UseInterceptors(FileInterceptor('file', HTML_UPLOAD_OPTIONS))
  async uploadResults(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.resultService.parseAndSave(
      tournamentId,
      validateHtmlUpload(file),
    );
  }

  @Get('/latest-round/results/:tournamentId')
  async getLatestRoundResults(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
  ) {
    return this.resultService.getLatestRoundResultsByTournament(
      tournamentId,
    );
  }
}
