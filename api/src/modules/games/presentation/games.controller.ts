import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

import type { SessionRequest } from '../../../shared/auth/roles.guard.js';
import { Roles } from '../../../shared/auth/roles.guard.js';
import { OptionalSession, RequireSession } from '../../../shared/auth/session.guard.js';
import { GamesService } from '../application/games.service.js';
import { MAX_BUILD_BYTES } from '../infrastructure/game-files.js';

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
  sizeBytes: z.number().int().min(1).max(MAX_BUILD_BYTES),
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
  constructor(private readonly games: GamesService) {}

  @Get('games')
  @ApiContract({ access: 'public', response: s.page(s.gameCard), errors: [400], implemented: true })
  listGames(@Query({ schema: gamesQuery }) query: z.infer<typeof gamesQuery>) {
    return this.games.list(query);
  }

  @Get('games/:id')
  @OptionalSession(true)
  @ApiContract({ access: 'public', response: s.game, errors: [404], implemented: true })
  getGame(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Req() request: SessionRequest,
  ) {
    return this.games.get(id, request.user?.id);
  }

  @Post('games')
  @Roles(['dev'])
  @ApiContract({
    access: 'dev',
    status: 201,
    implemented: true,
    response: s.ownGame.extend({ status: z.literal('pending') }),
    errors: [400],
  })
  createGame(
    @Body({ schema: createGameBody }) body: z.infer<typeof createGameBody>,
    @Req() request: SessionRequest,
  ) {
    return this.games.create(request.user!.id, body);
  }

  @Patch('games/:id')
  @Roles(['dev'])
  @ApiContract({ access: 'owner', response: s.ownGame, errors: [400, 404], implemented: true })
  updateGame(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Body({ schema: updateGameBody }) body: z.infer<typeof updateGameBody>,
    @Req() request: SessionRequest,
  ) {
    return this.games.update(id, request.user!.id, body);
  }

  @Delete('games/:id/images/:mediaId')
  @HttpCode(204)
  @Roles(['dev'])
  @ApiContract({ access: 'owner', status: 204, errors: [404], implemented: true })
  async deleteGameImage(
    @Param({ schema: gameMediaParams }) { id, mediaId }: z.infer<typeof gameMediaParams>,
    @Req() request: SessionRequest,
  ) {
    await this.games.removeImage(id, mediaId, request.user!.id);
  }

  @Delete('games/:id')
  @HttpCode(204)
  @Roles(['dev'])
  @ApiContract({ access: 'owner', status: 204, errors: [404], implemented: true })
  async deleteGame(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Req() request: SessionRequest,
  ) {
    await this.games.remove(id, request.user!.id);
  }

  @Get('me/games')
  @Roles(['dev'])
  @ApiContract({ access: 'dev', response: s.page(s.ownGame), errors: [400], implemented: true })
  listMyGames(
    @Query({ schema: s.pagination }) query: z.infer<typeof s.pagination>,
    @Req() request: SessionRequest,
  ) {
    return this.games.mine(request.user!.id, query);
  }

  @Post('games/:id/versions')
  @Roles(['dev'])
  @ApiContract({
    access: 'owner',
    status: 201,
    implemented: true,
    response: s.versionUploadTicket,
    errors: [400, 404, 409],
  })
  createGameVersion(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Body({ schema: createVersionBody }) body: z.infer<typeof createVersionBody>,
    @Req() request: SessionRequest,
  ) {
    return this.games.createVersion(id, request.user!.id, body);
  }

  @Post('games/:id/versions/:versionId/complete')
  @HttpCode(200)
  @Roles(['dev'])
  @ApiContract({
    access: 'owner',
    response: s.gameVersion.extend({ status: z.literal('ready'), sizeBytes: s.count }),
    errors: [404, 409],
    implemented: true,
  })
  completeGameVersion(
    @Param({ schema: gameVersionParams }) { id, versionId }: z.infer<typeof gameVersionParams>,
    @Req() request: SessionRequest,
  ) {
    return this.games.completeVersion(id, versionId, request.user!.id);
  }

  @Get('games/:id/versions')
  @Roles(['dev'])
  @ApiContract({
    access: 'owner',
    response: z.array(s.gameVersion),
    errors: [404],
    implemented: true,
  })
  listGameVersions(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Req() request: SessionRequest,
  ) {
    return this.games.versions(id, request.user!.id);
  }

  @Post('games/:id/download')
  @HttpCode(200)
  @RequireSession(true)
  @ApiContract({
    access: 'session',
    response: downloadTicket,
    implemented: true,
    errors: {
      403: 'Jogo fora da biblioteca (not_in_library) ou acesso negado (forbidden).',
      404: 'Jogo indisponível (game_not_available).',
    },
  })
  createGameDownload(
    @Param({ schema: idParams }) { id }: z.infer<typeof idParams>,
    @Req() request: SessionRequest,
  ) {
    return this.games.download(id, request.user!.id);
  }
}
