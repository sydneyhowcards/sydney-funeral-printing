import { Types } from 'mongoose';
import { ITemplatePage } from '../template/template.interface';

export interface IUserDesign {
  userId: Types.ObjectId;
  isOrderSnapshot?: boolean;
  title: string;
  category?: string;
  categoryId?: string;
  canvasSize?: {
    width: number;
    height: number;
  };
  bleed?: number;
  finalSize?: {
    width: number;
    height: number;
  };
  pages?: ITemplatePage[];
  pageCount?: number;
  thumbnailUrl?: string;
  cloudJsonUrl?: string;
  pdfUrl?: string;
  pdfOriginalName?: string;
  isPdfUpload?: boolean;
  previewUrls?: string[];
}
