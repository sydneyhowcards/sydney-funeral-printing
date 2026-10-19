export interface IMedia {
  visibility?: 'private' | 'shared';
  url: string;
  filename: string;
  size: number;
  mimeType: string;
  provider: 'local' | 'imgbb' | 's3' | 'r2';
  uploadedBy?: string; // Optional user/admin ID
  templateId?: string; // Optional template ID to tie media to a specific design
}
