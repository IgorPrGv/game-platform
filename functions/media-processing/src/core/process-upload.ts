import { parseQuarantineKey, resultSchema, type MediaResult } from './result.ts';

export const MAX_UPLOAD_BYTES = 5_242_880;
export type Upload = Buffer | 'oversize' | undefined;

export interface ProcessedImage {
  extension: 'jpg' | 'png';
  contentType: 'image/jpeg' | 'image/png';
  image: Buffer;
  thumbnail: Buffer;
  width: number;
  height: number;
}

interface Dependencies {
  readUpload(key: string, etag?: string): Promise<Upload>;
  readResult(key: string): Promise<MediaResult | undefined>;
  saveResult(key: string, result: MediaResult): Promise<MediaResult>;
  writeImage(key: string, body: Buffer, contentType: string): Promise<void>;
  deleteUpload(key: string, etag?: string): Promise<void>;
  sendResult(result: MediaResult): Promise<void>;
  processImage(body: Buffer): Promise<ProcessedImage | undefined>;
  isFlagged?: (image: ProcessedImage) => Promise<boolean>;
}

export async function processUpload(
  key: string,
  etag: string | undefined,
  deps: Dependencies,
  now = () => new Date(),
): Promise<'ready' | 'rejected' | 'ignored'> {
  const media = parseQuarantineKey(key);
  if (!media) return 'ignored';

  const resultKey = `quarantine/results/${media.purpose}/${media.mediaId}.json`;
  let result = await deps.readResult(resultKey);
  if (!result) {
    const source = await deps.readUpload(key, etag);
    if (source === undefined) {
      // Another invocation may have committed the result just before deleting the upload.
      result = await deps.readResult(resultKey);
      if (!result) return 'ignored';
    } else {
      const base = { schemaVersion: 1 as const, ...media, processedAt: now().toISOString() };
      const image =
        source === 'oversize' || source.length > MAX_UPLOAD_BYTES
          ? undefined
          : await deps.processImage(source);

      if (!image) {
        result = { ...base, outcome: 'rejected', reason: 'invalid_image' };
      } else if (await deps.isFlagged?.(image)) {
        result = { ...base, outcome: 'rejected', reason: 'flagged' };
      } else {
        const prefix = `media/${media.purpose}/${media.mediaId}`;
        const imageKey = `${prefix}.${image.extension}`;
        const thumbKey = `${prefix}_thumb.jpg`;
        await deps.writeImage(imageKey, image.image, image.contentType);
        await deps.writeImage(thumbKey, image.thumbnail, 'image/jpeg');
        result = {
          ...base,
          outcome: 'ready',
          reason: null,
          key: imageKey,
          thumbKey,
          width: image.width,
          height: image.height,
        };
      }

      result = await deps.saveResult(resultKey, resultSchema.parse(result));
    }
  }

  const message = resultSchema.parse(result);
  if (message.mediaId !== media.mediaId || message.purpose !== media.purpose) {
    throw new Error('Stored result does not match the upload key');
  }
  await deps.deleteUpload(key, etag);
  await deps.sendResult(message);
  return message.outcome;
}
