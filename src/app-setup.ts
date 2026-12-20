import { ApiContractInterceptor, ApiExceptionFilter } from './module/common/http/api-contract';
import { failure, wantsContract } from './module/common/http/api-response';
import { INestApplication } from '@nestjs/common';
import rateLimit from 'express-rate-limit';
import type { NextFunction, Request, Response } from 'express';
import { API_PREFIX, frontendOrigins, readAuthCookie } from './auth/browser-session';

export function configureApp(app: INestApplication): void {
  const trustedOrigins = frontendOrigins();
  app.enableCors((request: Request, callback) => {
    const origin = request.headers.origin;
    const trusted = trustedOrigins.includes(origin);
    callback(null, {
      origin: trusted || origin === 'http://127.0.0.1:3001' ? origin : false,
      credentials: trusted,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'x-bulk-operation-token'],
    });
  });
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.vary('Origin');
    response.vary('Accept');
    next();
  });
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalInterceptors(new ApiContractInterceptor());
  app.useGlobalFilters(new ApiExceptionFilter(app.getHttpAdapter()));
  app.use(rateLimit({
    windowMs: 60 * 1000, max: 60,
    handler: (req, res, _next, options) => {
      res.status(429).send(wantsContract(req) ? failure(429, options.message, req.path) : options.message);
    },
  }));
  app.use((request: Request, _response: Response, next: NextFunction) => {
    // Only trusted browser origins may use ambient credentials on existing routes.
    // Explicit Bearer tokens and the API-key guard retain their existing behavior.
    if (!request.headers.authorization && trustedOrigins.includes(request.headers.origin)) {
      const token = readAuthCookie(request, 'session');
      if (token) request.headers.authorization = `Bearer ${token}`;
    }
    next();
  });
}
