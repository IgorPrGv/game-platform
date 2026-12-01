import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { SessionRole } from './session-tokens.js';

export const Roles = Reflector.createDecorator<readonly SessionRole[]>();

export interface SessionRequest extends Request {
  user?: { id: string; roles: SessionRole[] };
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride(Roles, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles?.length) return true;

    const user = context.switchToHttp().getRequest<SessionRequest>().user;
    if (!user) throw new UnauthorizedException();
    if (!roles.some((role) => user.roles.includes(role))) throw new ForbiddenException();
    return true;
  }
}
