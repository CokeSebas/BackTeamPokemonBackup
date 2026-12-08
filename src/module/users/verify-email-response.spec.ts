import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { PasswordEncriptService } from '../common/password-encript/password-encript.service';
import { MailService } from '../common/mail/mail.service';
import { UserAccessGuard } from '../common/jwt-token/user-access.guard';
import { UsersController } from './users.controller';
import { UsersResolver } from './users.resolver';
import { UsersService } from './users.service';

describe('respuesta de verificación de correo', () => {
  let app: INestApplication;
  const jwt = new JwtService({ secret: 'test-secret', signOptions: { expiresIn: '1d' } });
  const logger = { log: jest.fn(), error: jest.fn() };
  const user = { id: 12, name: 'Trainer', lastName: 'Test', email: 'test@example.com', passwordHash: 'sensitive-hash', googleId: 'private-google-id', futureSecret: 'future-secret', isActive: false, isAdmin: false };
  const users = { findOneByEmail: jest.fn().mockResolvedValue(user), verifyEmailUser: jest.fn().mockResolvedValue(user) };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [UsersResolver, UserAccessGuard,
        { provide: UsersService, useValue: users },
        { provide: MyLoggerService, useValue: logger },
        { provide: JwtTokenService, useValue: new JwtTokenService(logger as any, jwt) },
        { provide: PasswordEncriptService, useValue: {} },
        { provide: MailService, useValue: {} }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(async () => app.close());

  it('activa la cuenta y devuelve la respuesta sin credenciales ni campos desconocidos', async () => {
    const token = jwt.sign({ email: user.email });
    const response = await request(app.getHttpServer()).get('/users/verify-account').query({ token }).expect(200);
    const data = response.body.salida[0].data;
    expect(data).toEqual(expect.objectContaining({ id: 12, email: user.email, token: expect.any(String) }));
    expect(data.user).toEqual(expect.objectContaining({ id: 12, name: 'Trainer', isActive: true }));
    expect(JSON.stringify(response.body)).not.toContain('sensitive-hash');
    expect(data.user).not.toHaveProperty('passwordHash');
    expect(data.user).not.toHaveProperty('googleId');
    expect(data.user).not.toHaveProperty('futureSecret');
    expect(users.verifyEmailUser).toHaveBeenCalledWith(expect.objectContaining({ id: 12, isActive: true, passwordHash: 'sensitive-hash' }));
  });
});
