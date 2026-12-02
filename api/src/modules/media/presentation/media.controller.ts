import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

import type { SessionRequest } from '../../../shared/auth/roles.guard.js';
import { RequireSession } from '../../../shared/auth/session.guard.js';
import { MediaService } from '../application/media.service.js';
import { MAX_IMAGE_BYTES } from '../domain/media.js';

const uploadFields = {
  contentType: z.enum(['image/jpeg', 'image/png']),
  sizeBytes: z.number().int().min(1).max(MAX_IMAGE_BYTES),
};
const mediaUploadBody = z.discriminatedUnion('purpose', [
  z.strictObject({ ...uploadFields, purpose: z.enum(['avatar', 'comment-image']) }),
  z.strictObject({ ...uploadFields, purpose: z.enum(['game-cover', 'game-image']), gameId: s.id }),
]);
const idParams = z.strictObject({ id: s.id });

@ApiTags('media')
@Controller()
@RequireSession(true)
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post('media/uploads')
  @ApiContract({
    access: 'session',
    status: 201,
    implemented: true,
    response: s.mediaUploadTicket,
    errors: [400, 404, 409],
  })
  createMediaUpload(
    @Body({ schema: mediaUploadBody }) body: z.infer<typeof mediaUploadBody>,
    @Req() request: SessionRequest,
  ) {
    return this.media.createUpload(request.user!, body);
  }

  @Get('media/:id')
  @ApiContract({ access: 'owner', response: s.media, errors: [404], implemented: true })
  getMedia(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Req() request: SessionRequest,
  ) {
    return this.media.getOwned(request.user!.id, id);
  }
}
