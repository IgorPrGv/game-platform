import sharp from 'sharp';
import type { ProcessedImage } from '../core/process-upload.ts';

const MAX_SIDE = 10_000;
const MAX_PIXELS = 16_000_000;
const THUMB_SIZE = 320;

export async function processImage(body: Buffer): Promise<ProcessedImage | undefined> {
  try {
    const input = sharp(body, { failOn: 'warning', limitInputPixels: MAX_PIXELS });
    const { format, width, height, pages } = await input.metadata();
    if (
      (format !== 'jpeg' && format !== 'png') ||
      !width ||
      !height ||
      width > MAX_SIDE ||
      height > MAX_SIDE ||
      (pages ?? 1) > 1
    ) {
      return undefined;
    }

    const { data: image, info } = await input
      .autoOrient()
      .toFormat(format)
      .toBuffer({ resolveWithObject: true });
    const thumbnail = await sharp(image, { limitInputPixels: MAX_PIXELS })
      .resize({ width: THUMB_SIZE, height: THUMB_SIZE, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 80 })
      .toBuffer();

    return {
      extension: format === 'jpeg' ? 'jpg' : 'png',
      contentType: format === 'jpeg' ? 'image/jpeg' : 'image/png',
      image,
      thumbnail,
      width: info.width,
      height: info.height,
    };
  } catch {
    // Sharp reports unsupported, corrupt, and over-limit images by rejecting the pipeline.
    return undefined;
  }
}
