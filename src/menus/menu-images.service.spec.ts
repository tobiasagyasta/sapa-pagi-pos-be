import { BadRequestException } from '@nestjs/common';
import { MenuImagesService } from './menu-images.service';

describe('MenuImagesService', () => {
  const service = new MenuImagesService();

  it('rejects a missing image', async () => {
    await expect(
      service.upload(
        undefined as unknown as { buffer: Buffer; mimetype: string },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects mismatched MIME types and image bytes', async () => {
    await expect(
      service.upload({
        buffer: Buffer.from('not an image'),
        mimetype: 'image/png',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not sign external image URLs', async () => {
    await expect(
      service.signedImageUrl('https://example.com/image.jpg'),
    ).resolves.toBe('https://example.com/image.jpg');
  });
});
