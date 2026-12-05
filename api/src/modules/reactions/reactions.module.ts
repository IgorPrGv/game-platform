import { Module } from '@nestjs/common';
import { MongoModule } from '../../shared/mongo/mongo.module.js';
import { GamesModule } from '../games/games.module.js';
import { OffersModule } from '../offers/offers.module.js';
import { ReactionsService } from './application/reactions.service.js';
import { MongoReactionsRepository } from './infrastructure/mongo-reactions.repository.js';
import { ReactionsController } from './presentation/reactions.controller.js';

@Module({
  imports: [MongoModule, GamesModule, OffersModule],
  controllers: [ReactionsController],
  providers: [ReactionsService, MongoReactionsRepository],
  exports: [ReactionsService],
})
export class ReactionsModule {}
