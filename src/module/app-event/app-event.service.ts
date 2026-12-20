import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AppEvent } from '../../db/entities/app-events.entity';
import { CreateAppEventDto } from './dto/create-app-event.dto';

@Injectable()
export class AppEventService {
  constructor(
    @InjectRepository(AppEvent)
    private readonly appEventRepository: Repository<AppEvent>,
  ) {}

  async createEvent(data: CreateAppEventDto, repository = this.appEventRepository): Promise<AppEvent | null> {
    if (process.env.NODE_ENV !== 'production') return null;

    const event = repository.create({
      userId: data.userId ?? null,
      eventType: data.eventType,
      teamName: data.teamName ?? null,
      actionType: data.actionType ?? null,
      language: data.language ?? null,
      userAgent: data.userAgent ?? null,
    });

    return await repository.save(event);
  }
}
