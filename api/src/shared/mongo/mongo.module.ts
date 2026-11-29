import { Inject, Injectable, Module, type OnApplicationShutdown } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { createConnection } from 'mongoose';
import { apiConfig } from '../config/environment.js';

const MONGO_TIMEOUT_MS = 1500;

@Injectable()
export class MongoConnection implements OnApplicationShutdown {
  private readonly connection = createConnection();
  private connectedOnce = false;
  private opening?: Promise<unknown>;

  constructor(@Inject(apiConfig.KEY) private readonly config: ConfigType<typeof apiConfig>) {}

  async getConnection() {
    if (!this.connectedOnce) {
      // Share the initial connection attempt across concurrent health probes.
      this.opening ??= this.connection
        .openUri(this.config.mongoUrl, {
          serverSelectionTimeoutMS: MONGO_TIMEOUT_MS,
          bufferCommands: false,
        })
        .then(() => {
          this.connectedOnce = true;
        })
        .catch(async (error: unknown) => {
          await this.connection.close();
          throw error;
        })
        .finally(() => {
          this.opening = undefined;
        });
    }

    await this.opening;
    return this.connection;
  }

  async onApplicationShutdown() {
    await this.connection.close();
  }
}

@Module({ providers: [MongoConnection], exports: [MongoConnection] })
export class MongoModule {}
