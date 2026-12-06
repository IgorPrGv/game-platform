import { Body, Controller, Get, Header, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { CookieOptions, Response } from 'express';
import { z } from 'zod';
import type { SessionRequest } from '../../../shared/auth/roles.guard.js';
import { RequireSession } from '../../../shared/auth/session.guard.js';
import {
  SESSION_COOKIE,
  SESSION_SECONDS,
  SessionTokens,
} from '../../../shared/auth/session-tokens.js';
import { ApiContract } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';
import { AuthService } from '../application/auth.service.js';

const registerBody = z.strictObject({
  username: z.string().regex(/^[a-zA-Z0-9_]{3,20}$/),
  email: z.email().max(254),
  password: z.string().min(8).max(72),
  asDev: z.boolean().optional(),
});
const loginBody = z.strictObject({
  login: z.string().min(1).max(254),
  password: z.string().min(1).max(72),
});
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  path: '/api',
};

@ApiTags('auth')
@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: SessionTokens,
  ) {}

  @Post('auth/register')
  @UseGuards(ThrottlerGuard)
  @Header('Cache-Control', 'no-store')
  @ApiContract({
    access: 'public',
    status: 201,
    response: s.sessionUser,
    errors: {
      400: 'Dados inválidos (validation_failed).',
      409: 'Usuário ou e-mail em uso (username_taken, email_taken).',
    },
    cookie: 'set',
    implemented: true,
  })
  async register(
    @Body({ schema: registerBody }) body: z.infer<typeof registerBody>,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.auth.register(body);
    await this.setSessionCookie(response, user);
    return user;
  }

  @Post('auth/login')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Header('Cache-Control', 'no-store')
  @ApiContract({
    access: 'public',
    response: s.sessionUser,
    errors: {
      400: 'Dados inválidos (validation_failed).',
      401: 'Credenciais inválidas (invalid_credentials).',
    },
    cookie: 'set',
    implemented: true,
  })
  async login(
    @Body({ schema: loginBody }) { login, password }: z.infer<typeof loginBody>,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.auth.login(login, password);
    await this.setSessionCookie(response, user);
    return user;
  }

  @Post('auth/logout')
  @HttpCode(204)
  @RequireSession(true)
  @Header('Cache-Control', 'no-store')
  @ApiContract({ access: 'session', status: 204, cookie: 'clear', implemented: true })
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(SESSION_COOKIE, cookieOptions);
  }

  @Get('auth/me')
  @RequireSession(true)
  @Header('Cache-Control', 'no-store')
  @ApiContract({ access: 'session', response: s.sessionUser, implemented: true })
  getSession(@Req() request: SessionRequest) {
    return this.auth.getSession(request.user!.id);
  }

  @Post('auth/dev')
  @HttpCode(200)
  @RequireSession(true)
  @Header('Cache-Control', 'no-store')
  @ApiContract({
    access: 'session',
    response: s.sessionUser.extend({
      roles: s.sessionUser.shape.roles.describe('Inclui o papel dev.'),
    }),
    cookie: 'set',
    implemented: true,
  })
  async enableDeveloper(
    @Req() request: SessionRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.auth.enableDeveloper(request.user!.id);
    await this.setSessionCookie(response, user);
    return user;
  }

  private async setSessionCookie(
    response: Response,
    user: Awaited<ReturnType<AuthService['login']>>,
  ) {
    const token = await this.tokens.issue(user.id, user.roles);
    response.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_SECONDS * 1000 });
  }
}
