import { Injectable } from '@nestjs/common';
import { mongo } from 'mongoose';
import { MongoConnection } from '../../../shared/mongo/mongo.module.js';
import { UserRepository } from '../../auth/domain/user.js';
import { MongoCommentsRepository } from '../../comments/infrastructure/mongo-comments.repository.js';
import { GameFiles } from '../../games/infrastructure/game-files.js';
import { MongoGamesRepository } from '../../games/infrastructure/mongo-games.repository.js';
import type { Purpose } from '../../media/domain/media.js';

@Injectable()
export class AccountDeletionService {
  constructor(
    private readonly users: UserRepository,
    private readonly games: MongoGamesRepository,
    private readonly files: GameFiles,
    private readonly comments: MongoCommentsRepository,
    private readonly mongoConnection: MongoConnection,
  ) {}

  async erase(id: string) {
    if (!(await this.users.markDeleting(id))) return;
    const userId = new mongo.ObjectId(id);
    const db = (await this.mongoConnection.getConnection()).db!;
    const media = db.collection<{
      _id: mongo.ObjectId;
      ownerId: mongo.ObjectId;
      purpose: Purpose;
      key?: string;
      thumbKey?: string;
    }>('media');
    const owned = await media.find({ ownerId: userId }).toArray();
    const games = await this.games.ownedByDeveloper(id);

    // Keep storage keys in Mongo until S3 has acknowledged their removal.
    await this.files.purge([
      ...owned.flatMap(({ _id, purpose, key, thumbKey }) => [
        `quarantine/${purpose}/${_id}`,
        `quarantine/results/${purpose}/${_id}.json`,
        key ?? `media/${purpose}/${_id}.jpg`,
        key ?? `media/${purpose}/${_id}.png`,
        thumbKey ?? `media/${purpose}/${_id}_thumb.jpg`,
      ]),
      ...games.flatMap((game) => game.versions.map((version) => version.fileKey)),
    ]);
    for (const game of games) await this.games.remove(game, true);
    await this.comments.eraseAuthor(id);
    await Promise.all([
      media.deleteMany({ ownerId: userId }),
      db.collection('library').deleteMany({ userId }),
      db.collection('reactions').deleteMany({ userId }),
    ]);
    await this.users.deleteMarked(id);
  }
}
