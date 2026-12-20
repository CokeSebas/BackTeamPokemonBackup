import { UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';

export const CONTRACT = 'application/vnd.pokecircuit.v1+json';

export interface ApiResponse<T> {
  status: 'success' | 'error';
  code: number;
  message: string;
  data: T | null;
  pagination?: { page: number; limit: number; total: number; totalPages: number };
  errorCode?: string;
  errors?: { field?: string; message: string }[];
  canResendVerification?: boolean;
  teamJson?: string;
  dataUser?: unknown;
}

export enum ApiError {
  Validation = 'VALIDATION_ERROR',
  Credentials = 'INVALID_CREDENTIALS',
  Token = 'INVALID_TOKEN',
  Key = 'INVALID_API_KEY',
  Forbidden = 'ACCESS_DENIED',
  Missing = 'NOT_FOUND',
  Conflict = 'CONFLICT',
  Limit = 'RATE_LIMIT_EXCEEDED',
  Internal = 'INTERNAL_SERVER_ERROR',
}

export function wantsContract(req: Request): boolean {
  return req?.headers?.accept?.split(',').some(type => type.trim() === CONTRACT) ?? false;
}

type Fields = Record<string, unknown>;
function fields(value: unknown): Fields {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Fields : {};
}

export class ApiUnauthorizedException extends UnauthorizedException {
  constructor(message: string, readonly errorCode: ApiError = ApiError.Token) {
    super(message);
  }
}

function errorId(code: number, body: Fields, path: string): string {
  if (code >= 500) return ApiError.Internal;
  const supplied = body.errorCode ?? body.code;
  if (typeof supplied === 'string' && /^[A-Z][A-Z0-9_]+$/.test(supplied)) return supplied;
  switch (code) {
    case 400: return ApiError.Validation;
    case 401:
      if (path === '/api/users/login') return ApiError.Credentials;
      return 'UNAUTHORIZED';
    case 403: return ApiError.Forbidden;
    case 404: return /^\/api\/teams\/\d+$/.test(path) ? 'TEAM_NOT_FOUND' : ApiError.Missing;
    case 409: return path === '/api/users' ? 'EMAIL_ALREADY_EXISTS' : ApiError.Conflict;
    case 413: return 'PAYLOAD_TOO_LARGE';
    case 429: return ApiError.Limit;
    default: return 'HTTP_ERROR';
  }
}

export function failure(code: number, value: unknown, path: string): ApiResponse<null> {
  const body = fields(value);
  const detail = typeof value === 'string' ? value : body.message;
  const message = code >= 500 ? 'Error interno del servidor'
    : typeof detail === 'string' ? detail
    : Array.isArray(detail) ? 'Los datos enviados no son válidos' : 'Error en la solicitud';
  const result: ApiResponse<null> = {
    status: 'error', code, message, data: null, errorCode: errorId(code, body, path),
  };
  if (code < 500 && Array.isArray(detail)) {
    result.errors = detail.filter(item => typeof item === 'string').map(item => ({ message: item }));
  }
  if (body.canResendVerification === true && code === 403) result.canResendVerification = true;
  return result;
}

export function success<T>(data: T, code: number, message = 'Operación completada'): ApiResponse<T> {
  return { status: 'success', code, message, data: data ?? null };
}

// Resolver envelopes are only decoded at known boundaries, never for arbitrary lists.
export function resolverResult(value: unknown, req: Request): ApiResponse<unknown> {
  const item = fields(Array.isArray(value) ? value[0] : value);
  const path = req.path.replace(/\/$/, '');
  let code = Number(item.code);
  if (!Number.isInteger(code) || code < 200 || code > 599) return failure(500, null, path);
  if (item.status === 'error' || code >= 400) {
    if (code < 400) {
      if (path === '/api/users') code = 409;
      else if (path.startsWith('/api/pokemon/poke-user/')) code = 403;
      else if (path.startsWith('/api/teams/edit/')) code = 409;
      else code = 500;
    }
    return failure(code, item, path);
  }
  if (req.method === 'POST' && /^\/api\/(users|teams|pokemon|tournaments)$/.test(path)) code = 201;
  const data = item.data ?? item.datos ?? item.torneo ?? null;
  const result = success(data, code, typeof item.message === 'string' ? item.message : undefined);
  if (item.pagination) result.pagination = item.pagination as ApiResponse<unknown>['pagination'];
  if ('dataUser' in item) result.dataUser = item.dataUser;
  if (typeof item.teamJson === 'string') result.teamJson = item.teamJson;
  return result;
}

export function sendResolver(res: Response, value: unknown, legacy: 'wrapped' | 'item' | 'data') {
  if (wantsContract(res.req)) {
    const body = resolverResult(value, res.req);
    return res.status(body.code).json(body);
  }
  const [item] = value as Array<{ code: number; data?: unknown }>;
  return res.status(item.code).json(legacy === 'wrapped' ? { salida: value } : legacy === 'data' ? item.data : item);
}
