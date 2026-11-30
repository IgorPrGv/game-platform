import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import type { Config } from '../config.ts';
import type { FeedPointer } from '../core/ingest.ts';
import type { Offer } from '../core/normalize.ts';

export function createAwsAdapters(config: Config) {
  const s3 = new S3Client({
    region: config.AWS_REGION,
    endpoint: config.S3_ENDPOINT,
    forcePathStyle: config.S3_FORCE_PATH_STYLE === 'true',
  });
  const dynamo = DynamoDBDocumentClient.from(
    new DynamoDBClient({ region: config.AWS_REGION, endpoint: config.DYNAMODB_ENDPOINT }),
  );

  return {
    async archive(key: string, body: Uint8Array) {
      await s3.send(
        new PutObjectCommand({
          Bucket: config.S3_BUCKET,
          Key: key,
          Body: body,
          ContentType: 'application/json',
        }),
      );
    },

    async publish(offers: Offer[], pointer: FeedPointer) {
      // A batch write would overwrite the previous feed's rows before the pointer was committed.
      await dynamo.send(
        new TransactWriteCommand({
          TransactItems: [
            ...offers.map((offer) => ({ Put: { TableName: config.DYNAMODB_TABLE, Item: offer } })),
            {
              Put: {
                TableName: config.DYNAMODB_TABLE,
                Item: pointer,
                ConditionExpression: 'attribute_not_exists(steamAppID) OR runId < :runId',
                ExpressionAttributeValues: { ':runId': pointer.runId },
              },
            },
          ],
        }),
      );
    },
  };
}
