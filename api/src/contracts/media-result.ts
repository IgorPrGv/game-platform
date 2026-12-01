import { z } from 'zod';
import { purpose, utcDate } from '../shared/http/contract-schemas.js';

const mediaIdPattern = '[0-9a-fA-F]{24}';
const purposePattern = purpose.options.join('|');
const base = z.strictObject({
  schemaVersion: z.literal(1),
  mediaId: z.string().regex(new RegExp(`^${mediaIdPattern}$`)),
  purpose,
  processedAt: utcDate,
});

export const mediaResult = z.discriminatedUnion('outcome', [
  base.extend({
    outcome: z.literal('ready'),
    reason: z.null(),
    key: z
      .string()
      .regex(new RegExp(`^media/(?:${purposePattern})/${mediaIdPattern}\\.(?:jpg|png)$`)),
    thumbKey: z
      .string()
      .regex(new RegExp(`^media/(?:${purposePattern})/${mediaIdPattern}_thumb\\.jpg$`)),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }),
  base.extend({
    outcome: z.literal('rejected'),
    reason: z.enum(['invalid_image', 'flagged']),
  }),
]);
