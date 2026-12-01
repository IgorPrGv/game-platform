import { setTimeout as delay } from 'node:timers/promises';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { DeleteMessageCommand, ReceiveMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import { apiConfig } from '../../../shared/config/environment.js';
import { MediaService } from '../application/media.service.js';

@Injectable()
export class MediaResultsWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MediaResultsWorker.name);
  private readonly stop = new AbortController();
  private readonly client: SQSClient;
  private loop?: Promise<void>;
  private sweep?: NodeJS.Timeout;
  private expiring?: Promise<void>;

  constructor(
    @Inject(apiConfig.KEY) private readonly config: ConfigType<typeof apiConfig>,
    private readonly media: MediaService,
  ) {
    this.client = new SQSClient({ region: config.awsRegion, endpoint: config.sqsEndpoint });
  }

  onModuleInit() {
    if (!this.config.mediaWorkerEnabled) return;
    if (this.config.sqsQueueUrl) this.loop = this.poll(this.config.sqsQueueUrl);
    this.sweep = setInterval(() => this.expire(), 60_000);
    this.expire();
  }

  async onModuleDestroy() {
    this.stop.abort();
    clearInterval(this.sweep);
    await Promise.all([this.loop, this.expiring]);
    this.client.destroy();
  }

  private expire() {
    this.expiring ??= this.media
      .expirePending()
      .catch((error: unknown) => this.logFailure('Media expiration failed', error))
      .finally(() => {
        this.expiring = undefined;
      });
  }

  private async poll(queueUrl: string) {
    const signal = this.stop.signal;
    while (!signal.aborted) {
      try {
        const response = await this.client.send(
          new ReceiveMessageCommand({
            QueueUrl: queueUrl,
            WaitTimeSeconds: 20,
            MaxNumberOfMessages: 10,
            VisibilityTimeout: 60,
          }),
          { abortSignal: signal },
        );
        await Promise.all(
          (response.Messages ?? []).map(async ({ Body, ReceiptHandle }) => {
            if (signal.aborted || !Body || !ReceiptHandle) return;
            try {
              await this.media.applyMessage(Body);
              await this.client.send(
                new DeleteMessageCommand({ QueueUrl: queueUrl, ReceiptHandle }),
                { abortSignal: signal },
              );
            } catch (error) {
              if (!signal.aborted) this.logFailure('Media result could not be acknowledged', error);
            }
          }),
        );
      } catch (error) {
        if (signal.aborted) break;
        this.logFailure('Media queue poll failed', error);
        await delay(1_000, undefined, { signal }).catch(() => {});
      }
    }
  }

  private logFailure(message: string, error: unknown) {
    this.logger.warn({ message, error: error instanceof Error ? error.name : 'UnknownError' });
  }
}
