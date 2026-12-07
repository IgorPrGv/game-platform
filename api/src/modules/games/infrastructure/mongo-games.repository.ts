import { Injectable } from '@nestjs/common';
import { mongo } from 'mongoose';
import type { z } from 'zod';
import { DomainError } from '../../../shared/errors/domain-error.js';
import type { genre, reason } from '../../../shared/http/contract-schemas.js';
import { MongoConnection } from '../../../shared/mongo/mongo.module.js';

export function gameObjectId(value: string) {
  return /^[a-f0-9]{24}$/i.test(value) ? new mongo.ObjectId(value) : undefined;
}

export interface Version {
  versionId: mongo.ObjectId;
  label: string;
  notes: string;
  filename: string;
  declaredSize: number;
  fileKey: string;
  status: 'pending' | 'ready';
  sizeBytes?: number;
  objectVersionId?: string;
  createdAt: Date;
}

export interface GameInput {
  title: string;
  description: string;
  genre: z.infer<typeof genre>;
}

export interface Game extends GameInput {
  _id: mongo.ObjectId;
  devId: mongo.ObjectId;
  titleLower: string;
  coverMediaId?: mongo.ObjectId;
  imageMediaIds: mongo.ObjectId[];
  status: 'pending' | 'published' | 'rejected';
  rejectReason?: z.infer<typeof reason>;
  versions: Version[];
  currentVersionId?: mongo.ObjectId;
  downloadCount: number;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
  publishedAt?: Date;
}

export type MediaInfo = {
  _id: mongo.ObjectId;
  key?: string;
  thumbKey?: string;
  status: 'pending' | 'ready' | 'rejected';
  reason?: Game['rejectReason'];
};

const mediaKeys = (media: MediaInfo[]) =>
  media.flatMap(({ key, thumbKey }) => [key, thumbKey]).filter((key): key is string => !!key);

@Injectable()
export class MongoGamesRepository {
  private indexes?: Promise<unknown>;

  constructor(private readonly mongo: MongoConnection) {}

  private async db() {
    return (await this.mongo.getConnection()).db!;
  }

  private async collection() {
    const collection = (await this.db()).collection<Game>('games');
    this.indexes ??= collection
      .createIndexes([
        { key: { status: 1, publishedAt: -1 } },
        { key: { devId: 1, createdAt: -1 } },
        { key: { status: 1, genre: 1, publishedAt: -1 } },
        { key: { titleLower: 1 } },
      ])
      .catch((error: unknown) => {
        this.indexes = undefined;
        throw error;
      });
    await this.indexes;
    return collection;
  }

  async create(ownerId: string, input: GameInput) {
    const now = new Date();
    const game: Game = {
      ...input,
      _id: new mongo.ObjectId(),
      devId: new mongo.ObjectId(ownerId),
      titleLower: input.title.toLowerCase(),
      imageMediaIds: [],
      status: 'pending',
      versions: [],
      downloadCount: 0,
      revision: 0,
      createdAt: now,
      updatedAt: now,
    };
    await (await this.collection()).insertOne(game);
    return game;
  }

  async find(id: string) {
    const _id = gameObjectId(id);
    return _id ? (await this.collection()).findOne({ _id }) : null;
  }

  async ownedByDeveloper(ownerId: string) {
    return (await this.collection()).find({ devId: new mongo.ObjectId(ownerId) }).toArray();
  }

  async publishedByDeveloper(ownerId: string) {
    return (await this.collection())
      .find({ devId: new mongo.ObjectId(ownerId), status: 'published' })
      .sort({ publishedAt: -1, _id: -1 })
      .toArray();
  }

  async list(filters: mongo.Filter<Game>, page: number, pageSize: number, order: mongo.Sort) {
    const collection = await this.collection();
    const offset = (page - 1) * pageSize;
    const total = await collection.countDocuments(filters);
    const games =
      offset < total
        ? await collection.find(filters).sort(order).skip(offset).limit(pageSize).toArray()
        : [];
    return { games, total, page, pageSize };
  }

