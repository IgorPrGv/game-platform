import type { z } from 'zod';
import type { mediaResult } from '../../../contracts/media-result.js';
import type { purpose } from '../../../shared/http/contract-schemas.js';

export const MAX_IMAGE_BYTES = 5_242_880;
export const UPLOAD_SECONDS = 600;
export const PENDING_MS = 15 * 60_000;
export type MediaResult = z.infer<typeof mediaResult>;
export type Purpose = z.infer<typeof purpose>;
export type ContentType = 'image/jpeg' | 'image/png';

export interface Media {
  id: string;
  ownerId: string;
  purpose: Purpose;
  gameId?: string;
  contentType: ContentType;
  sizeBytes: number;
  createdAt: Date;
  status: 'pending' | 'ready' | 'rejected';
  key?: string;
  thumbKey?: string;
  reason?: 'invalid_image' | 'flagged' | 'unavailable';
}

export abstract class MediaRepository {
  abstract create(media: Media): Promise<void>;
  abstract findOwned(id: string, ownerId: string): Promise<Media | undefined>;
  abstract findGame(id: string): Promise<{ ownerId: string; imageCount: number } | undefined>;
  abstract applyResult(result: MediaResult, now: Date): Promise<void>;
  abstract expire(now: Date): Promise<void>;
}

export abstract class MediaStorage {
  abstract issueUpload(
    key: string,
    contentType: ContentType,
  ): Promise<{
    url: string;
    fields: Record<string, string>;
  }>;
  abstract readUrl(key: string): Promise<string>;
}
