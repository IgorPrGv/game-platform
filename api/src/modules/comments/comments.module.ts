import { Module } from '@nestjs/common';
import { MongoModule } from '../../shared/mongo/mongo.module.js';
import { MediaModule } from '../media/media.module.js';
import { ReactionsModule } from '../reactions/reactions.module.js';
import { CommentsService } from './application/comments.service.js';
import { MongoCommentsRepository } from './infrastructure/mongo-comments.repository.js';
import { CommentsController } from './presentation/comments.controller.js';

@Module({
  imports: [MongoModule, MediaModule, ReactionsModule],
  controllers: [CommentsController],
  providers: [CommentsService, MongoCommentsRepository],
  exports: [MongoCommentsRepository],
})
export class CommentsModule {}
