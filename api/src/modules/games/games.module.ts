import { Module } from '@nestjs/common';
import { GamesController } from './presentation/games.controller.js';

@Module({ controllers: [GamesController] })
export class GamesModule {}
