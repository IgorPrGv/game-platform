import { Module } from '@nestjs/common';
import { MongoModule } from '../../shared/mongo/mongo.module.js';
import { GamesModule } from '../games/games.module.js';
import { MediaService } from './application/media.service.js';
import { MediaRepository, MediaStorage } from './domain/media.js';
import { MediaResultsWorker } from './infrastructure/media-results.worker.js';
import { MongoMediaRepository } from './infrastructure/mongo-media.repository.js';
import { S3MediaStorage } from './infrastructure/s3-media.storage.js';
import { MediaController } from './presentation/media.controller.js';

@Module({
  imports: [MongoModule, GamesModule],
  controllers: [MediaController],
  providers: [
    MediaService,
    MediaResultsWorker,
    { provide: MediaRepository, useClass: MongoMediaRepository },
    { provide: MediaStorage, useClass: S3MediaStorage },
  ],
  exports: [MediaService],
})
export class MediaModule {}
