import { Controller, Get, Post, Body, Patch, Param, UseGuards, Req, SetMetadata, ValidationPipe } from '@nestjs/common';
import { MatchesService } from './matches.service';
import { SaveMatchRunDto } from './dto/save-match-run.dto';
import { CreateBulkMatchDto } from './dto/create-bulk-match.dto';
import { TournamentDetailDto } from './dto/tournament-detail.dto';
import { MatchOwnerGuard, MATCH_USER_SOURCE } from './match-owner.guard';

@Controller('matches')
export class MatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  
  @Post('bulk')
  @UseGuards(MatchOwnerGuard)
  async createBulk(@Body(new ValidationPipe({ transform: true })) dto: CreateBulkMatchDto, @Req() req: any) {
    return this.matchesService.createBulk({ ...dto, userId: req.user.userId });
  }

  @Get('/tournament-users/:id')
  @UseGuards(MatchOwnerGuard)
  @SetMetadata(MATCH_USER_SOURCE, 'param')
  getUserTournamentStats(@Param('id') id: number) {
    return this.matchesService.getUserTournamentStats(id);
  }

  @Patch('run')
  @UseGuards(MatchOwnerGuard)
  saveRun(
    @Body(new ValidationPipe({ transform: true })) dto: SaveMatchRunDto,
    @Req() req: { user: { userId: number } },
  ) {
    return this.matchesService.saveRun({ ...dto, userId: req.user.userId });
  }

  @Post('run-detail')
  @UseGuards(MatchOwnerGuard)
  getRunDetail(
    @Body(new ValidationPipe({ transform: true })) dto: TournamentDetailDto,
    @Req() req: { user: { userId: number } },
  ) {
    return this.matchesService.getRunDetail(req.user.userId, dto.name);
  }

  @Post('/tournament-detail')
  @UseGuards(MatchOwnerGuard)
  getTournamentDetail(
    @Body(new ValidationPipe({ transform: true })) dto: TournamentDetailDto,
    @Req() req: { user: { userId: number } },
  ) {
    return this.matchesService.getRunDetail(req.user.userId, dto.name);
  }

}
