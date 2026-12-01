import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  paginateQuery,
  TransactGetCommand,
} from '@aws-sdk/lib-dynamodb';
import { z } from 'zod';
import { apiConfig } from '../../../shared/config/environment.js';
import { OffersReader, type StoredOffer } from '../domain/offers-reader.js';

const pointerKey = { steamAppID: 'META#steam' };
const runId = z.string().regex(/^\d+$/);
const nonNegativeInteger = z.number().int().nonnegative();
const pointerSchema = z.object({
  runId,
  updatedAt: z.iso.datetime(),
  itemCount: nonNegativeInteger.max(30),
});
const offerSchema = z.object({
  steamAppID: z.string().regex(/^\d+$/),
  runId,
  expiresAt: nonNegativeInteger,
  title: z.string(),
  salePrice: z.number(),
  normalPrice: z.number(),
  savings: z.number(),
  metacriticScore: nonNegativeInteger.optional(),
  steamRatingText: z.string(),
  steamRatingPercent: z.number(),
  steamRatingCount: nonNegativeInteger,
  dealRating: z.number(),
  imageUrl: z.string(),
  thumb: z.string(),
  dealID: z.string(),
  lastChange: nonNegativeInteger,
});

@Injectable()
export class DynamoOffersReader implements OffersReader, OnApplicationShutdown {
  private readonly dynamo: DynamoDBClient;
  private readonly client: DynamoDBDocumentClient;
  private readonly table: string;

  constructor(@Inject(apiConfig.KEY) config: ConfigType<typeof apiConfig>) {
    this.table = config.dynamoTable;
    this.dynamo = new DynamoDBClient({ region: config.awsRegion, endpoint: config.dynamoEndpoint });
    this.client = DynamoDBDocumentClient.from(this.dynamo);
  }

  async getPointer() {
    const response = await this.client.send(
      new GetCommand({ TableName: this.table, Key: pointerKey, ConsistentRead: true }),
    );
    return pointerSchema.optional().parse(response.Item);
  }

  async listByRun(runId: string): Promise<StoredOffer[]> {
    const offers: StoredOffer[] = [];
    for await (const page of paginateQuery(
      { client: this.client },
      {
        TableName: this.table,
        IndexName: 'feed-rating',
        KeyConditionExpression: '#feed = :feed',
        FilterExpression: '#runId = :runId',
        ExpressionAttributeNames: { '#feed': 'feed', '#runId': 'runId' },
        ExpressionAttributeValues: { ':feed': 'steam', ':runId': runId },
        ScanIndexForward: false,
      },
    )) {
      for (const item of page.Items ?? []) {
        offers.push(offerSchema.parse(item));
      }
    }
    return offers;
  }

  async getOfferSnapshot(steamAppID: string) {
    const { Responses = [] } = await this.client.send(
      new TransactGetCommand({
        TransactItems: [
          { Get: { TableName: this.table, Key: pointerKey } },
          { Get: { TableName: this.table, Key: { steamAppID } } },
        ],
      }),
    );
    return {
      pointer: pointerSchema.optional().parse(Responses[0]?.Item),
      offer: offerSchema.optional().parse(Responses[1]?.Item),
    };
  }

  onApplicationShutdown() {
    this.dynamo.destroy();
  }
}
