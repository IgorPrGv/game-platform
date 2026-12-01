import { Body, Controller, Delete, Get, Param, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract, contractStub } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

const itemParams = z.strictObject({ itemKey: s.itemKey });
const reactionBody = z.strictObject({ value: s.reaction });

@ApiTags('reactions')
@Controller()
export class ReactionsController {
  @Get('items/:itemKey/summary')
  @ApiContract({ access: 'public', response: s.itemSummary, errors: [400, 404] })
  getItemSummary(@Param({ schema: itemParams }) _param: z.infer<typeof itemParams>) {
    return contractStub();
  }

  @Put('items/:itemKey/reaction')
  @ApiContract({ access: 'session', response: s.itemSummary, errors: [400, 404] })
  putReaction(
    @Param({ schema: itemParams }) _param: z.infer<typeof itemParams>,
    @Body({ schema: reactionBody }) _body: z.infer<typeof reactionBody>,
  ) {
    return contractStub();
  }

  @Delete('items/:itemKey/reaction')
  @ApiContract({ access: 'session', response: s.itemSummary, errors: [400, 404] })
  deleteReaction(@Param({ schema: itemParams }) _param: z.infer<typeof itemParams>) {
    return contractStub();
  }
}
