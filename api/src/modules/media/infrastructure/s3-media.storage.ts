import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { apiConfig } from '../../../shared/config/environment.js';
import {
  MAX_IMAGE_BYTES,
  MediaStorage,
  UPLOAD_SECONDS,
  type ContentType,
} from '../domain/media.js';

@Injectable()
export class S3MediaStorage implements MediaStorage, OnApplicationShutdown {
  private readonly client: S3Client;

  constructor(@Inject(apiConfig.KEY) private readonly config: ConfigType<typeof apiConfig>) {
    this.client = new S3Client({
      region: config.awsRegion,
      endpoint: config.s3Endpoint,
      forcePathStyle: config.s3ForcePathStyle,
    });
  }

  issueUpload(key: string, contentType: ContentType) {
    return createPresignedPost(this.client, {
      Bucket: this.config.s3Bucket,
      Key: key,
      Expires: UPLOAD_SECONDS,
      Fields: { 'Content-Type': contentType },
      Conditions: [
        ['eq', '$Content-Type', contentType],
        ['content-length-range', 1, MAX_IMAGE_BYTES],
      ],
    });
  }

  async readUrl(key: string) {
    if (!this.config.s3Endpoint) return `/${key}`;
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.config.s3Bucket, Key: key }),
      { expiresIn: 300 },
    );
  }

  onApplicationShutdown() {
    this.client.destroy();
  }
}
