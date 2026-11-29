import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract, contractStub } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

const itemParams = z.strictObject({ itemKey: s.itemKey });
const idParams = z.strictObject({ id: s.id });
const commentTextBody = z.strictObject({ text: z.string().min(1).max(1000) });
const createCommentBody = commentTextBody.extend({
  imageMediaIds: z.array(s.id).max(3).optional(),
});

@ApiTags('comments')
@Controller()
export class CommentsController {
  @Get('items/:itemKey/comments')
  @ApiContract({ access: 'public', response: s.page(s.comment), errors: [400, 404] })
  listComments(
    @Param({ schema: itemParams }) _param: z.infer<typeof itemParams>,
    @Query({ schema: s.pagination }) _query: z.infer<typeof s.pagination>,
  ) {
    return contractStub();
  }

  @Post('items/:itemKey/comments')
  @ApiContract({ access: 'session', status: 201, response: s.comment, errors: [400, 404] })
  createComment(
    @Param({ schema: itemParams }) _param: z.infer<typeof itemParams>,
    @Body({ schema: createCommentBody }) _body: z.infer<typeof createCommentBody>,
  ) {
    return contractStub();
  }

  @Get('comments/:id/replies')
  @ApiContract({ access: 'public', response: s.page(s.comment), errors: [400, 404] })
  listReplies(
    @Param({ schema: idParams }) _param: z.infer<typeof idParams>,
    @Query({ schema: s.pagination }) _query: z.infer<typeof s.pagination>,
  ) {
    return contractStub();
  }

  @Post('comments/:id/replies')
  @ApiContract({
    access: 'session',
    status: 201,
    response: s.comment,
    errors: {
      400: 'Dados inválidos (validation_failed).',
      404: 'Recurso não encontrado (not_found).',
      409: 'Limite de profundidade de respostas (reply_depth_exceeded).',
    },
  })
  createReply(
    @Param({ schema: idParams }) _param: z.infer<typeof idParams>,
    @Body({ schema: commentTextBody }) _body: z.infer<typeof commentTextBody>,
  ) {
    return contractStub();
  }

  @Patch('comments/:id')
  @ApiContract({ access: 'author', response: s.comment, errors: [400, 404] })
  updateComment(
    @Param({ schema: idParams }) _param: z.infer<typeof idParams>,
    @Body({ schema: commentTextBody }) _body: z.infer<typeof commentTextBody>,
  ) {
    return contractStub();
  }

  @Delete('comments/:id')
  @ApiContract({ access: 'author', status: 204, errors: [404] })
  deleteComment(@Param({ schema: idParams }) _param: z.infer<typeof idParams>) {
    return contractStub();
  }

  @Put('comments/:id/like')
  @ApiContract({ access: 'session', response: s.comment, errors: [404] })
  putCommentLike(@Param({ schema: idParams }) _param: z.infer<typeof idParams>) {
    return contractStub();
  }

  @Delete('comments/:id/like')
  @ApiContract({ access: 'session', response: s.comment, errors: [404] })
  deleteCommentLike(@Param({ schema: idParams }) _param: z.infer<typeof idParams>) {
    return contractStub();
  }
}
