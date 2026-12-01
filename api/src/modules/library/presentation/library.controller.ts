import { Body, Controller, Delete, Get, Param, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract, contractStub } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

const libraryQuery = s.pagination.extend({
  status: s.libraryStatus.optional(),
  kind: s.kind.optional(),
});
const libraryItemBody = z.strictObject({ status: s.libraryStatus });
const itemParams = z.strictObject({ itemKey: s.itemKey });

@ApiTags('library')
@Controller()
export class LibraryController {
  @Get('library')
  @ApiContract({ access: 'session', response: s.page(s.libraryItem), errors: [400] })
  listLibrary(@Query({ schema: libraryQuery }) _query: z.infer<typeof libraryQuery>) {
    return contractStub();
  }

  @Put('library/items/:itemKey')
  @ApiContract({ access: 'session', response: s.libraryItem, errors: [400, 404] })
  putLibraryItem(
    @Param({ schema: itemParams }) _param: z.infer<typeof itemParams>,
    @Body({ schema: libraryItemBody }) _body: z.infer<typeof libraryItemBody>,
  ) {
    return contractStub();
  }

  @Delete('library/items/:itemKey')
  @ApiContract({ access: 'session', status: 204, errors: [400] })
  deleteLibraryItem(@Param({ schema: itemParams }) _param: z.infer<typeof itemParams>) {
    return contractStub();
  }
}
