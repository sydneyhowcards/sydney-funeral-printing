import type { Express } from 'express';
import { ROLE_GROUPS } from '@sfp/shared-types';
import ApiError from '../../../errors/ApiError';
import { UserDesign } from '../userDesign/userDesign.model';
import { publicObjectUrl } from '../../../helpers/storageHelper';
import { IMedia } from './media.interface';
import { Media } from './media.model';
import { SettingsService } from '../settings/settings.service';
import fs from 'fs';
import path from 'path';
import FormData from 'form-data';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { WebsiteContent } from '../websiteContent/websiteContent.model';

const uploadMedia = async (
  file: Express.Multer.File,
  hostUrl: string,
  templateId: string | undefined,
  userId: string,
  role: string,
): Promise<IMedia> => {
  const design =
    templateId && /^[a-f0-9]{24}$/.test(templateId)
      ? await UserDesign.findById(templateId)
      : null;
  const administrator = ROLE_GROUPS.administrators.some(
    value => value === role,
  );
  if (design && !administrator && String(design.userId) !== userId)
    throw new ApiError(403, 'Design access denied');
  const owner = design ? String(design.userId) : userId;
  const shared = ROLE_GROUPS.designers.some(value => value === role) && !design;

  if (!administrator) {
    const usage = await Media.aggregate([
      { $match: { uploadedBy: owner } },
      { $group: { _id: null, size: { $sum: '$size' } } },
    ]);
    if ((usage[0]?.size || 0) + file.size > 100 * 1024 * 1024)
      throw new ApiError(413, 'Your media storage limit is 100 MB');
  }

  const settings = await SettingsService.getSettings();
  const provider = settings?.activeStorageProvider || 'local';
  const storedProvider =
    provider === 'imgbb' && file.mimetype === 'application/pdf'
      ? 'local'
      : provider;

  let url = '';

  if (storedProvider === 'local') {
    // File is already saved to 'uploads/' by multer (configured in route)
    url = `/uploads/${file.filename}`;
  } else if (storedProvider === 'imgbb') {
    // ImgBB Upload
    const apiKey = settings?.imgbbConfig?.apiKey;
    if (!apiKey) throw new Error('ImgBB API key is not configured');

    const fileBuffer = fs.readFileSync(file.path);
    const form = new FormData();
    form.append('image', fileBuffer.toString('base64'));

    const response = await fetch(
      `https://api.imgbb.com/1/upload?key=${apiKey}`,
      {
        method: 'POST',
        body: form as unknown as NonNullable<Parameters<typeof fetch>[1]>['body'],
      },
    );

    const data = await response.json();
    if (!data.success) {
      throw new Error(data.error?.message || 'Failed to upload to ImgBB');
    }
    url = data.data.url;

    // Clean up local file
    fs.unlinkSync(file.path);
  } else if (storedProvider === 's3' || storedProvider === 'r2') {
    const config =
      storedProvider === 's3' ? settings?.s3Config : settings?.r2Config;
    if (
      !config ||
      !config.accessKeyId ||
      !config.secretAccessKey ||
      !config.bucket
    ) {
      throw new Error(`${storedProvider} is not fully configured`);
    }

    let endpoint: string | undefined;
    if (storedProvider === 'r2' && 'accountId' in config && config.accountId) {
      endpoint = `https://${config.accountId}.r2.cloudflarestorage.com`;
    }

    const s3Client = new S3Client({
      region: ('region' in config && config.region) || 'auto', // R2 often uses 'auto' or 'us-east-1'
      endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });

    const fileStream = fs.createReadStream(file.path);
    const key = `media/${file.filename}`;

    url = publicObjectUrl(storedProvider, config, key);
    await s3Client.send(
      new PutObjectCommand({
        Bucket: config.bucket,
        Key: key,
        Body: fileStream,
        ContentType: file.mimetype,
        // ACL: 'public-read' // Note: R2/S3 might require bucket policies instead of ACLs
      }),
    );

    // Clean up local file
    fs.unlinkSync(file.path);
  }

  const media = await Media.create({
    url,
    filename: file.originalname,
    size: file.size,
    mimeType: file.mimetype,
    provider: storedProvider,
    templateId,
    uploadedBy: owner,
    visibility: shared ? 'shared' : 'private',
  });

  return media;
};

const getAllMedia = async (
  templateId: string | undefined,
  userId: string,
  role: string,
) => {
  const administrator = ROLE_GROUPS.administrators.some(
    value => value === role,
  );
  const query = {
    ...(templateId ? { templateId } : {}),
    ...(!administrator
      ? { $or: [{ uploadedBy: userId }, { visibility: 'shared' }] }
      : {}),
  };
  const list = await Media.find(query).sort({ createdAt: -1 });
  return list.map(item => {
    if (item.url && item.url.includes('/uploads/')) {
      const idx = item.url.indexOf('/uploads/');
      item.url = item.url.slice(idx);
    }
    return item;
  });
};

const deleteMedia = async (id: string, userId: string, role: string) => {
  const media = await Media.findById(id);
  if (!media) throw new ApiError(404, 'Media not found');
  if (
    !ROLE_GROUPS.administrators.some(value => value === role) &&
    media.uploadedBy !== userId
  )
    throw new ApiError(403, 'Media access denied');

  // Saved template copies may share images. Fail closed if a template cannot be read.
  const { mediaUsedByTemplate } =
    await import('../../../helpers/templateMedia');
  if (await mediaUsedByTemplate(media.url))
    throw new ApiError(
      409,
      'This image is used by a saved template. Remove it from the templates before deleting it.',
    );

  const pageImageUrls = [media.url];
  // The content editor stores local uploads as relative paths for portability.
  if (media.provider === 'local') {
    try {
      pageImageUrls.push(new URL(media.url, 'http://localhost').pathname);
    } catch {
      /* Check the original URL. */
    }
  }
  if (
    await WebsiteContent.exists({
      key: 'artwork',
      'content.sections.imageUrl': { $in: pageImageUrls },
    })
  ) {
    throw new ApiError(
      409,
      'This image is published on Using AI & Artwork Specifications. Replace it in Website Content and save before deleting it.',
    );
  }

  if (media.provider === 'local' || media.url?.includes('/uploads/')) {
    try {
      const pathname = new URL(media.url, 'http://localhost').pathname;
      const filename = path.basename(pathname);
      if (filename && !filename.includes('..')) {
        const uploadsRoot = path.resolve(process.cwd(), 'uploads');
        const filePath = path.resolve(uploadsRoot, filename);
        if (
          filePath.startsWith(uploadsRoot + path.sep) &&
          fs.existsSync(filePath)
        ) {
          fs.unlinkSync(filePath);
        }
      }
    } catch {
      /* Ignore malformed media URLs during cleanup. */
    }
  }
  // Optional: Add delete logic for imgbb/s3/r2 here if needed

  await Media.findByIdAndDelete(id);
  return media;
};

export const MediaService = {
  uploadMedia,
  getAllMedia,
  deleteMedia,
};
