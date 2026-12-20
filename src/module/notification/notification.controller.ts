import { Controller, Get } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { Notification } from '../../db/entities/notification.entity';

@Controller('notification')
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService,
  ) {}

  @Get()
  async getAllNotifications(): Promise<Notification[]> {
    return this.notificationService.getAllNotifications();
  }
}