  async update(game: Game, input: Partial<GameInput>) {
    const updated = await (
      await this.collection()
    ).findOneAndUpdate(
      { _id: game._id, devId: game.devId },
      {
        $set: {
          ...input,
          ...(input.title !== undefined && { titleLower: input.title.toLowerCase() }),
          updatedAt: new Date(),
        },
        $inc: { revision: 1 },
      },
      { returnDocument: 'after' },
    );
    if (!updated) throw new DomainError('NotFound');
    return updated;
  }

  /** Tira a imagem do jogo e apaga o registro da mídia; devolve as chaves para apagar no S3. */
  async detachImage(game: Game, mediaId: mongo.ObjectId) {
    const result = await (
      await this.collection()
    ).updateOne(
      { _id: game._id, devId: game.devId, imageMediaIds: mediaId },
      {
        $pull: { imageMediaIds: mediaId },
        $set: { updatedAt: new Date() },
        $inc: { revision: 1 },
      },
    );
    if (!result.modifiedCount) throw new DomainError('NotFound');
    const media = await (
      await this.db()
    )
      .collection<MediaInfo>('media')
      .findOneAndDelete({ _id: mediaId });
    await this.refreshPublication(game._id);
    return mediaKeys(media ? [media] : []);
  }

  /**
   * Apaga o jogo e as mídias dele e marca o item como indisponível nas bibliotecas (a cópia do
   * título fica). Devolve as chaves para apagar no S3.
   */
  async remove(game: Game, retainMedia = false) {
    const db = await this.db();
    const collection = await this.collection();
    if (!retainMedia) {
      const deleted = await collection.deleteOne({ _id: game._id, devId: game.devId });
      if (!deleted.deletedCount) throw new DomainError('NotFound');
    }
    const mediaCollection = db.collection<MediaInfo & { refId?: mongo.ObjectId }>('media');
    const ids = [...(game.coverMediaId ? [game.coverMediaId] : []), ...game.imageMediaIds];
    const filter = { $or: [{ refId: game._id }, { _id: { $in: ids } }] };
    const media = await mediaCollection.find(filter).toArray();
    if (!retainMedia) await mediaCollection.deleteMany(filter);
    await db
      .collection('library')
      .updateMany({ itemKey: `game:${game._id.toHexString()}` }, { $set: { unavailable: true } });
    if (retainMedia) await collection.deleteOne({ _id: game._id, devId: game.devId });
    return [...mediaKeys(media), ...game.versions.map((version) => version.fileKey)];
  }

  async addVersion(game: Game, version: Version) {
    const result = await (
      await this.collection()
    ).updateOne(
      { _id: game._id, devId: game.devId, 'versions.19': { $exists: false } },
      { $push: { versions: version }, $inc: { revision: 1 }, $set: { updatedAt: new Date() } },
    );
    if (!result.modifiedCount) throw new DomainError('Conflict');
  }

  async finishVersion(game: Game, version: Version, objectVersionId?: string) {
    const collection = await this.collection();
    const changed = await collection.updateOne(
      {
        _id: game._id,
        devId: game.devId,
        versions: { $elemMatch: { versionId: version.versionId, status: 'pending' } },
      },
      {
        $set: {
          'versions.$.status': 'ready',
          'versions.$.sizeBytes': version.declaredSize,
          ...(objectVersionId && { 'versions.$.objectVersionId': objectVersionId }),
          updatedAt: new Date(),
        },
        $inc: { revision: 1 },
      },
    );
    if (!changed.modifiedCount) {
      const stored = await collection.findOne({ _id: game._id, devId: game.devId });
      if (
        !stored?.versions.some(
          (item) => item.versionId.equals(version.versionId) && item.status === 'ready',
        )
      ) {
        throw new DomainError('NotFound');
      }
    }
    await this.refreshPublication(game._id);
    const stored = await collection.findOne({ _id: game._id, devId: game.devId });
    const ready = stored?.versions.find((item) => item.versionId.equals(version.versionId));
    if (!ready) throw new DomainError('NotFound');
    return ready;
  }

