import { Injectable } from '@nestjs/common';
import { MongooseHealthIndicator } from '@nestjs/terminus';
import { MongoConnection } from '../../../shared/mongo/mongo.module.js';

@Injectable()
export class CheckHealth {
  constructor(
    private readonly mongo: MongoConnection,
    private readonly indicator: MongooseHealthIndicator,
  ) {}

  async isHealthy(): Promise<boolean> {
    try {
      const connection = await this.mongo.getConnection();
      const result = await this.indicator.pingCheck('mongo', { connection, timeout: 2000 });
      return result.mongo.status === 'up';
    } catch {
      return false;
    }
  }
}
