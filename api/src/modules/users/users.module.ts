import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { GamesModule } from '../games/games.module.js';
import { MediaModule } from '../media/media.module.js';
import { UsersService } from './application/users.service.js';
import { UsersController } from './presentation/users.controller.js';

@Module({
  imports: [AuthModule, GamesModule, MediaModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
