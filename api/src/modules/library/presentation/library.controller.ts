import { Body, Controller, Delete, Get, HttpCode, Param, Put, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

import type { SessionRequest } from '../../../shared/auth/roles.guard.js';
import { RequireSession } from '../../../shared/auth/session.guard.js';
import { LibraryService } from '../application/library.service.js';

const libraryQuery = s.pagination.extend({
  status: s.libraryStatus.optional(),
  kind: s.kind.optional(),
});
const libraryItemBody = z.strictObject({ status: s.libraryStatus });
const itemParams = z.strictObject({ itemKey: s.itemKey });

@ApiTags('library')
@Controller()
@RequireSession(true)
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get('library')
  @ApiContract({
    access: 'session',
    response: s.page(s.libraryItem),
    errors: [400],
    implemented: true,
  })
  listLibrary(
    @Query({ schema: libraryQuery }) query: z.infer<typeof libraryQuery>,
    @Req() request: SessionRequest,
  ) {
    return this.library.list(request.user!.id, query);
  }

  @Put('library/items/:itemKey')
  @ApiContract({
    access: 'session',
    response: s.libraryItem,
    errors: [400, 404],
    implemented: true,
  })
  putLibraryItem(
    @Param({ schema: itemParams }) { itemKey }: z.infer<typeof itemParams>,
    @Body({ schema: libraryItemBody }) { status }: z.infer<typeof libraryItemBody>,
    @Req() request: SessionRequest,
  ) {
    return this.library.put(request.user!.id, itemKey, status);
  }

  @Delete('library/items/:itemKey')
  @HttpCode(204)
  @ApiContract({ access: 'session', status: 204, errors: [400], implemented: true })
  deleteLibraryItem(
    @Param({ schema: itemParams }) { itemKey }: z.infer<typeof itemParams>,
    @Req() request: SessionRequest,
  ) {
    return this.library.remove(request.user!.id, itemKey);
  }
}
