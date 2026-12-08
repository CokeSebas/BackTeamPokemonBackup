import { Repository } from 'typeorm';
import { Notification } from '../../db/entities/notification.entity';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  it('consulta como máximo diez notificaciones, empezando por el ID más reciente', async () => {
    const notifications = [{ id: 12 }, { id: 11 }] as Notification[];
    const find = jest.fn().mockResolvedValue(notifications);
    const service = new NotificationService({ find } as unknown as Repository<Notification>);

    await expect(service.getAllNotifications()).resolves.toEqual(notifications);
    expect(find).toHaveBeenCalledWith({ order: { id: 'DESC' }, take: 10 });
  });
});
