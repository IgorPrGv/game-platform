import { Module } from '@nestjs/common';
import { CommentsController } from './presentation/comments.controller.js';

@Module({ controllers: [CommentsController] })
export class CommentsModule {}
