import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Notification } from '../../db/entities/notification.entity';

@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
  ) {}

  async getAllNotifications(): Promise<Notification[]> {
    return this.notificationRepository.find({
      order: {
        id: 'DESC',
      },
      take: 10,
    });
  }

  async createNotification(
    notification: Partial<Notification>,
    manager?: EntityManager,
  ): Promise<Notification> {
    const repository = manager
      ? manager.getRepository(Notification)
      : this.notificationRepository;
    const entity = repository.create(notification);
    return await repository.save(entity);
  }
}
