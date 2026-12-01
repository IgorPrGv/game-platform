import { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import type { Config } from '../config.ts';
import { MAX_UPLOAD_BYTES, type Upload } from '../core/process-upload.ts';
import { resultSchema, type MediaResult } from '../core/result.ts';

function hasStatus(error: unknown, status: number) {
  return error instanceof S3ServiceException && error.$metadata.httpStatusCode === status;
}

async function readBounded(stream: Readable, limit: number) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > limit) return undefined;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

export function createAwsAdapters(config: Config) {
  const bucket = config.S3_BUCKET;
  const s3 = new S3Client({
    region: config.AWS_REGION,
    endpoint: config.S3_ENDPOINT,
    forcePathStyle: config.S3_FORCE_PATH_STYLE === 'true',
  });
  const sqs = new SQSClient({ region: config.AWS_REGION, endpoint: config.SQS_ENDPOINT });

  async function readObject(key: string, limit: number, etag?: string): Promise<Upload> {
    try {
      const object = await s3.send(
        new GetObjectCommand({ Bucket: bucket, Key: key, IfMatch: etag }),
      );
      if (!(object.Body instanceof Readable)) throw new Error('S3 object body is missing');
      if (object.ContentLength !== undefined && object.ContentLength > limit) {
        object.Body.destroy();
        return 'oversize';
      }
      return (await readBounded(object.Body, limit)) ?? 'oversize';
    } catch (error) {
      if (hasStatus(error, 404) || hasStatus(error, 412)) return undefined;
      throw error;
    }
  }

  async function readResult(key: string) {
    const body = await readObject(key, 8192);
    if (body === undefined) return undefined;
    if (body === 'oversize') throw new Error('Stored media result is oversized');
    return resultSchema.parse(JSON.parse(body.toString('utf8')));
  }

  return {
    readResult,
    readUpload: (key: string, etag?: string) => readObject(key, MAX_UPLOAD_BYTES, etag),

    async saveResult(key: string, result: MediaResult) {
      try {
        await s3.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: JSON.stringify(result),
            ContentType: 'application/json',
            IfNoneMatch: '*',
          }),
        );
        return result;
      } catch (error) {
        if (!hasStatus(error, 412)) throw error;
        const existing = await readResult(key);
        if (!existing) throw error;
        return existing;
      }
    },

    async writeImage(key: string, body: Buffer, contentType: string) {
      await s3.send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }),
      );
    },

    async deleteUpload(key: string, etag?: string) {
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key, IfMatch: etag }));
      } catch (error) {
        if (!hasStatus(error, 404) && !hasStatus(error, 412)) throw error;
      }
    },

    async sendResult(result: MediaResult) {
      await sqs.send(
        new SendMessageCommand({
          QueueUrl: config.SQS_QUEUE_URL,
          MessageBody: JSON.stringify(resultSchema.parse(result)),
        }),
      );
    },
  };
}
