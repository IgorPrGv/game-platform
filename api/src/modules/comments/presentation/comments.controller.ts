import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

import type { SessionRequest } from '../../../shared/auth/roles.guard.js';
import { OptionalSession, RequireSession } from '../../../shared/auth/session.guard.js';
import { CommentsService } from '../application/comments.service.js';

const itemParams = z.strictObject({ itemKey: s.itemKey });
const idParams = z.strictObject({ id: s.id });
const commentTextBody = z.strictObject({ text: z.string().max(1000).trim().min(1) });
const createCommentBody = commentTextBody.extend({
  imageMediaIds: z.array(s.id).max(3).optional(),
});

@ApiTags('comments')
@Controller()
export class CommentsController {
  constructor(private readonly comments: CommentsService) {}

  @Get('items/:itemKey/comments')
  @OptionalSession(true)
  @ApiContract({
    access: 'public',
    response: s.page(s.comment),
    errors: [400, 404],
    implemented: true,
  })
  listComments(
    @Param({ schema: itemParams }) { itemKey }: z.infer<typeof itemParams>,
    @Query({ schema: s.pagination }) query: z.infer<typeof s.pagination>,
    @Req() request: SessionRequest,
  ) {
    return this.comments.list(itemKey, query, request.user?.id);
  }

  @Post('items/:itemKey/comments')
  @RequireSession(true)
  @ApiContract({
    access: 'session',
    status: 201,
    response: s.comment,
    errors: [400, 404],
    implemented: true,
  })
  createComment(
    @Param({ schema: itemParams }) { itemKey }: z.infer<typeof itemParams>,
    @Body({ schema: createCommentBody }) { text, imageMediaIds }: z.infer<typeof createCommentBody>,
    @Req() request: SessionRequest,
  ) {
    return this.comments.create(itemKey, request.user!.id, text, imageMediaIds);
  }

  @Get('comments/:id/replies')
  @OptionalSession(true)
  @ApiContract({
    access: 'public',
    response: s.page(s.comment),
    errors: [400, 404],
    implemented: true,
  })
  listReplies(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Query({ schema: s.pagination }) query: z.infer<typeof s.pagination>,
    @Req() request: SessionRequest,
  ) {
    return this.comments.replies(id, query, request.user?.id);
  }

  @Post('comments/:id/replies')
  @RequireSession(true)
  @ApiContract({
    access: 'session',
    status: 201,
    response: s.comment,
    implemented: true,
    errors: {
      400: 'Dados inválidos (validation_failed).',
      404: 'Recurso não encontrado (not_found).',
      409: 'Limite de profundidade de respostas (reply_depth_exceeded).',
    },
  })
  createReply(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Body({ schema: commentTextBody }) { text }: z.infer<typeof commentTextBody>,
    @Req() request: SessionRequest,
  ) {
    return this.comments.reply(id, request.user!.id, text);
  }

  @Patch('comments/:id')
  @RequireSession(true)
  @ApiContract({ access: 'author', response: s.comment, errors: [400, 404], implemented: true })
  updateComment(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Body({ schema: commentTextBody }) { text }: z.infer<typeof commentTextBody>,
    @Req() request: SessionRequest,
  ) {
    return this.comments.update(id, request.user!.id, text);
  }

  @Delete('comments/:id')
  @RequireSession(true)
  @HttpCode(204)
  @ApiContract({ access: 'author', status: 204, errors: [404], implemented: true })
  deleteComment(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Req() request: SessionRequest,
  ) {
    return this.comments.remove(id, request.user!.id);
  }

  @Put('comments/:id/like')
  @RequireSession(true)
  @ApiContract({ access: 'session', response: s.comment, errors: [404], implemented: true })
  putCommentLike(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Req() request: SessionRequest,
  ) {
    return this.comments.like(id, request.user!.id, true);
  }

  @Delete('comments/:id/like')
  @RequireSession(true)
  @ApiContract({ access: 'session', response: s.comment, errors: [404], implemented: true })
  deleteCommentLike(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Req() request: SessionRequest,
  ) {
    return this.comments.like(id, request.user!.id, false);
  }
}
