import { createHash, timingSafeEqual } from 'node:crypto';
import {
  ForbiddenException,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { Request } from 'express';
import { apiConfig } from '../config/environment.js';

export const ORIGIN_HEADER = 'x-origin-secret';

function digest(value: string) {
  return createHash('sha256').update(value).digest();
}

@Injectable()
export class OriginGuard implements CanActivate {
  private readonly secretDigest?: Buffer;

  constructor(@Inject(apiConfig.KEY) config: ConfigType<typeof apiConfig>) {
    if (config.originSecret) {
      this.secretDigest = digest(config.originSecret);
    }
  }

  canActivate(context: ExecutionContext): boolean {
    if (!this.secretDigest) return true;

    const header = context.switchToHttp().getRequest<Request>().get(ORIGIN_HEADER);
    if (!header || !timingSafeEqual(digest(header), this.secretDigest)) {
      throw new ForbiddenException();
    }
    return true;
  }
}
