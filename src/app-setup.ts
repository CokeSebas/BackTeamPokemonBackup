import { INestApplication } from '@nestjs/common';
import rateLimit from 'express-rate-limit';

export function configureApp(app: INestApplication): void {
  app.enableCors({
    origin: ['http://localhost:3000', 'https://pokecircuit.com', 'http://127.0.0.1:3001'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'x-bulk-operation-token'],
  });
  app.setGlobalPrefix('api');
  app.use(rateLimit({ windowMs: 60 * 1000, max: 60 }));
}
