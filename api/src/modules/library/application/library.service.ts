import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/errors/domain-error.js';
import { MongoGamesRepository } from '../../games/infrastructure/mongo-games.repository.js';
import { GameFiles } from '../../games/infrastructure/game-files.js';
import { OffersService } from '../../offers/application/offers.service.js';
import {
  MongoLibraryRepository,
  type LibrarySnapshot,
  type LibraryStatus,
} from '../infrastructure/mongo-library.repository.js';

@Injectable()
export class LibraryService {
  constructor(
    private readonly library: MongoLibraryRepository,
    private readonly games: MongoGamesRepository,
    private readonly offers: OffersService,
    private readonly files: GameFiles,
  ) {}

  async list(userId: string, query: Parameters<MongoLibraryRepository['list']>[1]) {
    const { entries, ...page } = await this.library.list(userId, query);
    const existing = await this.library.existingGames(
      entries.flatMap((item) => (item.kind === 'game' ? [item.refId] : [])),
    );
    return { ...page, items: await Promise.all(entries.map((item) => this.view(item, existing))) };
  }

  async put(userId: string, itemKey: string, status: LibraryStatus) {
    const key = this.canonicalKey(itemKey);
    let entry = await this.library.update(userId, key, status);
    if (!entry) {
      const separator = key.indexOf(':');
      const kind = key.slice(0, separator);
      const refId = key.slice(separator + 1);
      let snapshot: LibrarySnapshot;
      if (kind === 'offer') {
        const offer = await this.offers.get(refId);
        snapshot = { kind: 'offer', refId, title: offer.title, thumbUrl: offer.thumbUrl };
      } else {
        const game = await this.games.find(refId);
        if (game?.status !== 'published') throw new DomainError('NotFound');
        const [cover] = await this.games.gameMedia(game);
        snapshot = {
          kind: 'game',
          refId,
          title: game.title,
          thumbKey: cover?.thumbKey ?? cover?.key,
        };
      }
      entry = await this.library.update(userId, key, status, snapshot);
    }
    if (!entry) throw new DomainError('Conflict');
    const existing =
      entry.kind === 'game' ? await this.library.existingGames([entry.refId]) : new Set<string>();
    return this.view(entry, existing);
  }

  remove(userId: string, itemKey: string) {
    return this.library.remove(userId, this.canonicalKey(itemKey));
  }

  private canonicalKey(itemKey: string) {
    return itemKey.startsWith('game:') ? itemKey.toLowerCase() : itemKey;
  }

  private async view(
    item: NonNullable<Awaited<ReturnType<MongoLibraryRepository['update']>>>,
    existing: Set<string>,
  ) {
    const unavailable = item.unavailable || (item.kind === 'game' && !existing.has(item.refId));
    const thumbUrl = item.thumbUrl ?? (await this.files.imageUrl(item.thumbKey));
    return {
      itemKey: item.itemKey,
      kind: item.kind,
      refId: item.refId,
      title: item.title,
      thumbUrl,
      status: item.status,
      unavailable,
      addedAt: item.createdAt.toISOString(),
    };
  }
}
