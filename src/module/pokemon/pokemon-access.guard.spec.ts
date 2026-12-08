import { ExecutionContext, ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PokemonAccessGuard } from './pokemon-access.guard';

describe('PokemonAccessGuard', () => {
  const jwt = new JwtService({ secret: 'test-secret' });
  const findOne = jest.fn();
  let access: string;
  let request: any;
  let guard: PokemonAccessGuard;
  let context: ExecutionContext;
  beforeEach(() => {
    jest.clearAllMocks();
    access = 'pokemon';
    request = { headers: {}, params: { id: '10' }, body: {} };
    guard = new PokemonAccessGuard({ get: () => access } as any, { validateSessionToken: (token: string) => jwt.verify(token) } as any, { findOne } as any);
    context = { getHandler: () => ({}), switchToHttp: () => ({ getRequest: () => request }) } as any;
  });
  it('exige JWT válido y propiedad para acceder a un Pokémon', async () => {
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    request.headers.authorization = `Bearer ${jwt.sign({ userId: 1 })}`;
    findOne.mockResolvedValueOnce({ userId: 1 }).mockResolvedValueOnce({ userId: 2 }).mockResolvedValueOnce(null);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(NotFoundException);
  });
  it('impide crear o consultar Pokémon de otro usuario', async () => {
    request.headers.authorization = `Bearer ${jwt.sign({ userId: 1 })}`;
    access = 'create';
    request.body.userId = 2;
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
    access = 'user';
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
    request.params.id = '1';
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});
