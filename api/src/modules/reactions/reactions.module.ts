import { Module } from '@nestjs/common';
import { ReactionsController } from './presentation/reactions.controller.js';

@Module({ controllers: [ReactionsController] })
export class ReactionsModule {}
