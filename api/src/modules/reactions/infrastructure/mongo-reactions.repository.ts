import { Injectable } from '@nestjs/common';
import { mongo } from 'mongoose';
import { MongoConnection } from '../../../shared/mongo/mongo.module.js';

export type Reaction = 'like' | 'dislike';

interface Vote {
  itemKey: string;
  userId: mongo.ObjectId;
  value: Reaction;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class MongoReactionsRepository {
  private indexes?: Promise<unknown>;

  constructor(private readonly mongoConnection: MongoConnection) {}

  private async db() {
    return (await this.mongoConnection.getConnection()).db!;
  }

  private async votes() {
    const collection = (await this.db()).collection<Vote>('reactions');
    this.indexes ??= collection
      .createIndexes([
        { key: { userId: 1, itemKey: 1 }, unique: true },
        { key: { itemKey: 1, value: 1 } },
      ])
      .catch((error: unknown) => {
        this.indexes = undefined;
        throw error;
      });
    await this.indexes;
    return collection;
  }

  async put(userId: string, itemKey: string, value: Reaction) {
    const votes = await this.votes();
    const now = new Date();
    await votes.updateOne(
      { userId: new mongo.ObjectId(userId), itemKey },
      { $set: { value, updatedAt: now }, $setOnInsert: { createdAt: now } },
      { upsert: true },
    );
  }

  async remove(userId: string, itemKey: string) {
    await (await this.votes()).deleteOne({ userId: new mongo.ObjectId(userId), itemKey });
  }

  async inLibrary(userId: string, itemKey: string) {
    const db = await this.db();
    return !!(await db
      .collection('library')
      .findOne(
        { userId: new mongo.ObjectId(userId), itemKey, unavailable: { $ne: true } },
        { projection: { _id: 1 } },
      ));
  }

  async summary(itemKey: string, userId?: string) {
    const [votes, db] = await Promise.all([this.votes(), this.db()]);
    const [counts, commentCount, mine, inLibrary] = await Promise.all([
      votes
        .aggregate<{ _id: Reaction; count: number }>([
          { $match: { itemKey } },
          { $group: { _id: '$value', count: { $sum: 1 } } },
        ])
        .toArray(),
      db.collection('comments').countDocuments({ itemKey, deleted: { $ne: true } }),
      userId ? votes.findOne({ userId: new mongo.ObjectId(userId), itemKey }) : undefined,
      userId ? this.inLibrary(userId, itemKey) : undefined,
    ]);
    return {
      itemKey,
      likes: counts.find(({ _id }) => _id === 'like')?.count ?? 0,
      dislikes: counts.find(({ _id }) => _id === 'dislike')?.count ?? 0,
      commentCount,
      ...(mine && { myReaction: mine.value }),
      ...(inLibrary !== undefined && { inLibrary }),
    };
  }
}
