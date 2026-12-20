import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { configureApp } from '../src/app-setup';
import { BulkOperationGuard } from '../src/auth/bulk-operation.guard';
import { CONTRACT } from '../src/module/common/http/api-response';
import { UserAccessGuard } from '../src/module/common/jwt-token/user-access.guard';
import { MyLoggerService } from '../src/module/common/logger/myLogger.service';
import { TeamAccessGuard } from '../src/module/teams/team-access.guard';
import { TeamsController } from '../src/module/teams/teams.controller';
import { TeamsResolver } from '../src/module/teams/teams.resolver';
import { TeamsService } from '../src/module/teams/teams.service';
import { UsersController } from '../src/module/users/users.controller';
import { UsersResolver } from '../src/module/users/users.resolver';
import { UsersService } from '../src/module/users/users.service';

describe('Negotiated responses at controller boundaries', () => {
  let app: INestApplication;
  const item = { status: 'success', code: 200, message: 'ok', data: { id: 8 } };
  const pagination = { page: 1, limit: 10, total: 1, totalPages: 1 };
  const loginUser = jest.fn();

  beforeAll(async () => {
    const builder = Test.createTestingModule({
      controllers: [UsersController, TeamsController],
      providers: [
        { provide: MyLoggerService, useValue: { log: jest.fn() } },
        { provide: UsersService, useValue: {} },
        { provide: TeamsService, useValue: {} },
        { provide: UsersResolver, useValue: {
          getAll: () => [{ ...item, data: [item.data] }],
          getUserById: () => [item], loginUser,
        } },
        { provide: TeamsResolver, useValue: {
          getAll: () => [{ ...item, data: [item.data], pagination }],
        } },
      ],
    });
    for (const guard of [TeamAccessGuard, BulkOperationGuard, UserAccessGuard]) {
      builder.overrideGuard(guard).useValue({ canActivate: () => true });
    }
    app = (await builder.compile()).createNestApplication();
    configureApp(app);
    await app.init();
  });
  afterAll(() => app.close());

  it('negotiates both user response shapes', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/users/8').expect(200, [item]);
    await request(server).get('/api/users/8').set('Accept', CONTRACT).expect(200, item);
    const list = { ...item, data: [item.data] };
    await request(server).get('/api/users').expect(200, { salida: [list] });
    await request(server).get('/api/users').set('Accept', CONTRACT + ', application/json').expect(200, list);
  });

  it('keeps pagination and reports validation errors', async () => {
    const teams = () => request(app.getHttpServer()).get('/api/teams').set('Accept', CONTRACT);
    await teams().query({ page: 1 }).expect(200, { ...item, data: [item.data], pagination });
    const invalid = await teams().query({ page: 0 }).expect(400);
    expect(invalid.body).toMatchObject({ code: 400, errorCode: 'VALIDATION_ERROR', data: null });
    expect(invalid.body.errors[0].message).toContain('page');
  });

  it('keeps login actions and hides internal errors', async () => {
    const login = () => request(app.getHttpServer()).post('/api/users/login').set('Accept', CONTRACT)
      .send({ email: 'user@example.org', passwordHash: 'test' });
    loginUser.mockResolvedValueOnce([{ status: 'error', code: 403, errorCode: 'EMAIL_NOT_VERIFIED', canResendVerification: true }]);
    expect((await login().expect(403)).body).toMatchObject({ errorCode: 'EMAIL_NOT_VERIFIED', canResendVerification: true });
    loginUser.mockRejectedValueOnce(new Error('private details'));
    const result = await login().expect(500);
    expect(result.body.errorCode).toBe('INTERNAL_SERVER_ERROR');
    expect(result.text).not.toContain('private details');
  });

  it('rejects missing images instead of reporting a successful creation', async () => {
    const result = await request(app.getHttpServer()).post('/api/teams/read-images').set('Accept', CONTRACT).expect(400);
    expect(result.body).toMatchObject({ errorCode: 'IMAGES_REQUIRED', code: 400, data: null });
  });
});
