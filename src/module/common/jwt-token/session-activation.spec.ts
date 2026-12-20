import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtTokenService } from './jwt-token.service';

describe('sesiones y activación de cuenta', () => {
  const jwt = new JwtService({ secret: 'test-secret' });
  const users = { findOne: jest.fn() };
  const service = new JwtTokenService({ log: jest.fn(), error: jest.fn() } as any, jwt, users as any);

  beforeEach(() => jest.resetAllMocks());
  it('rechaza tokens de sesión existentes si la cuenta está inactiva o ya no existe', async () => {
    const token = jwt.sign({ userId: 1 });
    users.findOne.mockResolvedValueOnce({ id: 1, isActive: false }).mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 1, isActive: null });
    await expect(service.validateSessionToken(token)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.validateSessionToken(token)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.validateSessionToken(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it('acepta la misma sesión una vez activada la cuenta', async () => {
    users.findOne.mockResolvedValue({ id: 1, isActive: true });
    await expect(service.validateSessionToken(jwt.sign({ userId: 1 }))).resolves.toEqual({ userId: 1, isAdmin: false });
  });
  it('rechaza tokens de correo y recuperación como sesión', async () => {
    await expect(service.validateSessionToken(jwt.sign({ email: 'x@example.com' }))).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.validateSessionToken(jwt.sign({ userId: 1, purpose: 'password-reset' }))).rejects.toBeInstanceOf(UnauthorizedException);
    expect(users.findOne).not.toHaveBeenCalled();
  });
});
