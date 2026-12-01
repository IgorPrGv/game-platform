import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DomainError } from '../../../shared/errors/domain-error.js';
import { mediaResult } from '../../../contracts/media-result.js';
import {
  MediaRepository,
  MediaStorage,
  UPLOAD_SECONDS,
  type ContentType,
  type Purpose,
} from '../domain/media.js';

interface Upload {
  purpose: Purpose;
  contentType: ContentType;
  sizeBytes: number;
  gameId?: string;
}

@Injectable()
export class MediaService {
  constructor(
    private readonly media: MediaRepository,
    private readonly storage: MediaStorage,
  ) {}

  async createUpload(user: { id: string; roles: readonly string[] }, input: Upload) {
    if (input.gameId) {
      if (!user.roles.includes('dev')) throw new DomainError('Forbidden');
      const game = await this.media.findGame(input.gameId);
      if (!game) throw new DomainError('NotFound');
      if (game.ownerId !== user.id) throw new DomainError('Forbidden');
      if (input.purpose === 'game-image' && game.imageCount >= 3) throw new DomainError('Conflict');
    }
    const id = randomBytes(12).toString('hex');
    const createdAt = new Date();
    const upload = await this.storage.issueUpload(
      `quarantine/${input.purpose}/${id}`,
      input.contentType,
    );
    await this.media.create({ ...input, id, ownerId: user.id, createdAt, status: 'pending' });
    return {
      mediaId: id,
      upload,
      expiresAt: new Date(createdAt.getTime() + UPLOAD_SECONDS * 1000).toISOString(),
    };
  }

  async getOwned(ownerId: string, id: string) {
    const record = await this.media.findOwned(id, ownerId);
    if (!record) throw new DomainError('NotFound');
    const { status, purpose, reason, key, thumbKey } = record;
    return {
      id: record.id,
      status,
      purpose,
      ...(status === 'ready' &&
        key &&
        thumbKey && {
          url: await this.storage.readUrl(key),
          thumbUrl: await this.storage.readUrl(thumbKey),
        }),
      ...(status === 'rejected' && { reason }),
    };
  }

  async applyMessage(body: string) {
    const result = mediaResult.parse(JSON.parse(body));
    if (result.outcome === 'ready') {
      const prefix = `media/${result.purpose}/${result.mediaId}`;
      if (
        (result.key !== `${prefix}.jpg` && result.key !== `${prefix}.png`) ||
        result.thumbKey !== `${prefix}_thumb.jpg`
      ) {
        throw new Error('Media result keys do not match the upload');
      }
    }
    await this.media.applyResult(result, new Date());
  }

  expirePending() {
    return this.media.expire(new Date());
  }

  async requireAvatar(ownerId: string, id: string) {
    const avatar = await this.media.findOwned(id, ownerId);
    if (!avatar || avatar.purpose !== 'avatar') throw new DomainError('NotFound');
    if (avatar.status !== 'ready' || !avatar.key) throw new DomainError('Conflict');
  }

  async avatarUrl(ownerId: string, id: string | undefined) {
    if (!id) return undefined;
    const avatar = await this.media.findOwned(id, ownerId);
    if (avatar?.purpose === 'avatar' && avatar.status === 'ready' && avatar.key) {
      return this.storage.readUrl(avatar.key);
    }
  }
}
