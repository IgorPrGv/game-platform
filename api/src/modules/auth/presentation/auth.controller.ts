import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract, contractStub } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

const registerBody = z.strictObject({
  username: z.string().regex(/^[a-zA-Z0-9_]{3,20}$/),
  email: z.email(),
  password: z.string().min(8).max(72),
  asDev: z.boolean().optional(),
});
const loginBody = z.strictObject({ login: z.string().min(1), password: z.string().min(1) });

@ApiTags('auth')
@Controller()
export class AuthController {
  @Post('auth/register')
  @ApiContract({
    access: 'public',
    status: 201,
    response: s.sessionUser,
    errors: {
      400: 'Dados inválidos (validation_failed).',
      409: 'Usuário ou e-mail em uso (username_taken, email_taken).',
    },
    cookie: 'set',
  })
  register(@Body({ schema: registerBody }) _body: z.infer<typeof registerBody>) {
    return contractStub();
  }

  @Post('auth/login')
  @ApiContract({
    access: 'public',
    response: s.sessionUser,
    errors: {
      400: 'Dados inválidos (validation_failed).',
      401: 'Credenciais inválidas (invalid_credentials).',
    },
    cookie: 'set',
  })
  login(@Body({ schema: loginBody }) _body: z.infer<typeof loginBody>) {
    return contractStub();
  }

  @Post('auth/logout')
  @ApiContract({ access: 'session', status: 204, cookie: 'clear' })
  logout() {
    return contractStub();
  }

  @Get('auth/me')
  @ApiContract({ access: 'session', response: s.sessionUser })
  getSession() {
    return contractStub();
  }

  @Post('auth/dev')
  @ApiContract({
    access: 'session',
    response: s.sessionUser.extend({
      roles: s.sessionUser.shape.roles.describe('Inclui o papel dev.'),
    }),
    cookie: 'set',
  })
  enableDeveloper() {
    return contractStub();
  }
}
