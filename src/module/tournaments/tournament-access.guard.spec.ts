import { BadRequestException, ExecutionContext, ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { TournamentAccessGuard } from './tournament-access.guard';

describe('permisos de administración de torneos', () => {
  const jwt = new JwtService({ secret: 'test-secret' });
  const users = { findOne: jest.fn() };
  const tournaments = { findOne: jest.fn() };
  let request: any;
  let source: string;
  let guard: TournamentAccessGuard;
  let context: ExecutionContext;
  beforeEach(() => {
    jest.resetAllMocks();
    source = 'id';
    request = { headers: { authorization: `Bearer ${jwt.sign({ userId: 1 })}` }, params: { id: '10' }, body: {} };
    guard = new TournamentAccessGuard({ get: () => source } as any, { validateSessionToken: (token: string) => jwt.verify(token) } as any, users as any, tournaments as any);
    context = { getHandler: () => ({}), switchToHttp: () => ({ getRequest: () => request }) } as any;
    tournaments.findOne.mockResolvedValue({ id: 10, userId: 1 });
  });
  it('permite al organizador propietario y a un administrador de otro torneo', async () => {
    users.findOne.mockResolvedValueOnce({ id: 1, isOrganizer: true, isAdmin: false });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    users.findOne.mockResolvedValueOnce({ id: 1, isOrganizer: false, isAdmin: true });
    tournaments.findOne.mockResolvedValueOnce({ id: 10, userId: 2 });
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
  it('rechaza a un organizador ajeno y a un dueño sin perfil organizador', async () => {
    users.findOne.mockResolvedValue({ id: 1, isOrganizer: true, isAdmin: false });
    tournaments.findOne.mockResolvedValueOnce({ id: 10, userId: 2 });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
    users.findOne.mockResolvedValue({ id: 1, isOrganizer: false, isAdmin: false });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('no concede privilegios cuando los roles son nulos', async () => {
    users.findOne.mockResolvedValue({ id: 1, isOrganizer: null, isAdmin: null });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('rechaza credenciales inválidas, usuarios y torneos inexistentes', async () => {
    request.headers.authorization = 'Bearer invalid';
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    request.headers.authorization = `Bearer ${jwt.sign({ userId: 1 })}`;
    users.findOne.mockResolvedValueOnce(null);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    users.findOne.mockResolvedValue({ id: 1, isAdmin: true });
    tournaments.findOne.mockResolvedValueOnce(null);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(NotFoundException);
    request.params.id = 'abc';
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(BadRequestException);
  });
  it('toma el torneo del cuerpo para tops', async () => {
    source = 'body';
    request.body.tournamentId = 25;
    users.findOne.mockResolvedValue({ id: 1, isAdmin: true });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(tournaments.findOne).toHaveBeenCalledWith({ where: { id: 25 } });
  });
});
