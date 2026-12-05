import { Injectable } from '@nestjs/common';
import { mongo } from 'mongoose';
import { MongoConnection } from '../../../shared/mongo/mongo.module.js';
import { gameObjectId } from '../../games/infrastructure/mongo-games.repository.js';

export interface CommentRecord {
  _id: mongo.ObjectId;
  itemKey: string;
  authorId: mongo.ObjectId;
  parentId?: mongo.ObjectId | null;
  text: string;
  imageMediaIds: mongo.ObjectId[];
  deleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class MongoCommentsRepository {
  private indexes?: Promise<unknown>;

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

  async create(itemKey: string, userId: string, text: string, imageMediaIds: string[]) {
    const now = new Date();
    const comment: CommentRecord = {
      _id: new mongo.ObjectId(),
      itemKey,
      authorId: new mongo.ObjectId(userId),
      text,
      imageMediaIds: imageMediaIds.map((id) => new mongo.ObjectId(id)),
      deleted: false,
      createdAt: now,
      updatedAt: now,
    };
    await (await this.collection()).insertOne(comment);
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
    if (await collection.findOne({ parentId: comment._id }, { projection: { _id: 1 } })) {
      await collection.updateOne(
        { ...filter, deleted: { $ne: true } },
        { $set: { deleted: true, text: '', imageMediaIds: [], updatedAt: new Date() } },
      );
    } else {
      await collection.deleteOne(filter);
    }
    await (await this.db()).collection('comment_likes').deleteMany({ commentId: comment._id });
  }

  async author(id: mongo.ObjectId) {
    const db = await this.db();
    const user = await db
      .collection<{
        _id: mongo.ObjectId;
        username: string;
        displayName: string;
        avatarMediaId?: mongo.ObjectId;
      }>('users')
      .findOne({ _id: id }, { projection: { username: 1, displayName: 1, avatarMediaId: 1 } });
    return {
      username: user?.username ?? 'deleted_user',
      displayName: user?.displayName ?? 'Conta excluída',
      avatarMediaId: user?.avatarMediaId?.toHexString(),
    };
  }

  async stats(id: mongo.ObjectId, viewer?: string) {
    const db = await this.db();
    const likes = db.collection('comment_likes');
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
