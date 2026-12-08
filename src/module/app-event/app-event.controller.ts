import { Body, Controller, Post, ValidationPipe } from '@nestjs/common';
import { AppEventService } from './app-event.service';
import { CreateAppEventDto } from './dto/create-app-event.dto';

@Controller('app-events')
export class AppEventController {
  constructor(
    private readonly appEventService: AppEventService,
  ) {}

  @Post()
  async createEvent(@Body(new ValidationPipe({ transform: true })) body: CreateAppEventDto) {
    console.log('(C) Creating app event:');
    return await this.appEventService.createEvent({
      userId: body.userId ?? null,
      eventType: body.eventType,
      teamName: body.teamName ?? null,
      actionType: body.actionType ?? null,
      language: body.language ?? null,
      userAgent: body.userAgent ?? null,
    });
  }
}
