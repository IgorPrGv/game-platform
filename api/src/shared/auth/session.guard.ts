import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Roles, type SessionRequest } from './roles.guard.js';
import { SESSION_COOKIE, SessionTokens } from './session-tokens.js';

export const OptionalSession = Reflector.createDecorator<boolean>();
export const RequireSession = Reflector.createDecorator<boolean>();

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: SessionTokens,
  ) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()];
    const requiresSession = this.reflector.getAllAndOverride(RequireSession, targets);
    const roles = this.reflector.getAllAndOverride(Roles, targets);
    const required = !!requiresSession || !!roles?.length;
    const optional = this.reflector.getAllAndOverride(OptionalSession, targets);
    if (!required && !optional) return true;

    const request = context.switchToHttp().getRequest<SessionRequest>();
    const cookie: unknown = request.cookies?.[SESSION_COOKIE];
    const user = typeof cookie === 'string' ? await this.tokens.verify(cookie) : undefined;
    if (!user && required) throw new UnauthorizedException();

    request.user = user;
    return true;
  }
}
