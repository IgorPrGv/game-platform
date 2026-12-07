import { Injectable } from '@nestjs/common';
import { mongo } from 'mongoose';
import { MongoConnection } from '../../../shared/mongo/mongo.module.js';
import { gameObjectId } from '../../games/infrastructure/mongo-games.repository.js';

export interface CommentRecord {
  _id: mongo.ObjectId;
  itemKey: string;
  authorId?: mongo.ObjectId;
  parentId?: mongo.ObjectId | null;
  text: string;
  imageMediaIds: mongo.ObjectId[];
  deleted: boolean;
  replyRevision?: number;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class MongoCommentsRepository {
  private indexes?: Promise<unknown>;
  private likeIndexes?: Promise<unknown>;

  constructor(private readonly mongoConnection: MongoConnection) {}

  private async db() {
    return (await this.mongoConnection.getConnection()).db!;
  }

  private async collection() {
    const collection = (await this.db()).collection<CommentRecord>('comments');
    this.indexes ??= collection
      .createIndexes([
        { key: { itemKey: 1, parentId: 1, createdAt: -1 } },
        { key: { parentId: 1, createdAt: 1 } },
        { key: { authorId: 1 } },
      ])
      .catch((error: unknown) => {
        this.indexes = undefined;
        throw error;
      });
    await this.indexes;
    return collection;
  }

  private async likes() {
    const collection = (await this.db()).collection('comment_likes');
    this.likeIndexes ??= collection
      .createIndexes([
        { key: { userId: 1, commentId: 1 }, unique: true },
        { key: { commentId: 1 } },
      ])
      .catch((error: unknown) => {
        this.likeIndexes = undefined;
        throw error;
      });
    await this.likeIndexes;
    return collection;
  }

  async listReplies(parentId: mongo.ObjectId, page: number, pageSize: number) {
    const collection = await this.collection();
    const filter = { parentId };
    const total = await collection.countDocuments(filter);
    const offset = (page - 1) * pageSize;
    const comments =
      offset < total
        ? await collection
            .find(filter)
            .sort({ createdAt: 1, _id: 1 })
            .skip(offset)
            .limit(pageSize)
            .toArray()
        : [];
    return { comments, total, page, pageSize };
  }

  async setLike(comment: CommentRecord, userId: string, liked: boolean) {
    const likes = await this.likes();
    const key = { commentId: comment._id, userId: new mongo.ObjectId(userId) };
    if (liked) {
      await likes.updateOne(key, { $setOnInsert: { createdAt: new Date() } }, { upsert: true });
    } else {
      await likes.deleteOne(key);
    }
    const current = await (
      await this.collection()
    ).findOne({ _id: comment._id, deleted: { $ne: true } });
    if (!current && liked) await likes.deleteOne(key);
    return current;
  }

  async list(itemKey: string, page: number, pageSize: number) {
    const collection = await this.collection();
    const filter = { itemKey, parentId: null };
    const total = await collection.countDocuments(filter);
    const offset = (page - 1) * pageSize;
    const comments =
      offset < total
        ? await collection
            .find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip(offset)
            .limit(pageSize)
            .toArray()
        : [];
    return { comments, total, page, pageSize };
  }

  async create(
    itemKey: string,
    userId: string,
    text: string,
    imageMediaIds: string[],
    parentId?: mongo.ObjectId,
  ) {
    const now = new Date();
    const comment: CommentRecord = {
      _id: new mongo.ObjectId(),
      itemKey,
      ...(parentId && { parentId }),
      authorId: new mongo.ObjectId(userId),
      text,
      imageMediaIds: imageMediaIds.map((id) => new mongo.ObjectId(id)),
      deleted: false,
      createdAt: now,
      updatedAt: now,
    };
    const collection = await this.collection();
    await collection.insertOne(comment);
    if (parentId) {
      // Coordinate with a hard delete that may have checked for replies before this insert.
      const parent = await collection.updateOne(
        { _id: parentId, parentId: null },
        { $inc: { replyRevision: 1 } },
      );
      if (!parent.matchedCount) {
        await collection.deleteOne({ _id: comment._id });
        return null;
      }
    }
    return comment;
  }

  async find(id: string) {
    const _id = gameObjectId(id);
    return _id ? (await this.collection()).findOne({ _id }) : null;
  }

  async update(comment: CommentRecord, text: string) {
    return (await this.collection()).findOneAndUpdate(
      { _id: comment._id, authorId: comment.authorId, deleted: { $ne: true } },
      { $set: { text, updatedAt: new Date() } },
      { returnDocument: 'after' },
    );
  }

  async remove(comment: CommentRecord) {
    const collection = await this.collection();
    const filter = { _id: comment._id, authorId: comment.authorId };
    for (;;) {
      const current = await collection.findOne(filter);
      if (!current) break;
      if (await collection.findOne({ parentId: comment._id }, { projection: { _id: 1 } })) {
        await collection.updateOne(
          { ...filter, deleted: { $ne: true } },
          { $set: { deleted: true, text: '', imageMediaIds: [], updatedAt: new Date() } },
        );
        break;
      }
      const result = await collection.deleteOne({
        ...filter,
        replyRevision: current.replyRevision ?? { $exists: false },
      });
      if (result.deletedCount) {
        await collection.deleteMany({ parentId: comment._id });
        break;
      }
    }
    await (await this.db()).collection('comment_likes').deleteMany({ commentId: comment._id });
  }

  async eraseAuthor(userId: string) {
    const collection = await this.collection();
    const authorId = new mongo.ObjectId(userId);
    // Delete the account’s replies first so roots with only those replies can go away.
    for (const parentId of [{ $ne: null }, null]) {
      for await (const comment of collection.find({ authorId, parentId })) {
        await this.remove(comment);
        await collection.updateOne(
          { _id: comment._id, authorId, deleted: true },
          { $unset: { authorId: '' } },
        );
      }
    }
    await (await this.likes()).deleteMany({ userId: authorId });
  }

  async author(id?: mongo.ObjectId) {
    const db = await this.db();
    const user = id
      ? await db
          .collection<{
            _id: mongo.ObjectId;
            username: string;
            displayName: string;
            avatarMediaId?: mongo.ObjectId;
          }>('users')
          .findOne({ _id: id }, { projection: { username: 1, displayName: 1, avatarMediaId: 1 } })
      : null;
    return {
      username: user?.username ?? 'deleted_user',
      displayName: user?.displayName ?? 'Conta excluída',
      avatarMediaId: user?.avatarMediaId?.toHexString(),
    };
  }

  async stats(id: mongo.ObjectId, viewer?: string) {
    const db = await this.db();
    const likes = await this.likes();
    const [likeCount, replyCount, myLike] = await Promise.all([
      likes.countDocuments({ commentId: id }),
      db.collection('comments').countDocuments({ parentId: id, deleted: { $ne: true } }),
      viewer
        ? likes.findOne(
            { commentId: id, userId: new mongo.ObjectId(viewer) },
            { projection: { _id: 1 } },
          )
        : undefined,
    ]);
    return { likeCount, replyCount, ...(viewer && { likedByMe: !!myLike }) };
  }
}
