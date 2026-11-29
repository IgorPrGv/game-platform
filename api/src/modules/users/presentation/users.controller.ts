import { Body, Controller, Delete, Get, Param, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract, contractStub } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

const usernameParams = z.strictObject({ username: s.username });
const updateProfileBody = z.strictObject({
  displayName: z.string().min(1).max(40).optional(),
  bio: z.string().max(280).optional(),
  avatarMediaId: s.id.nullable().optional(),
});

@ApiTags('users')
@Controller()
export class UsersController {
  @Get('users/:username')
  @ApiContract({ access: 'public', response: s.publicProfile, errors: [400, 404] })
  getPublicProfile(@Param({ schema: usernameParams }) _param: z.infer<typeof usernameParams>) {
    return contractStub();
  }

  @Patch('me')
  @ApiContract({ access: 'session', response: s.sessionUser, errors: [400, 404, 409] })
  updateProfile(@Body({ schema: updateProfileBody }) _body: z.infer<typeof updateProfileBody>) {
    return contractStub();
  }

  @Delete('me')
  @ApiContract({ access: 'session', status: 204, cookie: 'clear' })
  deleteAccount() {
    return contractStub();
  }
}
