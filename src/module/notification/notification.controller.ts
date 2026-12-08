import { Body, Controller, Get, Post, ValidationPipe } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { Notification } from '../../db/entities/notification.entity';
import { CreateNotificationDto } from './dto/create-notification.dto';

@Controller('notification')
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService,
  ) {}

  @Get()
  async getAllNotifications(): Promise<Notification[]> {
    return this.notificationService.getAllNotifications();
  }

  @Post()
  async createNotification(
    @Body(new ValidationPipe({ transform: true, whitelist: true })) notification: CreateNotificationDto,
  ): Promise<Notification> {
    return this.notificationService.createNotification({ ...notification, publishDate: notification.publishDate as unknown as Date });
  }
}
