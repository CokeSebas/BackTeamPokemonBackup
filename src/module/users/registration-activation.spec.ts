import { JwtService } from '@nestjs/jwt';
import { JwtTokenService } from '../common/jwt-token/jwt-token.service';
import { UsersResolver } from './users.resolver';

describe('registro y activación', () => {
  it('envía el enlace sin entregar sesión y permite autenticar después de activar', async () => {
    const user = { id: 1, email: 'test@example.com', name: 'Test', isActive: false };
    const users = {
      findOneByEmail: jest.fn().mockResolvedValueOnce(null).mockResolvedValue(user),
      create: jest.fn().mockResolvedValue(user),
      verifyEmailUser: jest.fn().mockResolvedValue(user),
      findOne: jest.fn().mockImplementation(async () => user),
    };
    const logger = { log: jest.fn(), error: jest.fn(), verbose: jest.fn() };
    const jwt = new JwtService({ secret: 'test-secret' });
    const tokens = new JwtTokenService(logger as any, jwt, { findOne: users.findOne } as any);
    const mail = { sendVerificationEmail: jest.fn().mockResolvedValue(undefined) };
    const resolver = new UsersResolver(users as any, logger as any, { encriptPassword: jest.fn().mockResolvedValue('hash') } as any, tokens, mail as any);
    const created: any = await resolver.create({ email: user.email, passwordHash: 'password', provider: 'local' } as any);
    expect(created[0].data.token).toBeNull();
    const oldToken = jwt.sign({ userId: user.id });
    await expect(tokens.validateSessionToken(oldToken)).rejects.toThrow();
    const verificationToken = mail.sendVerificationEmail.mock.calls[0][1];
    const verified: any = await resolver.verifyEmail(verificationToken);
    expect(user.isActive).toBe(true);
    await expect(tokens.validateSessionToken(verified[0].data.token)).resolves.toEqual({ userId: user.id, isAdmin: false });
  });
});
