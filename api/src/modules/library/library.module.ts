import { Module } from '@nestjs/common';
import { LibraryController } from './presentation/library.controller.js';

@Module({ controllers: [LibraryController] })
export class LibraryModule {}
