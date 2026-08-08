import { IMedia } from './media.interface';
import { Media } from './media.model';
import { SettingsService } from '../settings/settings.service';
import fs from 'fs';
import path from 'path';
import FormData from 'form-data';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const uploadMedia = async (file: Express.Multer.File, hostUrl: string, templateId?: string): Promise<IMedia> => {
  const settings = await SettingsService.getSettings();
  const provider = settings?.activeStorageProvider || 'local';

  let url = '';

  if (provider === 'local') {
    // File is already saved to 'uploads/' by multer (configured in route)
    url = `${hostUrl}/uploads/${file.filename}`;
  } 
  else if (provider === 'imgbb') {
    // ImgBB Upload
    const apiKey = settings?.imgbbConfig?.apiKey;
    if (!apiKey) throw new Error('ImgBB API key is not configured');

    const fileBuffer = fs.readFileSync(file.path);
    const form = new FormData();
    form.append('image', fileBuffer.toString('base64'));

    const response = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
      method: 'POST',
      body: form as any,
    });
    
    const data = await response.json();
    if (!data.success) {
      throw new Error(data.error?.message || 'Failed to upload to ImgBB');
    }
    url = data.data.url;
    
    // Clean up local file
    fs.unlinkSync(file.path);
  }
  else if (provider === 's3' || provider === 'r2') {
    const config: any = provider === 's3' ? settings?.s3Config : settings?.r2Config;
    if (!config || !config.accessKeyId || !config.secretAccessKey || !config.bucket) {
      throw new Error(`${provider} is not fully configured`);
    }

    let endpoint;
    if (provider === 'r2' && config.accountId) {
      endpoint = `https://${config.accountId}.r2.cloudflarestorage.com`;
    }

    const s3Client = new S3Client({
      region: config.region || 'auto', // R2 often uses 'auto' or 'us-east-1'
      endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });

    const fileStream = fs.createReadStream(file.path);
    const key = `media/${Date.now()}-${file.originalname}`;

    await s3Client.send(new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: fileStream,
      ContentType: file.mimetype,
      // ACL: 'public-read' // Note: R2/S3 might require bucket policies instead of ACLs
    }));

    if (provider === 'r2') {
      // Need a public custom domain configured for R2 in reality, but this is a placeholder format
      url = `${endpoint}/${config.bucket}/${key}`; 
    } else {
      url = `https://${config.bucket}.s3.${config.region}.amazonaws.com/${key}`;
    }

    // Clean up local file
    fs.unlinkSync(file.path);
  }

  const media = await Media.create({
    url,
    filename: file.originalname,
    size: file.size,
    mimeType: file.mimetype,
    provider,
    templateId,
  });

  return media;
};

const getAllMedia = async (templateId?: string) => {
  const query = templateId ? { templateId } : {};
  return await Media.find(query).sort({ createdAt: -1 });
};

const deleteMedia = async (id: string) => {
  const media = await Media.findById(id);
  if (!media) throw new Error('Media not found');

  if (media.provider === 'local') {
    const filename = media.url.split('/').pop();
    if (filename) {
      const filePath = path.join(process.cwd(), 'uploads', filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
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
