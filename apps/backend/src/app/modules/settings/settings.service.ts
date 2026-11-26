import ApiError from '../../../errors/ApiError';
import { ISettings, ISettingsPublic } from './settings.interface';
import { Settings } from './settings.model';

/**
 * Raw read — INTERNAL USE ONLY.
 *
 * Returns live credentials (s3/r2 secretAccessKey, imgbb apiKey). Consumed by
 * media.service, template.service and userDesign.service to pick and configure
 * the active upload provider. Never hand this to a controller; use
 * getPublicSettings() for anything that reaches the network.
 */
const getSettings = async (): Promise<ISettings | null> => {
  let settings = await Settings.findOne();
  if (!settings) {
    // Create default settings if not exists
    settings = await Settings.create({ activeStorageProvider: 'local' });
  }
  return settings;
};

const last4 = (value?: string): string | undefined =>
  value && value.length >= 4 ? value.slice(-4) : undefined;

/**
 * Masked read for GET /api/v1/settings. See ISettingsPublic for the rationale.
 */
const getPublicSettings = async (): Promise<ISettingsPublic> => {
  const settings = await getSettings();

  return {
    activeStorageProvider: settings?.activeStorageProvider ?? 'local',
    imgbbConfig: {
      hasApiKey: Boolean(settings?.imgbbConfig?.apiKey),
    },
    s3Config: {
      bucket: settings?.s3Config?.bucket,
      region: settings?.s3Config?.region,
      hasAccessKeyId: Boolean(settings?.s3Config?.accessKeyId),
      accessKeyIdLast4: last4(settings?.s3Config?.accessKeyId),
      hasSecretAccessKey: Boolean(settings?.s3Config?.secretAccessKey),
    },
    r2Config: {
      bucket: settings?.r2Config?.bucket,
      accountId: settings?.r2Config?.accountId,
      publicBaseUrl: settings?.r2Config?.publicBaseUrl,
      hasAccessKeyId: Boolean(settings?.r2Config?.accessKeyId),
      accessKeyIdLast4: last4(settings?.r2Config?.accessKeyId),
      hasSecretAccessKey: Boolean(settings?.r2Config?.secretAccessKey),
    },
  };
};

type ConfigGroup = 'imgbbConfig' | 's3Config' | 'r2Config';

/**
 * Which fields in each config group are credentials. A blank incoming value on
 * one of these means "unchanged", not "clear it".
 */
const SECRET_FIELDS: Record<ConfigGroup, string[]> = {
  imgbbConfig: ['apiKey'],
  s3Config: ['accessKeyId', 'secretAccessKey'],
  r2Config: ['accessKeyId', 'secretAccessKey'],
};

const EDITABLE_FIELDS: Record<ConfigGroup, string[]> = {
  imgbbConfig: ['apiKey'],
  s3Config: ['bucket', 'region', 'accessKeyId', 'secretAccessKey'],
  r2Config: [
    'bucket',
    'accountId',
    'publicBaseUrl',
    'accessKeyId',
    'secretAccessKey',
  ],
};

const updateSettings = async (
  payload: Partial<ISettings>,
): Promise<ISettingsPublic> => {
  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create({ activeStorageProvider: 'local' });
  }

  // Dotted paths rather than `$set: { s3Config: {...} }`: assigning the whole
  // subdocument replaces it, so a payload carrying only `bucket` would erase
  // region and both keys.
  const updates: Record<string, unknown> = {};

  if (payload.activeStorageProvider) {
    updates.activeStorageProvider = payload.activeStorageProvider;
  }

  for (const group of Object.keys(EDITABLE_FIELDS) as ConfigGroup[]) {
    const incoming = payload[group] as Record<string, unknown> | undefined;
    if (!incoming) continue;

    for (const field of EDITABLE_FIELDS[group]) {
      const value = incoming[field];
      if (value === undefined || value === null) continue;

      const trimmed = typeof value === 'string' ? value.trim() : value;

      // The admin UI reads settings back through getPublicSettings(), so secret
      // inputs render empty and are posted back empty on every save. Treating
      // that as a value would wipe the stored credentials on the first save
      // after any unrelated change (e.g. switching provider).
      if (SECRET_FIELDS[group].includes(field) && trimmed === '') continue;

      updates[`${group}.${field}`] = trimmed;
    }
  }

  const provider =
    updates.activeStorageProvider || settings.activeStorageProvider;
  if (!['local', 'imgbb', 's3', 'r2'].includes(String(provider)))
    throw new ApiError(400, 'Invalid storage provider');
  if (provider === 'r2') {
    const value =
      updates['r2Config.publicBaseUrl'] ?? settings.r2Config?.publicBaseUrl;
    let url: URL;
    try {
      url = new URL(String(value));
    } catch {
      throw new ApiError(400, 'Configure an R2 public delivery URL');
    }
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.hostname.endsWith('.r2.cloudflarestorage.com')
    ) {
      throw new ApiError(400, 'R2 requires a public HTTPS delivery URL');
    }
    const bucket = updates['r2Config.bucket'] ?? settings.r2Config?.bucket;
    const accountId =
      updates['r2Config.accountId'] ?? settings.r2Config?.accountId;
    const accessKeyId =
      updates['r2Config.accessKeyId'] ?? settings.r2Config?.accessKeyId;
    const secretAccessKey =
      updates['r2Config.secretAccessKey'] ?? settings.r2Config?.secretAccessKey;
    if (!bucket || !accountId || !accessKeyId || !secretAccessKey) {
      throw new ApiError(400, 'R2 storage requires bucket, accountId, accessKeyId, and secretAccessKey');
    }
  } else if (provider === 's3') {
    const bucket = updates['s3Config.bucket'] ?? settings.s3Config?.bucket;
    const region = updates['s3Config.region'] ?? settings.s3Config?.region;
    const accessKeyId =
      updates['s3Config.accessKeyId'] ?? settings.s3Config?.accessKeyId;
    const secretAccessKey =
      updates['s3Config.secretAccessKey'] ?? settings.s3Config?.secretAccessKey;
    if (!bucket || !region || !accessKeyId || !secretAccessKey) {
      throw new ApiError(400, 'S3 storage requires bucket, region, accessKeyId, and secretAccessKey');
    }
  } else if (provider === 'imgbb') {
    const apiKey = updates['imgbbConfig.apiKey'] ?? settings.imgbbConfig?.apiKey;
    if (!apiKey) {
      throw new ApiError(400, 'ImgBB storage requires an API key');
    }
  }
  if (Object.keys(updates).length > 0) {
    await Settings.findOneAndUpdate(
      { _id: settings._id },
      { $set: updates },
      { new: true, runValidators: true },
    );
  }

  return getPublicSettings();
};

export const SettingsService = {
  getSettings,
  getPublicSettings,
  updateSettings,
};
