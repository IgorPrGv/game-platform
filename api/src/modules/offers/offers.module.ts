import { Module } from '@nestjs/common';
import { OffersController } from './presentation/offers.controller.js';

@Module({ controllers: [OffersController] })
export class OffersModule {}
