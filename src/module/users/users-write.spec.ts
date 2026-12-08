import { UsersResolver } from './users.resolver';
import { UsersService } from './users.service';

describe('protección de campos de usuario', () => {
  it('solo permite modificar campos de perfil', async () => {
    const users = { findOne: jest.fn().mockResolvedValue({ id: 1 }), update: jest.fn().mockResolvedValue({ affected: 1 }) };
    const logger = { log: jest.fn() };
    const resolver = new UsersResolver(users as any, logger as any, {} as any, {} as any, {} as any);
    await resolver.editUser(1, { name: 'Trainer', isAdmin: true, isOrganizer: true, isActive: true, passwordHash: 'unsafe' } as any);
    expect(users.update).toHaveBeenCalledWith(1, expect.objectContaining({ name: 'Trainer' }));
    const update = users.update.mock.calls[0][1];
    expect(update).not.toHaveProperty('isAdmin');
    expect(update).not.toHaveProperty('isOrganizer');
    expect(update).not.toHaveProperty('isActive');
    expect(update).not.toHaveProperty('passwordHash');
  });

  it('no acepta roles ni activación en un registro nuevo', async () => {
    const repository = { create: jest.fn(data => data), save: jest.fn(data => data) };
    const service = new UsersService(repository as any, { log: jest.fn() } as any);
    await service.create({ name: 'Trainer', email: 'x@example.com', isAdmin: true, isOrganizer: true, isActive: true } as any);
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ isAdmin: false, isOrganizer: false, isActive: false }));
  });
});
