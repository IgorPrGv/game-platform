import { Module } from '@nestjs/common';
import { MongoModule } from '../../shared/mongo/mongo.module.js';
import { GamesService } from './application/games.service.js';
import { GameFiles } from './infrastructure/game-files.js';
import { MongoGamesRepository } from './infrastructure/mongo-games.repository.js';
import { GamesController } from './presentation/games.controller.js';

@Module({
  imports: [MongoModule],
  controllers: [GamesController],
  providers: [GamesService, GameFiles, MongoGamesRepository],
  exports: [MongoGamesRepository, GameFiles, GamesService],
})
export class GamesModule {}
