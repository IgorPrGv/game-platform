import { Module } from '@nestjs/common';
import { MongoModule } from '../../shared/mongo/mongo.module.js';
import { GamesModule } from '../games/games.module.js';
import { OffersModule } from '../offers/offers.module.js';
import { LibraryService } from './application/library.service.js';
import { MongoLibraryRepository } from './infrastructure/mongo-library.repository.js';
import { LibraryController } from './presentation/library.controller.js';

@Module({
  imports: [MongoModule, GamesModule, OffersModule],
  controllers: [LibraryController],
  providers: [LibraryService, MongoLibraryRepository],
})
export class LibraryModule {}
