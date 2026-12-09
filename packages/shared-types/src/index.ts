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
  paperDescription?: string;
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

export const ROLE_GROUPS = {
  administrators: [USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN],
  designers: [USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.EDITOR],
  accounts: [USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.EDITOR, USER_ROLES.USER],
};

export const canAccessAdminPath = (role: string, pathname: string): boolean => {
  if (ROLE_GROUPS.administrators.some(item => item === role)) return true;
  if (role !== USER_ROLES.EDITOR) return false;
  return ['/admin/add-design', '/admin/admin-editor', '/admin/admin-editor-v2', '/admin/gallery'].some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`));
};

export * from "./artwork-content";
export * from "./australia";
export * from "./site-notice";
export * from "./text-suggestions";
export * from "./postage-notice";
