import type { Request, Response } from 'express';
import { CONTRACT, failure, resolverResult, sendResolver } from './api-response';

const req = (path: string, method = 'GET') => ({ path, method, headers: { accept: CONTRACT } } as Request);

describe('HTTP contract', () => {
  it.each(['/api/users', '/api/pokemon', '/api/teams', '/api/tournaments'])('creates %s', path => {
    const body = resolverResult([{ status: 'success', code: 200, torneo: { id: 7 } }], req(path, 'POST'));
    expect(body).toMatchObject({ status: 'success', code: 201, data: { id: 7 } });
  });

  it('preserves pagination and sheet metadata', () => {
    const item = { status: 'success', code: 200, data: [], teamJson: 'paste', dataUser: { id: 1 },
      pagination: { page: 1, total: 0, limit: 10, totalPages: 0 } };
    expect(resolverResult([item], req('/api/teams'))).toMatchObject(item);
    expect(resolverResult([{ code: 200, datos: [1] }], req('/api/tournaments/torneos-user/1')).data).toEqual([1]);
  });

  it.each([['/api/users', 409], ['/api/pokemon/poke-user/7', 403], ['/api/teams/edit/3', 409]] as const)(
    'corrects misleading success codes on %s', (path, code) => {
      expect(resolverResult([{ status: 'error', code: 201 }], req(path))).toMatchObject({ status: 'error', code });
    });

  it('retains functional codes, validation messages and hides server internals', () => {
    expect(failure(401, { code: 'VERIFICATION_TOKEN_EXPIRED' }, '').errorCode).toBe('VERIFICATION_TOKEN_EXPIRED');
    expect(failure(403, { errorCode: 'EMAIL_NOT_VERIFIED', canResendVerification: true }, '').canResendVerification).toBe(true);
    expect(failure(400, { message: ['bad email'] }, '').errors).toEqual([{ message: 'bad email' }]);
    expect(JSON.stringify(failure(500, { message: 'private', code: 'SQL_ERROR' }, ''))).not.toMatch(/private|SQL_ERROR/);
  });

  it('keeps legacy response shapes until the client opts in', () => {
    const item = { code: 200, status: 'success', message: 'ok', data: [1] };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn(), req: { headers: {} } } as unknown as Response;
    sendResolver(res, [item], 'wrapped');
    expect(res.json).toHaveBeenCalledWith({ salida: [item] });
    sendResolver(res, [item], 'data');
    expect(res.json).toHaveBeenCalledWith([1]);
    res.req = req('/api/users');
    sendResolver(res, [item], 'wrapped');
    expect(res.json).toHaveBeenLastCalledWith(item);
  });
});
