import { Document, Model } from 'mongoose';

export type ITemplatePage = {
  id: number;
  name: string;
  width: number;
  height: number;
  backgroundImage: string | null;
  hasContent: boolean;
  canvasData: Record<string, unknown>;
};

export type ITemplate = Document & {
  id: string; // Used by frontend (e.g., 'template-1234')
  title: string;
  description?: string;
  category: string;
  categoryId?: string; // Explicitly link to a category if needed
  canvasSize: { width: number; height: number };
  bleed: number;
  finalSize: { width: number; height: number };
  pages?: ITemplatePage[];
  isPublic: boolean;
  version: string;
  thumbnailUrl?: string; // S3 link for the thumbnail
  cloudJsonUrl?: string; // S3 link for the template JSON payload
};

export type TemplateModel = Model<ITemplate>;
