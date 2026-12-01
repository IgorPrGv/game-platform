import { Module } from '@nestjs/common';
import { MediaController } from './presentation/media.controller.js';

@Module({ controllers: [MediaController] })
export class MediaModule {}
