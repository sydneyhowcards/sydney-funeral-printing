export type SiteNoticeContent = {
  enabled: boolean;
  title: string;
  message: string;
  supportEmail: string;
  buttonLabel: string;
};

export const DEFAULT_SITE_NOTICE: SiteNoticeContent = {
  enabled: true,
  title: 'Website Under Development',
  message:
    'Please return in the new year (2027) or email James (james@sydneyfuneralprinting.com.au) and he will let you know when we are ready to take orders.',
  supportEmail: 'support@sydneyfuneralprinting.com.au',
  buttonLabel: 'I Understand — Continue to Website',
};
