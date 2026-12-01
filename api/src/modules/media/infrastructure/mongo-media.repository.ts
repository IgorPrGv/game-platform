import { Injectable } from '@nestjs/common';
import { mongo } from 'mongoose';
import { MongoConnection } from '../../../shared/mongo/mongo.module.js';
import { MediaRepository, PENDING_MS, type Media, type MediaResult } from '../domain/media.js';

type MediaRecord = Omit<Media, 'id' | 'ownerId' | 'gameId' | 'sizeBytes'> & {
  _id: mongo.ObjectId;
  ownerId: mongo.ObjectId;
  refId?: mongo.ObjectId;
  declaredSize: number;
  processedAt?: Date;
  width?: number;
  height?: number;
};

function objectId(id: string) {
  return /^[a-f0-9]{24}$/i.test(id) ? new mongo.ObjectId(id) : undefined;
}

@Injectable()
export class MongoMediaRepository implements MediaRepository {
  private indexes?: Promise<unknown>;

  constructor(private readonly mongoConnection: MongoConnection) {}

  private async collection() {
    const connection = await this.mongoConnection.getConnection();
    const collection = connection.db!.collection<MediaRecord>('media');
    this.indexes ??= collection
      .createIndexes([
        { key: { ownerId: 1, purpose: 1 } },
        { key: { status: 1, createdAt: 1 } },
        { key: { refId: 1 } },
      ])
      .catch((error: unknown) => {
        this.indexes = undefined;
        throw error;
      });
    await this.indexes;
    return collection;
  }

  async create({ id, ownerId, gameId, sizeBytes, ...media }: Media) {
    await (
      await this.collection()
    ).insertOne({
      ...media,
      _id: new mongo.ObjectId(id),
      ownerId: new mongo.ObjectId(ownerId),
      ...(gameId && { refId: new mongo.ObjectId(gameId) }),
      declaredSize: sizeBytes,
    });
  }

  async findOwned(id: string, ownerId: string) {
    const _id = objectId(id);
    if (!_id) return undefined;
    const record = await (
      await this.collection()
    ).findOne({ _id, ownerId: new mongo.ObjectId(ownerId) });
    if (!record) return undefined;
    const { _id: storedId, ownerId: owner, refId, declaredSize, ...fields } = record;
    return {
      ...fields,
      id: storedId.toHexString(),
      ownerId: owner.toHexString(),
      gameId: refId?.toHexString(),
      sizeBytes: declaredSize,
    };
  }

  async findGame(id: string) {
    const _id = objectId(id);
    if (!_id) return undefined;
    const connection = await this.mongoConnection.getConnection();
    const game = await connection
      .db!.collection<{ devId: mongo.ObjectId; imageMediaIds?: mongo.ObjectId[] }>('games')
      .findOne({ _id }, { projection: { devId: 1, imageMediaIds: 1 } });
    return game
      ? { ownerId: game.devId.toHexString(), imageCount: game.imageMediaIds?.length ?? 0 }
      : undefined;
  }

  async applyResult(result: MediaResult, now: Date) {
    const collection = await this.collection();
    const processedAt = new Date(result.processedAt);
    const fields =
      result.outcome === 'ready'
        ? {
            status: 'ready' as const,
            key: result.key,
            thumbKey: result.thumbKey,
            width: result.width,
            height: result.height,
          }
        : { status: 'rejected' as const, reason: result.reason };
    await collection.updateOne(
      {
        _id: new mongo.ObjectId(result.mediaId),
        purpose: result.purpose,
        status: 'pending',
        createdAt: { $gt: new Date(now.getTime() - PENDING_MS) },
      },
      { $set: { ...fields, processedAt } },
    );
  }

  async expire(now: Date) {
    await (
      await this.collection()
    ).updateMany(
      { status: 'pending', createdAt: { $lte: new Date(now.getTime() - PENDING_MS) } },
      { $set: { status: 'rejected', reason: 'unavailable', processedAt: now } },
    );
  }
}
