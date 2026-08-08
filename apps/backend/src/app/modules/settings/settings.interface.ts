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
    accessKeyId?: string;
    secretAccessKey?: string;
  };
}
