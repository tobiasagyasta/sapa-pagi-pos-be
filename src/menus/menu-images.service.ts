import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const IMAGE_PREFIX = 'menu-images/';
const SIGNED_URL_TTL_SECONDS = 15 * 60;
const IMAGE_TYPES = [
  {
    mime: 'image/jpeg',
    extension: 'jpg',
    matches: (data: Buffer) =>
      data.length >= 3 &&
      data[0] === 0xff &&
      data[1] === 0xd8 &&
      data[2] === 0xff,
  },
  {
    mime: 'image/png',
    extension: 'png',
    matches: (data: Buffer) =>
      data.length >= 8 &&
      data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')),
  },
  {
    mime: 'image/webp',
    extension: 'webp',
    matches: (data: Buffer) =>
      data.length >= 12 &&
      data.toString('ascii', 0, 4) === 'RIFF' &&
      data.toString('ascii', 8, 12) === 'WEBP',
  },
];

@Injectable()
export class MenuImagesService {
  private client?: S3Client;

  private getStorage(): { client: S3Client; bucket: string } {
    const endpoint = process.env.AWS_ENDPOINT_URL;
    const region = process.env.AWS_DEFAULT_REGION;
    const bucket = process.env.AWS_S3_BUCKET_NAME;
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

    if (!endpoint || !region || !bucket || !accessKeyId || !secretAccessKey) {
      throw new ServiceUnavailableException(
        'Menu image storage is not configured',
      );
    }

    this.client ??= new S3Client({
      endpoint,
      region,
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey },
    });
    return { client: this.client, bucket };
  }

  async upload(file: { buffer: Buffer; mimetype: string }): Promise<string> {
    if (!file?.buffer?.length) {
      throw new BadRequestException('An image file is required');
    }

    const imageType = IMAGE_TYPES.find(
      (type) => type.mime === file.mimetype && type.matches(file.buffer),
    );
    if (!imageType) {
      throw new BadRequestException(
        'Only JPEG, PNG, and WebP images are supported',
      );
    }

    const key = `${IMAGE_PREFIX}${randomUUID()}.${imageType.extension}`;
    const { client, bucket } = this.getStorage();
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: file.buffer,
        ContentType: imageType.mime,
      }),
    );
    return key;
  }

  async signedImageUrl(imageUrl: string | null): Promise<string | null> {
    if (!imageUrl?.startsWith(IMAGE_PREFIX)) return imageUrl;

    const { client, bucket } = this.getStorage();
    return getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: bucket, Key: imageUrl }),
      { expiresIn: SIGNED_URL_TTL_SECONDS },
    );
  }
}
