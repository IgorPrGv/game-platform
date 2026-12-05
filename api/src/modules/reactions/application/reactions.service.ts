import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/errors/domain-error.js';
import { MongoGamesRepository } from '../../games/infrastructure/mongo-games.repository.js';
import { OffersService } from '../../offers/application/offers.service.js';
import {
  MongoReactionsRepository,
  type Reaction,
} from '../infrastructure/mongo-reactions.repository.js';

@Injectable()
export class ReactionsService {
  constructor(
    private readonly reactions: MongoReactionsRepository,
    private readonly games: MongoGamesRepository,
    private readonly offers: OffersService,
  ) {}

  async get(itemKey: string, userId?: string) {
    const key = await this.requireVisible(itemKey, userId);
    return this.reactions.summary(key, userId);
  }

  async put(itemKey: string, userId: string, value: Reaction) {
    const key = await this.requireVisible(itemKey, userId);
    await this.reactions.put(userId, key, value);
    return this.reactions.summary(key, userId);
  }

  async remove(itemKey: string, userId: string) {
    const key = await this.requireVisible(itemKey, userId);
    await this.reactions.remove(userId, key);
    return this.reactions.summary(key, userId);
  }

  private async requireVisible(itemKey: string, userId?: string) {
    if (itemKey.startsWith('game:')) {
      const id = itemKey.slice('game:'.length).toLowerCase();
      const game = await this.games.find(id);
      if (game?.status !== 'published') throw new DomainError('NotFound');
      return `game:${id}`;
    }

    try {
      await this.offers.get(itemKey.slice('offer:'.length));
    } catch (error) {
      if (
        !(error instanceof DomainError && error.kind === 'NotFound') ||
        !userId ||
        !(await this.reactions.inLibrary(userId, itemKey))
      ) {
        throw error;
      }
    }
    return itemKey;
  }
}
