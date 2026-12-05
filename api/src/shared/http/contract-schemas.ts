import { z } from 'zod';

export const id = z.string().min(1);
export const username = z.string().regex(/^[a-z0-9_]{3,20}$/);
export const steamAppID = z.string().regex(/^\d+$/);
export const itemKey = z.string().regex(/^(?:offer:\d+|game:[^/\s]+)$/);
export const utcDate = z.iso.datetime();
export const count = z.number().int().nonnegative();
const resourceUrl = z.union([z.httpUrl(), z.string().regex(/^\/(?!\/)/)]);
export const purpose = z.enum(['avatar', 'game-cover', 'game-image', 'comment-image']);
export const mediaStatus = z.enum(['pending', 'ready', 'rejected']);
export const reason = z.enum(['invalid_image', 'flagged', 'unavailable']);
export const genre = z.enum([
  'action',
  'adventure',
  'rpg',
  'strategy',
  'simulation',
  'sports',
  'racing',
  'puzzle',
  'platformer',
  'horror',
  'other',
]);
export const libraryStatus = z.enum(['wishlist', 'owned', 'playing', 'done']);
export const kind = z.enum(['offer', 'game']);
export const reaction = z.enum(['like', 'dislike']);

export const pagination = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export function page<T extends z.ZodType>(item: T) {
  return z.strictObject({
    items: z.array(item),
    page: z.number().int().positive(),
    pageSize: z.number().int().min(1).max(50),
    total: count,
  });
}

const displayProfile = z.strictObject({
  username,
  displayName: z.string().min(1).max(40),
  avatarUrl: resourceUrl.optional(),
});

export const sessionUser = displayProfile.extend({
  id,
  roles: z.array(z.enum(['player', 'dev'])),
});

export const gameCard = z.strictObject({
  id,
  title: z.string(),
  genre,
  coverUrl: resourceUrl.optional(),
  thumbUrl: resourceUrl.optional(),
  devUsername: username,
  downloadCount: count,
  likes: count,
});

export const publicProfile = displayProfile.extend({
  bio: z.string().max(280),
  games: z.array(gameCard).optional(),
});

export const media = z.strictObject({
  id,
  purpose,
  status: mediaStatus,
  url: resourceUrl.optional(),
  thumbUrl: resourceUrl.optional(),
  reason: reason.optional(),
});

const uploadTicket = z.strictObject({
  upload: z.strictObject({ url: z.httpUrl(), fields: z.record(z.string(), z.string()) }),
  expiresAt: utcDate,
});

export const mediaUploadTicket = uploadTicket.extend({ mediaId: id });
export const versionUploadTicket = uploadTicket.extend({ versionId: id });

export const offer = z.strictObject({
  steamAppID,
  title: z.string(),
  currency: z.literal('USD'),
  salePrice: z.number(),
  normalPrice: z.number(),
  savingsPercent: z.number(),
  metacriticScore: count.optional(),
  steamRating: z.strictObject({ text: z.string(), percent: z.number(), count }),
  dealRating: z.number(),
  imageUrl: resourceUrl,
  thumbUrl: resourceUrl,
  storeUrl: z.httpUrl(),
  lastChange: utcDate,
});

export const offersPage = page(offer).extend({
  updatedAt: utcDate,
  attribution: z.literal('Dados: CheapShark'),
});

const versionDetails = z.strictObject({
  id,
  label: z.string(),
  notes: z.string(),
  sizeBytes: count,
  createdAt: utcDate,
});

export const gameVersion = versionDetails.extend({
  filename: z.string(),
  sizeBytes: count.optional(),
  status: z.enum(['pending', 'ready']),
});

export const game = z.strictObject({
  id,
  title: z.string(),
  description: z.string(),
  genre,
  coverUrl: resourceUrl.optional(),
  imageUrls: z.array(resourceUrl),
  dev: displayProfile,
  currentVersion: versionDetails.optional(),
  downloadCount: count,
  likes: count,
  dislikes: count,
  commentCount: count,
  createdAt: utcDate,
  publishedAt: utcDate.optional(),
  status: z.enum(['pending', 'published', 'rejected']).optional(),
  rejectReason: reason.optional(),
  coverMedia: media.optional(),
  imageMedia: z.array(media).optional(),
});

export const ownGame = game.required({ status: true, imageMedia: true });

export const libraryItem = z.strictObject({
  itemKey,
  kind,
  refId: id,
  title: z.string(),
  thumbUrl: resourceUrl.optional(),
  status: libraryStatus,
  unavailable: z.boolean(),
  addedAt: utcDate,
});

export const itemSummary = z.strictObject({
  itemKey,
  likes: count,
  dislikes: count,
  commentCount: count,
  myReaction: reaction.optional(),
  inLibrary: z.boolean().optional(),
});

export const comment = z.strictObject({
  id,
  itemKey,
  parentId: id.optional(),
  text: z.string().nullable(),
  deleted: z.boolean(),
  author: displayProfile,
  imageUrls: z.array(resourceUrl),
  likeCount: count,
  replyCount: count,
  likedByMe: z.boolean().optional(),
  createdAt: utcDate,
  updatedAt: utcDate,
});

export const problem = z.strictObject({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  code: z.string(),
  detail: z.string(),
  requestId: z.string(),
  errors: z.array(z.strictObject({ path: z.string(), message: z.string() })).optional(),
});

export const responseSchemas = {
  SessionUser: sessionUser,
  PublicProfile: publicProfile,
  Media: media,
  MediaUploadTicket: mediaUploadTicket,
  VersionUploadTicket: versionUploadTicket,
  Offer: offer,
  OffersPage: offersPage,
  Game: game,
  OwnGame: ownGame,
  GameVersion: gameVersion,
  LibraryItem: libraryItem,
  ItemSummary: itemSummary,
  Comment: comment,
  Problem: problem,
};
