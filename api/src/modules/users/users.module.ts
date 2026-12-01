import { Module } from '@nestjs/common';
import { UsersController } from './presentation/users.controller.js';

@Module({ controllers: [UsersController] })
export class UsersModule {}
