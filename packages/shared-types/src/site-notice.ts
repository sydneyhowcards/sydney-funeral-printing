export type SiteNoticeContent = {
  enabled: boolean;
  title: string;
  message: string;
  supportEmail: string;
  buttonLabel: string;
};

export const DEFAULT_SITE_NOTICE: SiteNoticeContent = {
  enabled: true,
  title: 'Website Currently Under Development',
  message:
    'Welcome to Sydney Funeral Printing. Our new online stationery and printing platform is currently under active development. While you may explore our catalogue and products, please note that features and ordering options are currently being updated and finalised.',
  supportEmail: 'support@sydneyfuneralprinting.com.au',
  buttonLabel: 'I Understand — Continue to Website',
};