  async attachMedia(
    gameId: mongo.ObjectId,
    ownerId: mongo.ObjectId,
    mediaId: mongo.ObjectId,
    purpose: 'game-cover' | 'game-image',
  ) {
    const filter = { _id: gameId, devId: ownerId };
    const fields = { status: 'pending' as const, updatedAt: new Date() };
    const collection = await this.collection();
    const result = await collection.updateOne(
      purpose === 'game-image' ? { ...filter, 'imageMediaIds.2': { $exists: false } } : filter,
      purpose === 'game-cover'
        ? {
            $set: { ...fields, coverMediaId: mediaId },
            $unset: { rejectReason: '' },
            $inc: { revision: 1 },
          }
        : {
            $set: fields,
            $unset: { rejectReason: '' },
            $push: { imageMediaIds: mediaId },
            $inc: { revision: 1 },
          },
    );
    if (!result.modifiedCount) throw new DomainError('Conflict');
    await this.refreshPublication(gameId);
  }

  async refreshPublication(id: mongo.ObjectId) {
    const collection = await this.collection();
    for (;;) {
      const game = await collection.findOne({ _id: id });
      if (!game) return;
      const images = await this.gameMedia(game);
      const rejected = images.find((image) => image?.status === 'rejected');
      const current = game.versions
        .filter((version) => version.status === 'ready')
        .sort(
          (left, right) =>
            right.createdAt.getTime() - left.createdAt.getTime() ||
            right.versionId.toHexString().localeCompare(left.versionId.toHexString()),
        )[0];
      const published =
        !!game.coverMediaId && !!current && images.every((image) => image?.status === 'ready');
      const $set: Partial<Game> = {
        status: rejected ? 'rejected' : published ? 'published' : 'pending',
      };
      const $unset: Record<string, ''> = {};
      if (rejected?.reason) $set.rejectReason = rejected.reason;
      else $unset.rejectReason = '';
      if (current) $set.currentVersionId = current.versionId;
      else $unset.currentVersionId = '';
      if (published && !game.publishedAt) $set.publishedAt = new Date();
      if (
        game.status === $set.status &&
        game.rejectReason === $set.rejectReason &&
        game.currentVersionId?.toHexString() === current?.versionId.toHexString() &&
        !$set.publishedAt
      ) {
        return;
      }
      const updated = await collection.updateOne(
        { _id: id, revision: game.revision ?? { $exists: false } },
        { $set, $unset, $inc: { revision: 1 } },
      );
      if (updated.matchedCount) return;
    }
  }

  async gameMedia(game: Game) {
    const ids = [...(game.coverMediaId ? [game.coverMediaId] : []), ...game.imageMediaIds];
    const media = await (
      await this.db()
    )
      .collection<MediaInfo>('media')
      .find({ _id: { $in: ids } })
      .toArray();
    return ids.map((id) => media.find((item) => item._id.equals(id)));
  }

  async author(game: Game) {
    const db = await this.db();
    const author = await db
      .collection<{
        _id: mongo.ObjectId;
        username: string;
        displayName: string;
        avatarMediaId?: mongo.ObjectId;
      }>('users')
      .findOne({ _id: game.devId });
    const avatar = author?.avatarMediaId
      ? await db
          .collection<MediaInfo>('media')
          .findOne({ _id: author.avatarMediaId, status: 'ready' })
      : null;
    return {
      username: author?.username ?? 'deleted_user',
      displayName: author?.displayName ?? 'Conta excluída',
      avatarKey: avatar?.key,
    };
  }

  async stats(id: mongo.ObjectId) {
    const db = await this.db();
    const itemKey = `game:${id.toHexString()}`;
    const reactions = db.collection('reactions');
    const [likes, dislikes, commentCount] = await Promise.all([
      reactions.countDocuments({ itemKey, value: 'like' }),
      reactions.countDocuments({ itemKey, value: 'dislike' }),
      db.collection('comments').countDocuments({ itemKey, deleted: { $ne: true } }),
    ]);
    return { likes, dislikes, commentCount };
  }

  async inLibrary(game: Game, userId: string) {
    return !!(await (await this.db()).collection('library').findOne({
      userId: new mongo.ObjectId(userId),
      itemKey: `game:${game._id.toHexString()}`,
      unavailable: { $ne: true },
    }));
  }

  async countDownload(game: Game, version: Version) {
    const result = await (
      await this.collection()
    ).updateOne(
      { _id: game._id, status: 'published', currentVersionId: version.versionId },
      { $inc: { downloadCount: 1 } },
    );
    return !!result.matchedCount;
  }
}
