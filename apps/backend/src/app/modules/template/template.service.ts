import { ITemplate } from './template.interface';
import { Template } from './template.model';
import { SettingsService } from '../settings/settings.service';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';
import FormData from 'form-data';

// Helper function to save JSON to configured storage
const saveJsonToCloud = async (id: string, pagesData: any): Promise<string> => {
  const settings = await SettingsService.getSettings();
  const provider = settings?.activeStorageProvider || 'local';
  
  const jsonString = JSON.stringify(pagesData);
  const fileName = `template-${id}-${Date.now()}.json`;

  if (provider === 'local' || provider === 'imgbb') {
    // ImgBB doesn't support JSON files, fallback to local
    const uploadsDir = path.join(process.cwd(), 'uploads', 'admin');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const filePath = path.join(uploadsDir, fileName);
    fs.writeFileSync(filePath, jsonString);
    return `/uploads/admin/${fileName}`;
  } 
  else if (provider === 's3' || provider === 'r2') {
    const config: any = provider === 's3' ? settings?.s3Config : settings?.r2Config;
    if (!config || !config.accessKeyId || !config.secretAccessKey || !config.bucket) {
      throw new Error(`${provider} is not fully configured to save templates`);
    }

    let endpoint;
    if (provider === 'r2' && config.accountId) {
      endpoint = `https://${config.accountId}.r2.cloudflarestorage.com`;
    }

    const s3Client = new S3Client({
      region: config.region || 'auto',
      endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });

    const key = `templates/${fileName}`;

    await s3Client.send(new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: jsonString,
      ContentType: 'application/json',
    }));

    if (provider === 'r2') {
      return `${endpoint}/${config.bucket}/${key}`; 
    } else {
      return `https://${config.bucket}.s3.${config.region}.amazonaws.com/${key}`;
    }
  }

  return '';
};

const saveBase64ImageToCloud = async (id: string, base64String: string): Promise<string> => {
  if (!base64String.startsWith('data:image/')) {
    return base64String;
  }

  const settings = await SettingsService.getSettings();
  const provider = settings?.activeStorageProvider || 'local';
  
  const matches = base64String.match(/^data:image\/([A-Za-z-+\/]+);base64,(.+)$/);
  if (!matches || matches.length !== 3) {
    throw new Error('Invalid base64 image string');
  }

  const extension = matches[1];
  const buffer = Buffer.from(matches[2], 'base64');
  const fileName = `template-thumb-${id}-${Date.now()}.${extension}`;

  if (provider === 'local') {
    const uploadsDir = path.join(process.cwd(), 'uploads', 'admin');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const filePath = path.join(uploadsDir, fileName);
    fs.writeFileSync(filePath, buffer);
    return `/uploads/admin/${fileName}`;
  } 
  else if (provider === 'imgbb') {
    const apiKey = settings?.imgbbConfig?.apiKey;
    if (!apiKey) throw new Error('ImgBB API key is not configured');

    const form = new FormData();
    form.append('image', matches[2]);

    const response = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
      method: 'POST',
      body: form as any,
    });
    
    const data = await response.json();
    if (!data.success) {
      throw new Error(data.error?.message || 'Failed to upload to ImgBB');
    }
    return data.data.url;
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
      region: config.region || 'auto',
      endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });

    const key = `templates/${fileName}`;

    await s3Client.send(new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: buffer,
      ContentType: `image/${extension}`,
    }));

    if (provider === 'r2') {
      return `${endpoint}/${config.bucket}/${key}`; 
    } else {
      return `https://${config.bucket}.s3.${config.region}.amazonaws.com/${key}`;
    }
  }

  return base64String;
};

const createTemplate = async (payload: ITemplate): Promise<ITemplate> => {
  // If pages exist, extract them and save to cloud
  if (payload.pages && payload.pages.length > 0) {
    const cloudUrl = await saveJsonToCloud(payload.id, payload.pages);
    payload.cloudJsonUrl = cloudUrl;
    payload.pages = []; // Clear heavy data from Mongo
  }

  if (payload.thumbnailUrl && payload.thumbnailUrl.startsWith('data:image/')) {
    payload.thumbnailUrl = await saveBase64ImageToCloud(payload.id, payload.thumbnailUrl);
  }

  const existing = await Template.findOne({ id: payload.id });
  if (existing) {
    const result = await Template.findOneAndUpdate({ id: payload.id }, payload, {
      new: true,
      runValidators: true,
    });
    return result as ITemplate;
  }
  const result = await Template.create(payload);
  return result;
};

const getAllTemplates = async (query: Record<string, unknown>): Promise<ITemplate[]> => {
  const filter: any = {};
  if (query.categoryId) {
    filter.categoryId = query.categoryId;
  } else if (query.category) {
    filter.category = query.category;
  }
  
  // If the query asks for light version, only return fields needed for the index
  if (query.light === 'true') {
    const result = await Template.find(filter)
      .select('id title category categoryId updatedAt thumbnailUrl')
      .sort({ createdAt: -1 });
    return result;
  }

  // We don't need to select '-pages.canvasData' anymore if pages are empty, 
  // but keeping it doesn't hurt for backwards compatibility with old templates.
  const result = await Template.find(filter).select('-pages.canvasData').sort({ createdAt: -1 });
  return result;
};

const getSingleTemplate = async (id: string): Promise<ITemplate | null> => {
  const result = await Template.findOne({ id });
  
  if (!result) return null;

  // If this template has its pages in cloud storage, fetch them
  if (result.cloudJsonUrl) {
    try {
      let urlToFetch = result.cloudJsonUrl;
      
      // If it's a local relative URL, we need to construct the full URL
      // For backend-to-backend fetch, it's easier to just read the file if it's local
      if (urlToFetch.startsWith('/uploads/')) {
        const filePath = path.join(process.cwd(), urlToFetch);
        if (fs.existsSync(filePath)) {
          const fileContent = fs.readFileSync(filePath, 'utf-8');
          result.pages = JSON.parse(fileContent);
        }
      } else {
        // Fetch from S3/R2
        const response = await fetch(urlToFetch);
        if (response.ok) {
          result.pages = await response.json();
        } else {
          console.error('Failed to fetch template JSON from cloud:', await response.text());
        }
      }
    } catch (error) {
      console.error('Error fetching template JSON:', error);
    }
  }

  return result;
};

const updateTemplate = async (
  id: string,
  payload: Partial<ITemplate>
): Promise<ITemplate | null> => {
  if (payload.pages && payload.pages.length > 0) {
    const cloudUrl = await saveJsonToCloud(id, payload.pages);
    payload.cloudJsonUrl = cloudUrl;
    payload.pages = [];
  }

  if (payload.thumbnailUrl && payload.thumbnailUrl.startsWith('data:image/')) {
    payload.thumbnailUrl = await saveBase64ImageToCloud(id, payload.thumbnailUrl);
  }

  const result = await Template.findOneAndUpdate({ id }, payload, {
    new: true,
    runValidators: true,
  });
  return result;
};

const deleteTemplate = async (id: string): Promise<ITemplate | null> => {
  const result = await Template.findOneAndDelete({ id });
  if (result && result.cloudJsonUrl) {
    try {
      if (result.cloudJsonUrl.startsWith('/uploads/')) {
        const filePath = path.join(process.cwd(), result.cloudJsonUrl);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
    } catch (err) {
      console.error('Failed to delete template file:', err);
    }
  }
  return result;
};

export const TemplateService = {
  createTemplate,
  getAllTemplates,
  getSingleTemplate,
  updateTemplate,
  deleteTemplate,
  saveBase64ImageToCloud,
};
