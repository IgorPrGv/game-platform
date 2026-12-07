import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRepository } from '../../modules/auth/domain/user.js';
import { Roles, type SessionRequest } from './roles.guard.js';
import { SESSION_COOKIE, SessionTokens } from './session-tokens.js';

export const OptionalSession = Reflector.createDecorator<boolean>();
export const AllowDeletionRetry = Reflector.createDecorator<boolean>();
export const RequireSession = Reflector.createDecorator<boolean>();

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: SessionTokens,
    private readonly users: UserRepository,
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
    const claims = typeof cookie === 'string' ? await this.tokens.verify(cookie) : undefined;
    const deletion = this.reflector.getAllAndOverride(AllowDeletionRetry, targets);
    const user =
      claims && (deletion || (await this.users.findById(claims.id))) ? claims : undefined;
    if (!user && required) throw new UnauthorizedException();

    request.user = user;
    return true;
  }
}
