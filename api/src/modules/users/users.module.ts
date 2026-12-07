import { Module } from '@nestjs/common';
import { MongoModule } from '../../shared/mongo/mongo.module.js';
import { CommentsModule } from '../comments/comments.module.js';
import { AccountDeletionService } from './application/account-deletion.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { GamesModule } from '../games/games.module.js';
import { MediaModule } from '../media/media.module.js';
import { UsersService } from './application/users.service.js';
import { UsersController } from './presentation/users.controller.js';

@Module({
  imports: [AuthModule, GamesModule, MediaModule, MongoModule, CommentsModule],
  controllers: [UsersController],
  providers: [UsersService, AccountDeletionService],
})
export class UsersModule {}
