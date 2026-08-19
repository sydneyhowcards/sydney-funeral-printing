export interface ICategoryField {
  id: string;
  name: string;
  key: string;
  type: string;
  values: string[];
  required: boolean;
}

export interface ICategoryBase {
  id: string;
  name: string;
  description?: string;
  longDescription?: string;
  features?: string[];
  specifications?: {
    title: string;
    details: string;
  };
  image?: string;
  images?: string[];
  imageAlt?: string;
  url?: string;
  fields?: ICategoryField[];
  pricing?: {
    type: string;
    prices: any;
  };
  editorConfig?: {
    canvasWidth?: number;
    canvasHeight?: number;
    initialPageCount?: number;
    canAddPages?: boolean;
    canDeletePages?: boolean;
    minPages?: number;
  };
  slug?: string;
  position?: number;
}

export enum USER_ROLES {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  EDITOR = 'EDITOR',
  USER = 'USER',
}
