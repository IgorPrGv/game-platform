import { Body, Controller, Delete, Get, Param, Put, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { SessionRequest } from '../../../shared/auth/roles.guard.js';
import { OptionalSession, RequireSession } from '../../../shared/auth/session.guard.js';
import { ApiContract } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';
import { ReactionsService } from '../application/reactions.service.js';

const itemParams = z.strictObject({ itemKey: s.itemKey });
const reactionBody = z.strictObject({ value: s.reaction });

@ApiTags('reactions')
@Controller()
export class ReactionsController {
  constructor(private readonly reactions: ReactionsService) {}

  @Get('items/:itemKey/summary')
  @OptionalSession(true)
  @ApiContract({ access: 'public', response: s.itemSummary, errors: [400, 404], implemented: true })
  getItemSummary(
    @Param({ schema: itemParams }) { itemKey }: z.infer<typeof itemParams>,
    @Req() request: SessionRequest,
  ) {
    return this.reactions.get(itemKey, request.user?.id);
  }

  @Put('items/:itemKey/reaction')
  @RequireSession(true)
  @ApiContract({
    access: 'session',
    response: s.itemSummary,
    errors: [400, 404],
    implemented: true,
  })
  putReaction(
    @Param({ schema: itemParams }) { itemKey }: z.infer<typeof itemParams>,
    @Body({ schema: reactionBody }) { value }: z.infer<typeof reactionBody>,
    @Req() request: SessionRequest,
  ) {
    return this.reactions.put(itemKey, request.user!.id, value);
  }

  @Delete('items/:itemKey/reaction')
  @RequireSession(true)
  @ApiContract({
    access: 'session',
    response: s.itemSummary,
    errors: [400, 404],
    implemented: true,
  })
  deleteReaction(
    @Param({ schema: itemParams }) { itemKey }: z.infer<typeof itemParams>,
    @Req() request: SessionRequest,
  ) {
    return this.reactions.remove(itemKey, request.user!.id);
  }
}
