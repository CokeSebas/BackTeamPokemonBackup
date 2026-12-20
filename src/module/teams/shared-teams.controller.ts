import { Controller, Get, Header, Param, ParseIntPipe, Post, Req, SetMetadata, UseGuards } from '@nestjs/common';
import { TEAM_ACCESS, TeamAccessGuard } from './team-access.guard';
import { SharedTeamsService } from './shared-teams.service';

@Controller('shared-teams')
export class SharedTeamsController {
  constructor(private readonly shares: SharedTeamsService) {}

  @Post(':id')
  @UseGuards(TeamAccessGuard)
  @SetMetadata(TEAM_ACCESS, 'optional')
  create(@Param('id', ParseIntPipe) id: number, @Req() req: { user?: { userId: number } }) {
    return this.shares.create(id, req.user?.userId ?? null);
  }

  @Get(':code')
  @Header('Cache-Control', 'no-store')
  open(@Param('code') code: string) {
    return this.shares.open(code);
  }
}
