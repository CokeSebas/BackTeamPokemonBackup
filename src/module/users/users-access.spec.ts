import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import * as request from 'supertest';
import { UsersController } from './users.controller';
import { UsersResolver } from './users.resolver';
import { UsersService } from './users.service';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { UserAccessGuard } from '../common/jwt-token/user-access.guard';
import { MyLoggerService } from '../common/logger/myLogger.service';

describe('autorización HTTP de cuentas', () => {
  let app: INestApplication;
  const jwt = new JwtService({ secret: 'test-secret' });
  const users = { findOne: jest.fn() };
  const resolver = {
    getAll: jest.fn().mockResolvedValue([{ code: 200, status: 'success', data: [] }]),
    getUserById: jest.fn().mockResolvedValue([{ data: { name: 'Trainer' } }]),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [UserAccessGuard, { provide: UsersResolver, useValue: resolver },
        { provide: UsersService, useValue: {} }, { provide: MyLoggerService, useValue: { log: jest.fn() } },
        { provide: JwtTokenService, useValue: new JwtTokenService(
          { log: jest.fn(), error: jest.fn() } as any, jwt, users as any,
        ) }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => {
    jest.clearAllMocks();
    users.findOne.mockResolvedValue({ id: 1, isActive: true, isAdmin: false });
  });
  afterAll(async () => app.close());
  it('solo permite listar a un administrador activo y comprueba cada cambio de rol', async () => {
    const token = jwt.sign({ userId: 1, isAdmin: true });
    const list = () => request(app.getHttpServer()).get('/users').set('Authorization', `Bearer ${token}`);
    await request(app.getHttpServer()).get('/users').expect(401);
    await request(app.getHttpServer()).get('/users').set('Authorization', 'Bearer invalid').expect(401);
    await list().expect(403);
    users.findOne.mockResolvedValueOnce({ id: 1, isActive: true, isOrganizer: true, isAdmin: false });
    await list().expect(403);
    users.findOne.mockResolvedValueOnce({ id: 1, isActive: false, isAdmin: true });
    await list().expect(401);
    expect(resolver.getAll).not.toHaveBeenCalled();
    users.findOne.mockResolvedValue({ id: 1, isActive: true, isAdmin: true });
    await list().expect(200);
    await request(app.getHttpServer()).get('/users/2').set('Authorization', `Bearer ${token}`).expect(403);
    users.findOne.mockResolvedValue({ id: 1, isActive: true, isAdmin: false });
    await list().expect(403);
    expect(resolver.getAll).toHaveBeenCalledTimes(1);
  });
  it('restringe los datos del perfil a su propietario', async () => {
    await request(app.getHttpServer()).get('/users/1').expect(401);
    const token = jwt.sign({ userId: 1 });
    await request(app.getHttpServer()).get('/users/2').set('Authorization', `Bearer ${token}`).expect(403);
    await request(app.getHttpServer()).get('/users/1').set('Authorization', `Bearer ${token}`).expect(200);
    expect(resolver.getUserById).toHaveBeenCalledTimes(1);
  });
});
