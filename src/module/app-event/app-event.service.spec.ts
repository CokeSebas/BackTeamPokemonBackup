import { Repository } from 'typeorm';
import { AppEvent } from '../../db/entities/app-events.entity';
import { AppEventService } from './app-event.service';

describe('AppEventService', () => {
  const originalEnv = process.env;
  const repository = { create: jest.fn(), save: jest.fn() };
  const service = new AppEventService(repository as unknown as Repository<AppEvent>);
  const data = { eventType: 'view_team' };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
  });
  afterEach(() => {
    process.env = originalEnv;
  });

  it.each([undefined, 'development', 'local', 'test'])('omite eventos con NODE_ENV=%s', async env => {
    if (env === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = env;
    await expect(service.createEvent(data)).resolves.toBeNull();
    expect(repository.create).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('guarda el evento en producción', async () => {
    process.env.NODE_ENV = 'production';
    repository.create.mockReturnValue(data);
    repository.save.mockResolvedValue({ ...data, id: 1 });
    await expect(service.createEvent(data)).resolves.toEqual({ ...data, id: 1 });
    expect(repository.save).toHaveBeenCalledWith(data);
  });
});
