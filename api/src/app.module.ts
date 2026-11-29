import { fileURLToPath } from 'node:url';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { HealthModule } from './modules/health/health.module.js';
import { OriginGuard } from './shared/auth/origin.guard.js';
import { RolesGuard } from './shared/auth/roles.guard.js';
import { apiConfig, validateEnvironment } from './shared/config/environment.js';
import { ProblemFilter } from './shared/errors/problem.filter.js';
import { httpLogger } from './shared/logging/http-logger.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: fileURLToPath(new URL('../../.env', import.meta.url)),
      validate: validateEnvironment,
      load: [apiConfig],
    }),
    LoggerModule.forRoot(httpLogger),
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: ProblemFilter },
  ],
})
export class AppModule {}
