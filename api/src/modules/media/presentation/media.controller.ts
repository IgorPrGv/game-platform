import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract, contractStub } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

const uploadFields = {
  contentType: z.enum(['image/jpeg', 'image/png']),
  sizeBytes: z.number().int().min(1).max(5_242_880),
};
const mediaUploadBody = z.discriminatedUnion('purpose', [
  z.strictObject({ ...uploadFields, purpose: z.enum(['avatar', 'comment-image']) }),
  z.strictObject({ ...uploadFields, purpose: z.enum(['game-cover', 'game-image']), gameId: s.id }),
]);
const idParams = z.strictObject({ id: s.id });

@ApiTags('media')
@Controller()
export class MediaController {
  @Post('media/uploads')
  @ApiContract({
    access: 'session',
    status: 201,
    response: s.mediaUploadTicket,
    errors: [400, 404, 409],
  })
  createMediaUpload(@Body({ schema: mediaUploadBody }) _body: z.infer<typeof mediaUploadBody>) {
    return contractStub();
  }

  @Get('media/:id')
  @ApiContract({ access: 'owner', response: s.media, errors: [404] })
  getMedia(@Param({ schema: idParams }) _param: z.infer<typeof idParams>) {
    return contractStub();
  }
}
