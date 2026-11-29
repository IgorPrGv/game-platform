import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { MongoModule } from '../../shared/mongo/mongo.module.js';
import { CheckHealth } from './application/check-health.js';
import { HealthController } from './presentation/health.controller.js';

@Module({
  imports: [MongoModule, TerminusModule],
  providers: [CheckHealth],
  controllers: [HealthController],
})
export class HealthModule {}
