import { z } from 'zod';

export const purposeSchema = z.enum(['avatar', 'game-cover', 'game-image', 'comment-image']);
export type Purpose = z.infer<typeof purposeSchema>;

const idPattern = '[0-9a-fA-F]{24}';
const purposes = purposeSchema.options.join('|');
const mediaPath = `media/(?:${purposes})/${idPattern}`;
const base = z.strictObject({
  schemaVersion: z.literal(1),
  mediaId: z.string().regex(new RegExp(`^${idPattern}$`)),
  purpose: purposeSchema,
  processedAt: z.iso.datetime(),
});

export const resultSchema = z.discriminatedUnion('outcome', [
  base.extend({
    outcome: z.literal('ready'),
    reason: z.null(),
    key: z.string().regex(new RegExp(`^${mediaPath}\\.(?:jpg|png)$`)),
    thumbKey: z.string().regex(new RegExp(`^${mediaPath}_thumb\\.jpg$`)),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }),
  base.extend({ outcome: z.literal('rejected'), reason: z.enum(['invalid_image', 'flagged']) }),
]);

export type MediaResult = z.infer<typeof resultSchema>;

export function parseQuarantineKey(key: string) {
  const match = new RegExp(`^quarantine/(${purposes})/(${idPattern})$`).exec(key);
  if (!match) return undefined;

  return { purpose: purposeSchema.parse(match[1]), mediaId: match[2] };
}
