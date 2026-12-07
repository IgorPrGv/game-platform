import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/errors/domain-error.js';
import { MediaService } from '../../media/application/media.service.js';
import { ReactionsService } from '../../reactions/application/reactions.service.js';
import {
  MongoCommentsRepository,
  type CommentRecord,
} from '../infrastructure/mongo-comments.repository.js';

@Injectable()
export class CommentsService {
  constructor(
    private readonly comments: MongoCommentsRepository,
    private readonly items: ReactionsService,
    private readonly media: MediaService,
  ) {}

  async list(
    itemKey: string,
    { page, pageSize }: { page: number; pageSize: number },
    viewer?: string,
  ) {
    const key = await this.items.requireVisible(itemKey, viewer);
    const { comments, ...pagination } = await this.comments.list(key, page, pageSize);
    return {
      ...pagination,
      items: await Promise.all(comments.map((comment) => this.view(comment, viewer))),
    };
  }

  async create(itemKey: string, authorId: string, text: string, imageMediaIds: string[] = []) {
    const key = await this.items.requireVisible(itemKey, authorId);
    const images = [...new Set(imageMediaIds.map((id) => id.toLowerCase()))];
    await Promise.all(
      images.map(async (id) => {
        const media = await this.media.getOwned(authorId, id);
        if (media.purpose !== 'comment-image' || media.status !== 'ready' || !media.url) {
          throw new DomainError('NotFound');
        }
      }),
    );
    const comment = await this.comments.create(key, authorId, text, images);
    if (!comment) throw new DomainError('NotFound');
    return this.view(comment, authorId);
  }

  async replies(
    id: string,
    { page, pageSize }: { page: number; pageSize: number },
    viewer?: string,
  ) {
    const parent = await this.comments.find(id);
    if (!parent || parent.parentId) throw new DomainError('NotFound');
    await this.items.requireVisible(parent.itemKey, viewer);
    const { comments, ...pagination } = await this.comments.listReplies(parent._id, page, pageSize);
    return {
      ...pagination,
      items: await Promise.all(comments.map((comment) => this.view(comment, viewer))),
    };
  }

  async reply(id: string, authorId: string, text: string) {
    const parent = await this.comments.find(id);
    if (!parent || parent.deleted) throw new DomainError('NotFound');
    await this.items.requireVisible(parent.itemKey, authorId);
    if (parent.parentId) throw new DomainError('Conflict', 'reply_depth_exceeded');
    const reply = await this.comments.create(parent.itemKey, authorId, text, [], parent._id);
    if (!reply) throw new DomainError('NotFound');
    return this.view(reply, authorId);
  }

  async like(id: string, userId: string, liked: boolean) {
    const comment = await this.comments.find(id);
    if (!comment || comment.deleted) throw new DomainError('NotFound');
    await this.items.requireVisible(comment.itemKey, userId);
    const current = await this.comments.setLike(comment, userId, liked);
    if (!current) throw new DomainError('NotFound');
    return this.view(current, userId);
  }

  async update(id: string, authorId: string, text: string) {
    const comment = await this.comments.update(await this.owned(id, authorId), text);
    if (!comment) throw new DomainError('NotFound');
    return this.view(comment, authorId);
  }

  async remove(id: string, authorId: string) {
    const comment = await this.comments.find(id);
    if (!comment) return;
    if (comment.authorId?.toHexString() !== authorId) throw new DomainError('Forbidden');
    await this.comments.remove(comment);
  }

  private async owned(id: string, authorId: string) {
    const comment = await this.comments.find(id);
    if (!comment || comment.deleted) throw new DomainError('NotFound');
    if (comment.authorId?.toHexString() !== authorId) throw new DomainError('Forbidden');
    return comment;
  }

  private async view(comment: CommentRecord, viewer?: string) {
    const authorId = comment.authorId?.toHexString() ?? '';
    const [{ avatarMediaId, ...author }, stats, images] = await Promise.all([
      this.comments.author(comment.authorId),
      this.comments.stats(comment._id, viewer),
      Promise.all(
        (comment.deleted ? [] : (comment.imageMediaIds ?? [])).map(async (image) => {
          try {
            const media = await this.media.getOwned(authorId, image.toHexString());
            return media.purpose === 'comment-image' ? media.url : undefined;
          } catch (error) {
            if (!(error instanceof DomainError && error.kind === 'NotFound')) throw error;
          }
        }),
      ),
    ]);
    return {
      id: comment._id.toHexString(),
      itemKey: comment.itemKey,
      parentId: comment.parentId?.toHexString(),
      text: comment.deleted ? null : comment.text,
      deleted: comment.deleted,
      author: { ...author, avatarUrl: await this.media.avatarUrl(authorId, avatarMediaId) },
      imageUrls: images.filter((url): url is string => !!url),
      ...stats,
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
    };
  }
}
