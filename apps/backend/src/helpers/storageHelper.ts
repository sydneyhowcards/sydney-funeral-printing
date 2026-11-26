import fs from 'fs';
import path from 'path';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { SettingsService } from '../app/modules/settings/settings.service';
import ApiError from '../errors/ApiError';

export const publicObjectUrl = (
  provider: string,
  config: { publicBaseUrl?: string; bucket?: string; region?: string },
  key: string,
) => {
  if (provider === 's3' && (!config.bucket || !config.region)) {
    throw new ApiError(400, 'S3 bucket and region must be configured');
  }
  const base =
    provider === 'r2'
      ? config.publicBaseUrl
      : `https://${config.bucket}.s3.${config.region}.amazonaws.com`;
  if (!base)
    throw new ApiError(
      400,
      'Configure an R2 public delivery URL before uploading',
    );
  const url = new URL(base);
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.hostname.endsWith('.r2.cloudflarestorage.com')
  ) {
    throw new ApiError(400, 'Storage delivery URL must be a public HTTPS URL');
  }
  return `${base.replace(/\/+$/, '')}/${key.split('/').map(encodeURIComponent).join('/')}`;
};

// Only server-generated JSON filenames are accepted, including for legacy records.
export const localDesignPath = (
  url: string,
  owner?: string,
): string | undefined => {
  if (owner && !/^[a-f0-9]{24}$/.test(owner))
    throw new ApiError(400, 'Invalid owner');
  let pathname = url;
  if (/^https?:/i.test(url)) {
    try {
      pathname = new URL(url).pathname;
    } catch {
      throw new ApiError(400, 'Invalid design storage path');
    }
  }
  if (!pathname.startsWith('/uploads/')) return undefined;
  const pattern = owner
    ? new RegExp(
        `^/uploads/user/${owner}/userdesign-[a-f0-9]{24}-[0-9]+\\.json$`,
      )
    : /^\/uploads\/admin\/template-[A-Za-z0-9_-]+-[0-9]+\.json$/;
  if (!pattern.test(pathname))
    throw new ApiError(400, 'Invalid design storage path');
  const root = path.resolve(
    process.cwd(),
    'uploads',
    owner ? `user/${owner}` : 'admin',
  );
  const target = path.resolve(process.cwd(), `.${pathname}`);
  const relative = path.relative(root, target);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative))
    throw new ApiError(400, 'Invalid design storage path');
  if (fs.existsSync(target)) {
    const actual = fs.realpathSync(target);
    const realRoot = fs.realpathSync(root);
    const realRelative = path.relative(realRoot, actual);
    if (realRelative.startsWith('..') || path.isAbsolute(realRelative))
      throw new ApiError(400, 'Invalid design storage path');
  }
  return target;
};

export const readDesignJson = async (url: string, owner?: string) => {
  const local = localDesignPath(url, owner);
  if (local) return JSON.parse(await fs.promises.readFile(local, 'utf8'));
  const settings = await SettingsService.getSettings();
  const candidates = [
    { provider: 's3', config: settings?.s3Config },
    { provider: 'r2', config: settings?.r2Config },
  ];
  for (const { provider, config } of candidates) {
    if (!config?.bucket || !config.accessKeyId || !config.secretAccessKey)
      continue;
    const r2 = settings?.r2Config;
    const bases =
      provider === 's3'
        ? [
            `https://${config.bucket}.s3.${settings?.s3Config?.region}.amazonaws.com`,
          ]
        : [
            r2?.publicBaseUrl,
            r2?.accountId
              ? `https://${r2.accountId}.r2.cloudflarestorage.com/${config.bucket}`
              : undefined,
          ];
    for (const base of bases) {
      if (!base) continue;
      const prefix = `${base.replace(/\/+$/, '')}/`;
      if (!url.startsWith(prefix)) continue;
      const key = url.slice(prefix.length);
      const pattern = owner
        ? /^userdesigns\/userdesign-[a-f0-9]{24}-[0-9]+\.json$/
        : /^templates\/template-[A-Za-z0-9_-]+-[0-9]+\.json$/;
      if (!pattern.test(key))
        throw new ApiError(400, 'Invalid design storage key');
      const client = new S3Client({
        region: provider === 'r2' ? 'auto' : settings?.s3Config?.region,
        endpoint:
          provider === 'r2'
            ? `https://${r2?.accountId}.r2.cloudflarestorage.com`
            : undefined,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
      });
      const result = await client.send(
        new GetObjectCommand({ Bucket: config.bucket, Key: key }),
      );
      if (!result.Body) throw new ApiError(502, 'Design data is unavailable');
      return JSON.parse(await result.Body.transformToString());
    }
  }
  throw new ApiError(400, 'Design storage location is not configured');
};
