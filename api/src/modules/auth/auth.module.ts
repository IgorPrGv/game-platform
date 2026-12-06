import { isIP } from 'node:net';
import { Module } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { normalizeIp, ThrottlerModule } from '@nestjs/throttler';
import type { Request } from 'express';
import { SESSION_SECONDS, SessionTokens } from '../../shared/auth/session-tokens.js';
import { apiConfig } from '../../shared/config/environment.js';
import { MongoModule } from '../../shared/mongo/mongo.module.js';
import { MediaModule } from '../media/media.module.js';
import { AuthService } from './application/auth.service.js';
import { PasswordHasher, UserRepository } from './domain/user.js';
import { ArgonPasswordHasher } from './infrastructure/argon-password.hasher.js';
import { MongoUserRepository } from './infrastructure/mongo-user.repository.js';
import { AuthController } from './presentation/auth.controller.js';

function viewerIp(header: string | undefined) {
  if (!header) return undefined;
  const separator = header.lastIndexOf(':');
  if (separator < 1 || !/^\d+$/.test(header.slice(separator + 1))) return undefined;
  const address = header.slice(0, separator).replace(/^\[(.*)\]$/, '$1');
  return isIP(address) ? address : undefined;
}

@Module({
  imports: [
    MongoModule,
    MediaModule,
    JwtModule.registerAsync({
      inject: [apiConfig.KEY],
      useFactory: (config: ConfigType<typeof apiConfig>) => ({
        secret: config.jwtSecret,
        signOptions: { algorithm: 'HS256', expiresIn: SESSION_SECONDS },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    ThrottlerModule.forRootAsync({
      inject: [apiConfig.KEY],
      useFactory: (config: ConfigType<typeof apiConfig>) => ({
        throttlers: [{ limit: 10, ttl: 60_000 }],
        getTracker: (req) => {
          const request = req as Request;
          const viewer = config.originSecret
            ? viewerIp(request.get('CloudFront-Viewer-Address'))
            : undefined;
          return normalizeIp(viewer ?? request.ip ?? request.socket.remoteAddress ?? '');
        },
        generateKey: (_context, tracker) => `auth:${tracker}`,
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionTokens,
    { provide: UserRepository, useClass: MongoUserRepository },
    { provide: PasswordHasher, useClass: ArgonPasswordHasher },
  ],
  exports: [SessionTokens, AuthService, UserRepository],
})
export class AuthModule {}
