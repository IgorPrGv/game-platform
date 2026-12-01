import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract, contractStub } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

const gamesQuery = s.pagination.extend({ q: z.string().optional(), genre: s.genre.optional() });
const createGameBody = z.strictObject({
  title: z.string().min(3).max(80),
  description: z.string().max(2000),
  genre: s.genre,
});
const updateGameBody = createGameBody.partial();
const filename = z.string().regex(/^[^/:\\\x00-\x1f]+\.(?:[aA][pP][kK]|[zZ][iI][pP])$/);
const createVersionBody = z.strictObject({
  label: z.string().min(1).max(20),
  notes: z.string().max(1000).optional(),
  filename,
  sizeBytes: z.number().int().min(1).max(104_857_600),
});
const idParams = z.strictObject({ id: s.id });
const gameMediaParams = idParams.extend({ mediaId: s.id });
const gameVersionParams = idParams.extend({ versionId: s.id });
const downloadTicket = z.strictObject({
  url: z.httpUrl(),
  expiresAt: s.utcDate,
  filename,
  sizeBytes: z.number().int().positive(),
});

@ApiTags('games')
@Controller()
export class GamesController {
  @Get('games')
  @ApiContract({ access: 'public', response: s.page(s.gameCard), errors: [400] })
  listGames(@Query({ schema: gamesQuery }) _query: z.infer<typeof gamesQuery>) {
    return contractStub();
  }

  @Get('games/:id')
  @ApiContract({ access: 'public', response: s.game, errors: [404] })
  getGame(@Param({ schema: idParams }) _param: z.infer<typeof idParams>) {
    return contractStub();
  }

  @Post('games')
  @ApiContract({
    access: 'dev',
    status: 201,
    response: s.ownGame.extend({ status: z.literal('pending') }),
    errors: [400],
  })
  createGame(@Body({ schema: createGameBody }) _body: z.infer<typeof createGameBody>) {
    return contractStub();
  }

  @Patch('games/:id')
  @ApiContract({ access: 'owner', response: s.ownGame, errors: [400, 404] })
  updateGame(
    @Param({ schema: idParams }) _param: z.infer<typeof idParams>,
    @Body({ schema: updateGameBody }) _body: z.infer<typeof updateGameBody>,
  ) {
    return contractStub();
  }

  @Delete('games/:id/images/:mediaId')
  @ApiContract({ access: 'owner', status: 204, errors: [404] })
  deleteGameImage(@Param({ schema: gameMediaParams }) _param: z.infer<typeof gameMediaParams>) {
    return contractStub();
  }

  @Delete('games/:id')
  @ApiContract({ access: 'owner', status: 204, errors: [404] })
  deleteGame(@Param({ schema: idParams }) _param: z.infer<typeof idParams>) {
    return contractStub();
  }

  @Get('me/games')
  @ApiContract({ access: 'dev', response: s.page(s.ownGame), errors: [400] })
  listMyGames(@Query({ schema: s.pagination }) _query: z.infer<typeof s.pagination>) {
    return contractStub();
  }

  @Post('games/:id/versions')
  @ApiContract({
    access: 'owner',
    status: 201,
    response: s.versionUploadTicket,
    errors: [400, 404, 409],
  })
  createGameVersion(
    @Param({ schema: idParams }) _param: z.infer<typeof idParams>,
    @Body({ schema: createVersionBody }) _body: z.infer<typeof createVersionBody>,
  ) {
    return contractStub();
  }

  @Post('games/:id/versions/:versionId/complete')
  @ApiContract({
    access: 'owner',
    response: s.gameVersion.extend({ status: z.literal('ready'), sizeBytes: s.count }),
    errors: [404, 409],
  })
  completeGameVersion(
    @Param({ schema: gameVersionParams }) _param: z.infer<typeof gameVersionParams>,
  ) {
    return contractStub();
  }

  @Get('games/:id/versions')
  @ApiContract({ access: 'owner', response: z.array(s.gameVersion), errors: [404] })
  listGameVersions(@Param({ schema: idParams }) _param: z.infer<typeof idParams>) {
    return contractStub();
  }

  @Post('games/:id/download')
  @ApiContract({
    access: 'session',
    response: downloadTicket,
    errors: {
      403: 'Jogo fora da biblioteca (not_in_library) ou acesso negado (forbidden).',
      404: 'Jogo indisponível (game_not_available).',
    },
  })
  createGameDownload(@Param({ schema: idParams }) _param: z.infer<typeof idParams>) {
    return contractStub();
  }
}
