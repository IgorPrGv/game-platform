import { fileURLToPath } from 'node:url';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { MediaModule } from './modules/media/media.module.js';
import { OffersModule } from './modules/offers/offers.module.js';
import { GamesModule } from './modules/games/games.module.js';
import { LibraryModule } from './modules/library/library.module.js';
import { ReactionsModule } from './modules/reactions/reactions.module.js';
import { CommentsModule } from './modules/comments/comments.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { OriginGuard } from './shared/auth/origin.guard.js';
import { SessionGuard } from './shared/auth/session.guard.js';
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
    AuthModule,
    UsersModule,
    MediaModule,
    OffersModule,
    GamesModule,
    LibraryModule,
    ReactionsModule,
    CommentsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: ProblemFilter },
  ],
})
export class AppModule {}
