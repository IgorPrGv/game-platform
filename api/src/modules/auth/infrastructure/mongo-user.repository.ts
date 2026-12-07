import { Injectable } from '@nestjs/common';
import { mongo, Schema, type Model } from 'mongoose';
import { DomainError } from '../../../shared/errors/domain-error.js';
import { MongoConnection } from '../../../shared/mongo/mongo.module.js';
import {
  UserRepository,
  type NewUser,
  type ProfileChanges,
  type PublicUser,
  type User,
} from '../domain/user.js';

interface UserRecord extends NewUser {
  bio: string;
  deleting?: boolean;
  avatarMediaId?: mongo.ObjectId;
}

const userSchema = new Schema<UserRecord>(
  {
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    displayName: { type: String, required: true },
    roles: { type: [String], enum: ['player', 'dev'], required: true },
    bio: { type: String, default: '' },
    deleting: Boolean,
    avatarMediaId: Schema.Types.ObjectId,
  },
  { collection: 'users', timestamps: true, autoIndex: false, autoCreate: false },
);

function toUser(record: UserRecord & { _id: mongo.ObjectId }): User {
  return {
    id: record._id.toHexString(),
    username: record.username,
    email: record.email,
    displayName: record.displayName,
    roles: record.roles,
    passwordHash: record.passwordHash,
    avatarMediaId: record.avatarMediaId?.toHexString(),
  };
}

@Injectable()
export class MongoUserRepository implements UserRepository {
  private indexes?: Promise<unknown>;

  constructor(private readonly mongoConnection: MongoConnection) {}

  async create(user: NewUser) {
    const model = await this.model();
    try {
      return toUser(await model.create(user));
    } catch (error) {
      if (error instanceof mongo.MongoServerError && error.code === 11000) {
        if (error.keyPattern?.username) throw new DomainError('Conflict', 'username_taken');
        if (error.keyPattern?.email) throw new DomainError('Conflict', 'email_taken');
      }
      throw error;
    }
  }

  async findByLogin(login: string) {
    const model = await this.model();
    const filter = login.includes('@') ? { email: login } : { username: login };
    const record = await model
      .findOne({ ...filter, deleting: { $ne: true } })
      .lean()
      .exec();
    return record ? toUser(record) : null;
  }

  async findById(id: string) {
    if (!/^[a-f\d]{24}$/i.test(id)) return null;
    const model = await this.model();
    const record = await model
      .findOne({ _id: id, deleting: { $ne: true } })
      .lean()
      .exec();
    return record ? toUser(record) : null;
  }

  async updateProfile(id: string, changes: ProfileChanges) {
    const model = await this.model();
    const { avatarMediaId, ...profile } = changes;
    const record = await model
      .findOneAndUpdate(
        { _id: id, deleting: { $ne: true } },
        {
          $set: { ...profile, ...(avatarMediaId && { avatarMediaId }) },
          ...(avatarMediaId === null && { $unset: { avatarMediaId: 1 } }),
        },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
    return record ? toUser(record) : null;
  }

  async enableDeveloper(id: string) {
    const record = await (
      await this.model()
    )
      .findOneAndUpdate(
        { _id: id, deleting: { $ne: true } },
        { $addToSet: { roles: 'dev' } },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
    return record ? toUser(record) : null;
  }

  async findPublicByUsername(username: string): Promise<PublicUser | null> {
    const record = await (
      await this.model()
    )
      .findOne(
        { username, deleting: { $ne: true } },
        { username: 1, displayName: 1, bio: 1, avatarMediaId: 1, roles: 1 },
      )
      .lean()
      .exec();
    if (!record) return null;
    return {
      id: record._id.toHexString(),
      username: record.username,
      displayName: record.displayName,
      bio: record.bio ?? '',
      roles: record.roles,
      avatarMediaId: record.avatarMediaId?.toHexString(),
    };
  }

  async markDeleting(id: string) {
    const result = await (await this.model()).updateOne({ _id: id }, { $set: { deleting: true } });
    return !!result.matchedCount;
  }

  async deleteMarked(id: string) {
    await (await this.model()).deleteOne({ _id: id, deleting: true });
  }

  private async model(): Promise<Model<UserRecord>> {
    const connection = await this.mongoConnection.getConnection();
    const model =
      (connection.models.User as Model<UserRecord> | undefined) ??
      connection.model<UserRecord>('User', userSchema);

    this.indexes ??= model.createIndexes().catch((error: unknown) => {
      this.indexes = undefined;
      throw error;
    });
    await this.indexes;

    return model;
  }
}
