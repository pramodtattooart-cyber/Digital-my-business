export const PRIMARY_DOMAIN = 'proshahouse.com';
export const PRIMARY_SITE_URL = 'https://proshahouse.com';

export const AUTHORIZED_CUSTOM_DOMAINS = [
  'proshahouse.com',
  'www.proshahouse.com',
] as const;

export function getSiteUrl(): string {
  return process.env.NEXT_PUBLIC_BASE_URL || PRIMARY_SITE_URL;
}
