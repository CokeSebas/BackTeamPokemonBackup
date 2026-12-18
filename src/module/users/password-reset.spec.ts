import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { PasswordEncriptService } from '../common/password-encript/password-encript.service';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { UsersResolver } from './users.resolver';

describe('recuperación de contraseña', () => {
  const jwt = new JwtService({ secret: 'test-secret', signOptions: { expiresIn: '1d' } });
  const logger = { log: jest.fn(), error: jest.fn() };
  const tokens = new JwtTokenService(logger as any, jwt);
  const users = { findOneByEmail: jest.fn(), updatePassword: jest.fn() };
  const passwords = { encriptPassword: jest.fn().mockResolvedValue('hash') };
  const mail = { sendResetPasswordEmail: jest.fn() };
  const resolver = new UsersResolver(users as any, logger as any, passwords as any, tokens, mail as any);

  beforeEach(() => { jest.clearAllMocks(); users.findOneByEmail.mockResolvedValue({ email: 'user@example.com' }); });

  it('emite un token de recuperación válido durante una hora y cambia la contraseña', async () => {
    await resolver.forgotPassword({ email: 'user@example.com' } as any);
    const token = mail.sendResetPasswordEmail.mock.calls[0][1];
    const payload = jwt.verify(token);
    expect(payload.purpose).toBe('password-reset');
    expect(payload.exp - payload.iat).toBe(3600);
    await resolver.resetPassword({ token, newPassword: 'new-password' });
    expect(users.updatePassword).toHaveBeenCalledWith(expect.objectContaining({ passwordHash: 'hash' }));
  });

  it('rechaza tokens falsificados, vencidos y de verificación sin actualizar la cuenta', async () => {
    const invalid = [
      new JwtService({ secret: 'wrong' }).sign({ email: 'user@example.com', purpose: 'password-reset' }),
      new JwtService({ secret: 'test-secret' }).sign({ email: 'user@example.com', purpose: 'password-reset', exp: Math.floor(Date.now() / 1000) - 1 }),
      jwt.sign({ email: 'user@example.com' }),
    ];
    for (const token of invalid) {
      await expect(resolver.resetPassword({ token, newPassword: 'new-password' })).rejects.toBeInstanceOf(UnauthorizedException);
    }
    expect(users.findOneByEmail).not.toHaveBeenCalled();
    expect(users.updatePassword).not.toHaveBeenCalled();
  });

  it('no permite activar una cuenta con un token de recuperación', async () => {
    const token = await tokens.createPasswordResetToken('user@example.com');
    await expect(resolver.verifyEmail(token)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(users.findOneByEmail).not.toHaveBeenCalled();
  });

  it('no habilita acceso local por correo para una cuenta de Google', async () => {
    const email = 'user@example.com';
    users.findOneByEmail.mockResolvedValue({ email, googleId: 'google-sub', passwordHash: null });
    const reset = await tokens.createPasswordResetToken(email);
    await expect(resolver.resetPassword({ token: reset, newPassword: 'new-password' }))
      .rejects.toBeInstanceOf(UnauthorizedException);
    await expect(resolver.verifyEmail(jwt.sign({ email }))).rejects.toBeInstanceOf(UnauthorizedException);
    expect(users.updatePassword).not.toHaveBeenCalled();
    await expect(new PasswordEncriptService(logger as unknown as MyLoggerService)
      .comparePassword('local-password', null)).resolves.toBe(false);
  });
});
