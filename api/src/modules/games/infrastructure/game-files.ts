import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectVersionsCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { apiConfig } from '../../../shared/config/environment.js';
import type { Version } from './mongo-games.repository.js';

export const BUILD_UPLOAD_SECONDS = 600;
export const BUILD_DOWNLOAD_SECONDS = 300;
export const MAX_BUILD_BYTES = 104_857_600;
const BUILD_CONTENT_TYPE = 'application/octet-stream';

@Injectable()
export class GameFiles implements OnApplicationShutdown {
  private readonly client: S3Client;

  constructor(@Inject(apiConfig.KEY) private readonly config: ConfigType<typeof apiConfig>) {
    this.client = new S3Client({
      region: config.awsRegion,
      endpoint: config.s3Endpoint,
      forcePathStyle: config.s3ForcePathStyle,
    });
  }

  issueUpload(key: string) {
    return createPresignedPost(this.client, {
      Bucket: this.config.s3Bucket,
      Key: key,
      Expires: BUILD_UPLOAD_SECONDS,
      Fields: { 'Content-Type': BUILD_CONTENT_TYPE },
      Conditions: [
        ['eq', '$Content-Type', BUILD_CONTENT_TYPE],
        ['content-length-range', 1, MAX_BUILD_BYTES],
      ],
    });
  }

  async inspect(key: string) {
    try {
      const result = await this.client.send(
        new HeadObjectCommand({ Bucket: this.config.s3Bucket, Key: key }),
      );
      return { size: result.ContentLength, versionId: result.VersionId };
    } catch (error) {
      if (error instanceof S3ServiceException && error.$metadata.httpStatusCode === 404)
        return undefined;
      throw error;
    }
  }

  /** Apaga os objetos; no bucket versionado, as versões antigas expiram pela regra do ciclo de vida. */
  async remove(keys: string[]) {
    for (let start = 0; start < keys.length; start += 1000) {
      const result = await this.client.send(
        new DeleteObjectsCommand({
          Bucket: this.config.s3Bucket,
          Delete: { Objects: keys.slice(start, start + 1000).map((Key) => ({ Key })), Quiet: true },
        }),
      );
      if (result.Errors?.length) throw new Error('S3 object deletion was incomplete');
    }
  }

  async purge(keys: string[]) {
    const unique = [...new Set(keys)];
    if (this.config.s3Endpoint) {
      // The local Compose bucket is unversioned.
      await this.remove(unique);
      return;
    }
    for (const key of unique) {
      const versions: { Key: string; VersionId: string }[] = [];
      let keyMarker: string | undefined;
      let versionMarker: string | undefined;
      do {
        const page = await this.client.send(
          new ListObjectVersionsCommand({
            Bucket: this.config.s3Bucket,
            Prefix: key,
            KeyMarker: keyMarker,
            VersionIdMarker: versionMarker,
          }),
        );
        for (const entry of [...(page.Versions ?? []), ...(page.DeleteMarkers ?? [])]) {
          if (entry.Key === key && entry.VersionId)
            versions.push({ Key: key, VersionId: entry.VersionId });
        }
        keyMarker = page.IsTruncated ? page.NextKeyMarker : undefined;
        versionMarker = page.NextVersionIdMarker;
      } while (keyMarker);
      for (let start = 0; start < versions.length; start += 1000) {
        const result = await this.client.send(
          new DeleteObjectsCommand({
            Bucket: this.config.s3Bucket,
            Delete: { Objects: versions.slice(start, start + 1000), Quiet: true },
          }),
        );
        if (result.Errors?.length) throw new Error('S3 version deletion was incomplete');
      }
    }
  }

  download(version: Version) {
    const encodedFilename = encodeURIComponent(version.filename).replace(
      /['()*]/g,
      (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.config.s3Bucket,
        Key: version.fileKey,
        VersionId: version.objectVersionId,
        ResponseContentDisposition: `attachment; filename*=UTF-8''${encodedFilename}`,
      }),
      { expiresIn: BUILD_DOWNLOAD_SECONDS },
    );
  }

  async imageUrl(key?: string) {
    if (!key) return undefined;
    if (!this.config.s3Endpoint) return `/${key}`;
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.config.s3Bucket, Key: key }),
      {
        expiresIn: 300,
      },
    );
  }

  onApplicationShutdown() {
    this.client.destroy();
  }
}
