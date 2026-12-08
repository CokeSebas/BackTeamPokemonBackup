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
  const resolver = { getUserById: jest.fn().mockResolvedValue([{ data: { name: 'Trainer' } }]) };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [UserAccessGuard, { provide: UsersResolver, useValue: resolver },
        { provide: UsersService, useValue: {} }, { provide: MyLoggerService, useValue: { log: jest.fn() } },
        { provide: JwtTokenService, useValue: { validateSessionToken: (token: string) => jwt.verify(token) } }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());
  it('restringe los datos del perfil a su propietario', async () => {
    await request(app.getHttpServer()).get('/users/1').expect(401);
    const token = jwt.sign({ userId: 1 });
    await request(app.getHttpServer()).get('/users/2').set('Authorization', `Bearer ${token}`).expect(403);
    await request(app.getHttpServer()).get('/users/1').set('Authorization', `Bearer ${token}`).expect(200);
    expect(resolver.getUserById).toHaveBeenCalledTimes(1);
  });
});
