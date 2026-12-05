import { Injectable } from '@nestjs/common';
import { mongo } from 'mongoose';
import type { z } from 'zod';
import type { libraryStatus } from '../../../shared/http/contract-schemas.js';
import { MongoConnection } from '../../../shared/mongo/mongo.module.js';

export type LibraryStatus = z.infer<typeof libraryStatus>;
export interface LibrarySnapshot {
  kind: 'offer' | 'game';
  refId: string;
  title: string;
  thumbUrl?: string;
  thumbKey?: string;
}
interface Entry extends LibrarySnapshot {
  userId: mongo.ObjectId;
  itemKey: string;
  status: LibraryStatus;
  unavailable: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class MongoLibraryRepository {
  private indexes?: Promise<unknown>;

  constructor(private readonly mongoConnection: MongoConnection) {}

  private async collection() {
    const connection = await this.mongoConnection.getConnection();
    const collection = connection.db!.collection<Entry>('library');
    this.indexes ??= collection
      .createIndexes([
        { key: { userId: 1, itemKey: 1 }, unique: true },
        { key: { userId: 1, status: 1, updatedAt: -1 } },
        { key: { itemKey: 1 } },
      ])
      .catch((error: unknown) => {
        this.indexes = undefined;
        throw error;
      });
    await this.indexes;
    return collection;
  }

  async list(
    userId: string,
    {
      status,
      kind,
      page,
      pageSize,
    }: {
      status?: LibraryStatus;
      kind?: LibrarySnapshot['kind'];
      page: number;
      pageSize: number;
    },
  ) {
    const collection = await this.collection();
    const filter = {
      userId: new mongo.ObjectId(userId),
      ...(status && { status }),
      ...(kind && { kind }),
    };
    const total = await collection.countDocuments(filter);
    const offset = (page - 1) * pageSize;
    const entries =
      offset < total
        ? await collection
            .find(filter)
            .sort({ updatedAt: -1, _id: -1 })
            .skip(offset)
            .limit(pageSize)
            .toArray()
        : [];
    return { entries, total, page, pageSize };
  }

  async update(userId: string, itemKey: string, status: LibraryStatus, snapshot?: LibrarySnapshot) {
    const collection = await this.collection();
    const filter = { userId: new mongo.ObjectId(userId), itemKey };
    if (snapshot) {
      return collection.findOneAndUpdate(
        filter,
        {
          $set: { status, updatedAt: new Date() },
          $setOnInsert: { ...snapshot, unavailable: false, createdAt: new Date() },
        },
        { upsert: true, returnDocument: 'after' },
      );
    }
    // An identical PUT preserves both the original entry and its position in the recent list.
    const updated = await collection.findOneAndUpdate(
      { ...filter, status: { $ne: status } },
      { $set: { status, updatedAt: new Date() } },
      { returnDocument: 'after' },
    );
    return updated ?? collection.findOne(filter);
  }

  async remove(userId: string, itemKey: string) {
    await (await this.collection()).deleteOne({ userId: new mongo.ObjectId(userId), itemKey });
  }

  async existingGames(ids: string[]) {
    const _ids = ids.filter((id) => /^[a-f0-9]{24}$/i.test(id)).map((id) => new mongo.ObjectId(id));
    if (!_ids.length) return new Set<string>();
    const connection = await this.mongoConnection.getConnection();
    const games = await connection
      .db!.collection('games')
      .find({ _id: { $in: _ids } }, { projection: { _id: 1 } })
      .toArray();
    return new Set(games.map(({ _id }) => _id.toHexString()));
  }
}
