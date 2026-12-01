import 'reflect-metadata';
import { StandardSchemaValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { RequestValidationException } from './shared/errors/request-validation.exception.js';

export async function createApp({ logging = true } = {}) {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: logging,
    logger: logging ? undefined : false,
  });

  if (logging) app.useLogger(app.get(Logger));
  app.use(helmet());
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      exceptionFactory: (issues) =>
        new RequestValidationException(
          issues.slice(0, 20).map((issue) => ({
            path: (issue.path ?? [])
              .map((segment) => String(typeof segment === 'object' ? segment.key : segment))
              .join('.'),
            message: 'Valor inválido.',
          })),
        ),
    }),
  );

  return app;
}
