export type StorageProvider = 'local' | 'imgbb' | 's3' | 'r2';

export interface ISettings {
  activeStorageProvider: StorageProvider;
  imgbbConfig?: {
    apiKey?: string;
  };
  s3Config?: {
    bucket?: string;
    region?: string;
    accessKeyId?: string;
    secretAccessKey?: string;
  };
  r2Config?: {
    bucket?: string;
    accountId?: string;
    publicBaseUrl?: string;
    accessKeyId?: string;
    secretAccessKey?: string;
  };
}

/**
 * What the HTTP layer is allowed to return.
 *
 * The raw ISettings document holds live object-storage credentials, so it must
 * never leave the process. Non-secret fields (provider, bucket, region, account
 * id) round-trip as-is; secrets are reduced to a boolean plus the last 4
 * characters of the key id, which is enough for an admin to confirm *which*
 * credentials are configured without being able to read them back.
 */
export interface ISettingsPublic {
  activeStorageProvider: StorageProvider;
  imgbbConfig: {
    hasApiKey: boolean;
  };
  s3Config: {
    bucket?: string;
    region?: string;
    hasAccessKeyId: boolean;
    accessKeyIdLast4?: string;
    hasSecretAccessKey: boolean;
  };
  r2Config: {
    bucket?: string;
    accountId?: string;
    publicBaseUrl?: string;
    hasAccessKeyId: boolean;
    accessKeyIdLast4?: string;
    hasSecretAccessKey: boolean;
  };
}
