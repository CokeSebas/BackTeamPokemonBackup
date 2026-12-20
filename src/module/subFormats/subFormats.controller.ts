import { Body, Controller, Get, Post, UseGuards, ValidationPipe } from '@nestjs/common';
import { AdminOnly, UserAccessGuard } from '../common/jwt-token/user-access.guard';
import { CreateSubFormatDto } from './dto/create-subformat.dto';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { SubFormatsService } from './subFormats.service';

@Controller('subformats')
export class SubFormatsController {
  constructor(
      private readonly subFormatsService: SubFormatsService,
      private readonly logger: MyLoggerService
  ){}

  @Post()
  @AdminOnly()
  @UseGuards(UserAccessGuard)
  create(@Body(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true })) body: CreateSubFormatDto) {
    return this.subFormatsService.create(body);
  }

  @Get()
  findAll() {
    this.logger.log('(C) Getting all formats: ', SubFormatsController.name);
    return this.subFormatsService.findAll();
  }
}
