import { Module } from '@nestjs/common';
import { OffersService } from './application/offers.service.js';
import { OffersReader } from './domain/offers-reader.js';
import { DynamoOffersReader } from './infrastructure/dynamo-offers.reader.js';
import { OffersController } from './presentation/offers.controller.js';

@Module({
  controllers: [OffersController],
  providers: [OffersService, { provide: OffersReader, useClass: DynamoOffersReader }],
  exports: [OffersService],
})
export class OffersModule {}
