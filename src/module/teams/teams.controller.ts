import { sendResolver, success, wantsContract } from '../common/http/api-response';
import { Controller, Get, Post, Body, Patch, Param, Delete, Res, Headers, UploadedFiles, UseInterceptors, UseGuards, SetMetadata, Req, ForbiddenException, ValidationPipe, Query } from '@nestjs/common';
import { Response } from 'express';
import { TeamsService } from './teams.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { TeamsResolver } from './teams.resolver';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { TEAM_ACCESS, TeamAccessGuard } from './team-access.guard';
import { BulkOperationGuard } from '../../auth/bulk-operation.guard';
import { PublicListQueryDto } from '../common/dto/public-list-query.dto';

@Controller('teams')
export class TeamsController {
  constructor(
    private readonly logger: MyLoggerService,
    private readonly teamsService: TeamsService,
    private readonly teamsResolver: TeamsResolver
  ) {}

  @Post()
  @UseGuards(TeamAccessGuard)
  @SetMetadata(TEAM_ACCESS, 'create')
  async create(@Body(new ValidationPipe({ transform: true, whitelist: true })) createTeamDto: CreateTeamDto, @Res() res: Response): Promise<Object> {
    this.logger.log('(C) Creating team', TeamsController.name);
    const salida = await this.teamsResolver.create(createTeamDto);

    return sendResolver(res, salida, 'item');
  }

  @Get()
  async findAll(@Res() res: Response, @Query(new ValidationPipe({ transform: true })) query: PublicListQueryDto) {
    this.logger.log('(C) Getting all teams', TeamsController.name);
    const salida = await this.teamsResolver.getAll(query);
     return sendResolver(res, salida, 'item');
  }

  @Get('/teams-home')
  async getTeamsHome(@Res() res: Response) {
    this.logger.log('(C) Getting all teams', TeamsController.name);
    const salida = await this.teamsResolver.getTeamsHome();
    return sendResolver(res, salida, 'item');
  }

  @Get(':id')
  async findOne(@Res() res: Response, @Param('id') id: string, @Query('view') view?: string) {
    this.logger.log('(C) Getting team by id: '+id, TeamsController.name);
    const salida = await this.teamsResolver.getTeamById(+id, view === 'detail');
    return sendResolver(res, salida, 'item');
    //return this.teamsService.findOne(+id);
  }

  @Get('team-user/:id')
  @UseGuards(TeamAccessGuard)
  @SetMetadata(TEAM_ACCESS, 'team')
  async getTeamByUser(@Res() res: Response, @Param('id') id: string, @Req() req: any, @Query('view') view?: string) {
    this.logger.log('(C) Getting user team by team id: '+id, TeamsController.name);
    const salida = await this.teamsResolver.getUserTeam(+id, req.user.userId, view === 'detail');
    return sendResolver(res, salida, 'item');
  }

  @Get('teamsheet-user/:id')
  @UseGuards(TeamAccessGuard)
  @SetMetadata(TEAM_ACCESS, 'team')
  async getTeamSheetByUser(@Res() res: Response, @Param('id') id: string, @Req() req: any) {
    this.logger.log('(C) getTeamSheetByUserby team id: '+id, TeamsController.name);
    const salida = await this.teamsResolver.getUserTeamSheet(+id, req.user.userId);
    return sendResolver(res, salida, 'item');
  }

  @Get('/teams-user/:id')
  @UseGuards(TeamAccessGuard)
  @SetMetadata(TEAM_ACCESS, 'user')
  async getTeamsByUser(@Res() res: Response, @Param('id') id: string) {
    this.logger.log('(C) Getting teams by user: '+id, TeamsController.name);
    const salida = await this.teamsResolver.getTeamsByUser(+id);
    return sendResolver(res, salida, 'item');
  }

  @Post('/edit/:id')
  @UseGuards(TeamAccessGuard)
  @SetMetadata(TEAM_ACCESS, 'team')
  async editTeam(@Res() res: Response, @Param('id') id: string, @Body(new ValidationPipe({ transform: true, whitelist: true })) updateTeamDto: UpdateTeamDto, @Req() req: any) {
    this.logger.log('(C) Edit team: '+id, TeamsController.name);
    if (updateTeamDto.userId !== undefined && Number(updateTeamDto.userId) !== req.user.userId) throw new ForbiddenException('No se puede cambiar el propietario');
    const salida = await this.teamsResolver.editTeam(+id, updateTeamDto, req.user.userId);
    return sendResolver(res, salida, 'data');
  }
  @Delete(':id')
  @UseGuards(TeamAccessGuard)
  @SetMetadata(TEAM_ACCESS, 'team')
  remove(@Param('id') id: string) {
    return this.teamsService.remove(+id);
  }

  @Get('/teams/actualizarPokes/')
  @UseGuards(BulkOperationGuard)
  async getActualizarPokes(@Res() res: Response) {
    this.logger.log('(C) Actualizando pokes', TeamsController.name);
    const salida = await this.teamsResolver.actualizarPokes();
    if (wantsContract(res.req)) return res.status(200).json(success(salida, 200));
    return res.status(200).json(salida);
  }

  @Post('read-images')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'infoImage', maxCount: 1 },
        { name: 'statsImage', maxCount: 1 },
      ],
      {
        storage: memoryStorage(),
        limits: {
          fileSize: 10 * 1024 * 1024,
        },
      },
    ),
  )
  async readImages(
    @UploadedFiles() files: any,
  ): Promise<any> {

    if (!files?.infoImage?.length || !files?.statsImage?.length) {
      return {
        status: 'error',
        code: 'IMAGES_REQUIRED',
        message: 'Las dos imágenes son obligatorias.',
      };
    }

    return this.teamsService.readImages(
      files.infoImage[0],
      files.statsImage[0],
    );
  }
}
