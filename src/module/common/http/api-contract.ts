import { ArgumentsHost, CallHandler, Catch, ExecutionContext, HttpException, NestInterceptor, StreamableFile } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Request, Response } from 'express';
import { map } from 'rxjs';
import { ApiUnauthorizedException, failure, resolverResult, success, wantsContract } from './api-response';

export class ApiContractInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    if (!wantsContract(req)) return next.handle();
    return next.handle().pipe(map(value => {
      if (res.headersSent || res.statusCode === 204 || value instanceof StreamableFile ||
          (res.statusCode >= 300 && res.statusCode < 400)) return value;
      if (req.method === 'GET' && req.route?.path === '/api/users/:id') {
        const body = resolverResult(value, req);
        res.status(body.code);
        return body;
      }
      if (value?.status === 'error') {
        const code = typeof value.code === 'number' && value.code >= 400 && value.code <= 599 ? value.code : 400;
        res.status(code);
        return failure(code, value, req.path);
      }
      return success(value, res.statusCode, typeof value?.message === 'string' ? value.message : undefined);
    }));
  }
}

@Catch()
export class ApiExceptionFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    if (!wantsContract(req) || res.headersSent) return super.catch(exception, host);
    const known = exception instanceof HttpException;
    const code = known ? exception.getStatus() : 500;
    const body = failure(code, known ? exception.getResponse() : null, req.path);
    if (exception instanceof ApiUnauthorizedException) body.errorCode = exception.errorCode;
    res.status(code).json(body);
  }
}
