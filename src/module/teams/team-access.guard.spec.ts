import { ExecutionContext, ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { TeamAccessGuard, TeamAccess } from './team-access.guard';

describe('TeamAccessGuard', () => {
  const jwt = new JwtService({ secret: 'test-secret' });
  const validateToken = jest.fn((token: string) => Promise.resolve(jwt.verify(token)));
  const findOne = jest.fn();
  let access: TeamAccess;
  let request: any;
  let guard: TeamAccessGuard;
  let context: ExecutionContext;

  beforeEach(() => {
    jest.clearAllMocks();
    access = 'team';
    request = { headers: {}, params: { id: '10' }, body: {} };
    guard = new TeamAccessGuard({ get: () => access } as unknown as Reflector, { validateSessionToken: validateToken } as any, { findOne } as any);
    context = { getHandler: () => ({}), switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
  });

  const authorize = (payload: object, secret = 'test-secret', options = {}) => {
    request.headers.authorization = `Bearer ${jwt.sign(payload, { secret, ...options })}`;
  };

  it('rechaza tokens ausentes, falsificados y vencidos', async () => {
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    authorize({ userId: 1 }, 'other-secret');
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    authorize({ userId: 1, exp: Math.floor(Date.now() / 1000) - 1 });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    authorize({ email: 'user@example.com' });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(findOne).not.toHaveBeenCalled();
  });

  it('permite al propietario y rechaza a otros usuarios o equipos inexistentes', async () => {
    authorize({ userId: 1 });
    findOne.mockResolvedValueOnce({ userId: 1 }).mockResolvedValueOnce({ userId: 2 }).mockResolvedValueOnce(null);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('impide consultar equipos o crear equipos a nombre de otro usuario', async () => {
    authorize({ userId: 1 });
    access = 'user';
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
    request.params.id = '1';
    await expect(guard.canActivate(context)).resolves.toBe(true);
    access = 'create';
    request.body.userId = 2;
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
    request.body.userId = 1;
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('allows guests but rejects invalid credentials for sharing', async () => {
    access = 'optional';
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toBeUndefined();
    request.headers.authorization = 'Bearer invalid';
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    authorize({ userId: 7 });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user.userId).toBe(7);
  });
});
