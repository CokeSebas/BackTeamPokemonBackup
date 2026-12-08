import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { UserAccessGuard } from '../common/jwt-token/user-access.guard';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { UsersController } from './users.controller';
import { UsersResolver } from './users.resolver';
import { UsersService } from './users.service';

describe('validación HTTP de cuentas', () => {
  let app: INestApplication;
  const jwt = new JwtService({ secret: 'test-secret' });
  const ok = [{ status: 'success', code: 200 }];
  const resolver = {
    create: jest.fn().mockResolvedValue(ok),
    loginUser: jest.fn().mockResolvedValue(ok),
    editUser: jest.fn().mockResolvedValue(ok),
    changePassword: jest.fn().mockResolvedValue(ok),
    forgotPassword: jest.fn().mockResolvedValue(ok),
    resetPassword: jest.fn().mockResolvedValue(ok),
    resendVerificationEmail: jest.fn().mockResolvedValue(ok),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        UserAccessGuard,
        { provide: UsersResolver, useValue: resolver },
        { provide: UsersService, useValue: {} },
        { provide: MyLoggerService, useValue: { log: jest.fn() } },
        {
          provide: JwtTokenService,
          useValue: {
            validateSessionToken: (token: string) => jwt.verify(token),
          },
        },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());

  const validUser = {
    name: 'Usuario',
    lastName: 'Ejemplo',
    email: 'test@example.com',
    passwordHash: 'password',
    provider: 'local',
    avatarUrl: '',
    nickName: 'test',
  };
  it('acepta los contratos actuales de registro e inicio de sesión', async () => {
    await request(app.getHttpServer())
      .post('/users')
      .send(validUser)
      .expect(200);
    await request(app.getHttpServer())
      .post('/users/login')
      .send({ email: validUser.email, passwordHash: validUser.passwordHash })
      .expect(200);
    expect(resolver.create).toHaveBeenCalledTimes(1);
    expect(resolver.loginUser).toHaveBeenCalledTimes(1);
  });
  it('rechaza datos inválidos de registro o login antes de acceder al servicio', async () => {
    await request(app.getHttpServer())
      .post('/users')
      .send({ ...validUser, email: 'invalid' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/users')
      .send({ ...validUser, provider: 'unknown' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/users')
      .send({ ...validUser, passwordHash: '' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/users/login')
      .send({ email: validUser.email })
      .expect(400);
    expect(resolver.create).not.toHaveBeenCalled();
    expect(resolver.loginUser).not.toHaveBeenCalled();
  });
  it('valida solicitudes de recuperación y reenvío', async () => {
    await request(app.getHttpServer())
      .post('/users/forgot-password')
      .send({ email: validUser.email })
      .expect(200);
    await request(app.getHttpServer())
      .post('/users/resend-verification-email')
      .send({ email: validUser.email })
      .expect(200);
    await request(app.getHttpServer())
      .post('/users/reset-password')
      .send({ token: 'example', newPassword: 'password' })
      .expect(200);
    jest.clearAllMocks();
    await request(app.getHttpServer())
      .post('/users/forgot-password')
      .send({ email: 'bad' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/users/resend-verification-email')
      .send({})
      .expect(400);
    await request(app.getHttpServer())
      .post('/users/reset-password')
      .send({ token: 'example', newPassword: '   ' })
      .expect(400);
    expect(resolver.forgotPassword).not.toHaveBeenCalled();
    expect(resolver.resendVerificationEmail).not.toHaveBeenCalled();
    expect(resolver.resetPassword).not.toHaveBeenCalled();
  });
  it('acepta edición de perfil y rechaza una contraseña incompleta', async () => {
    const authorization = `Bearer ${jwt.sign({ userId: 1 })}`;
    await request(app.getHttpServer())
      .post('/users/edit/1')
      .set('Authorization', authorization)
      .send({
        name: 'Usuario',
        lastName: 'Ejemplo',
        email: validUser.email,
        avatarUrl: '',
        nickName: 'test',
        isOrganizer: false,
      })
      .expect(200);
    await request(app.getHttpServer())
      .post('/users/edit/password/1')
      .set('Authorization', authorization)
      .send({ currentPassword: 'old', newPassword: 'new' })
      .expect(200);
    resolver.changePassword.mockClear();
    await request(app.getHttpServer())
      .post('/users/edit/password/1')
      .set('Authorization', authorization)
      .send({ currentPassword: '', newPassword: 'new' })
      .expect(400);
    expect(resolver.changePassword).not.toHaveBeenCalled();
    resolver.editUser.mockClear();
    await request(app.getHttpServer())
      .post('/users/edit/1')
      .set('Authorization', authorization)
      .send({ name: null })
      .expect(400);
    expect(resolver.editUser).not.toHaveBeenCalled();
  });
});
