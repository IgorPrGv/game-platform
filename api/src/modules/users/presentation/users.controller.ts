import { Body, Controller, Delete, Get, Param, Patch, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract, contractStub } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

import { RequireSession } from '../../../shared/auth/session.guard.js';
import type { SessionRequest } from '../../../shared/auth/roles.guard.js';
import { AuthService } from '../../auth/application/auth.service.js';

import { UsersService } from '../application/users.service.js';

const usernameParams = z.strictObject({ username: s.username });
const updateProfileBody = z.strictObject({
  displayName: z.string().min(1).max(40).optional(),
  bio: z.string().max(280).optional(),
  avatarMediaId: s.id.nullable().optional(),
});

@ApiTags('users')
@Controller()
export class UsersController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  @Get('users/:username')
  @ApiContract({
    access: 'public',
    response: s.publicProfile,
    errors: [400, 404],
    implemented: true,
  })
  getPublicProfile(
    @Param({ schema: usernameParams }) { username }: z.infer<typeof usernameParams>,
  ) {
    return this.users.publicProfile(username);
  }

  @Patch('me')
  @RequireSession(true)
  @ApiContract({
    access: 'session',
    response: s.sessionUser,
    errors: [400, 404, 409],
    implemented: true,
  })
  updateProfile(
    @Body({ schema: updateProfileBody }) body: z.infer<typeof updateProfileBody>,
    @Req() request: SessionRequest,
  ) {
    return this.auth.updateProfile(request.user!.id, body);
  }

  @Delete('me')
  @ApiContract({ access: 'session', status: 204, cookie: 'clear' })
  deleteAccount() {
    return contractStub();
  }
}
