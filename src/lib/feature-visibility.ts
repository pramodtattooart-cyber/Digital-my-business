export interface FeatureVisibilityConfig {
  sidebar?: Record<string, boolean>;
  homeSections?: Record<string, boolean>;
}

export interface FeatureToggleItem {
  key: string;
  label: string;
  description: string;
  lockedOn?: boolean;
}

export const SIDEBAR_FEATURE_LIST: FeatureToggleItem[] = [
  { key: 'Bill Book', label: 'Bill Book', description: 'Billing, GST & invoices' },
  { key: 'My Catalogue', label: 'Live Shop Website', description: 'Public storefront & online catalogue' },
  { key: 'Catalog', label: 'Catalog Manage', description: 'Add/edit products & services' },
  { key: 'Booking', label: 'My Outgoing Booking', description: 'Outgoing bookings tracker' },
  { key: 'Finance', label: 'Finance', description: 'Income, expenses & cashbook' },
  { key: 'My Wallet', label: 'Wallet', description: 'Business wallet & balance' },
  { key: 'Client Book', label: 'Clients', description: 'Customer directory & CRM' },
  { key: 'Service Book', label: 'Services', description: 'Service packages & rates' },
  { key: 'Chat', label: 'Chat', description: 'Customer messages & inbox' },
  { key: 'Digital Album', label: 'Digital Album', description: 'Photo albums & portfolios' },
  { key: 'Special Design AI Agent', label: 'Special Design AI Agent', description: 'Always ON in sidebar for quick AI access', lockedOn: true },
  { key: 'Home', label: 'Overview (Home Hub)', description: 'Main dashboard hub' },
  { key: 'Appointments', label: 'All Bookings', description: 'Appointments & schedule' },
  { key: 'Daily Report', label: 'Reports', description: 'Daily sales & analytics' },
  { key: 'Purchase Register', label: 'Purchases', description: 'Supplier bills & stock buys' },
  { key: 'Staff Management', label: 'My Staff', description: 'Team & operator management' },
  { key: 'Multi Social Media Post', label: 'Social', description: 'Social media post hub' },
  { key: 'Promotion Hub', label: 'Ads & Promos', description: 'Campaigns & offers' },
  { key: 'AI Design Studio', label: 'AI Design', description: 'Posters & creatives studio' },
  { key: 'Settings', label: 'Profile Settings', description: 'Always ON so you can manage settings', lockedOn: true },
  { key: 'Profile', label: 'Change Password', description: 'Account password & security' },
  { key: 'PRO version', label: 'Upgrade Plan', description: 'Membership & plan upgrades' },
  { key: 'Business Hub', label: 'All Modules', description: 'Full modules directory' },
];

export const LIVE_SHOP_SECTION_LIST: FeatureToggleItem[] = [
  { key: 'posterBanner', label: 'Top Banner Posters', description: 'Auto-sliding cover banner on top' },
  { key: 'shareAndQrBar', label: 'Big Share & QR Buttons', description: 'Bold Share Website & QR Code buttons' },
  { key: 'dhamakaOffers', label: 'Dhamaka Offers Slider', description: 'Special offers slider strip' },
  { key: 'promoVideos', label: 'YouTube Promo Videos', description: 'Imported YouTube channel & video slider' },
  { key: 'artistsStrip', label: 'Our Artists & Creators', description: 'Artist photo cards & portfolio filter' },
  { key: 'catalogueItems', label: 'Categories & Catalogue Items', description: '3D category strips & product/service cards' },
  { key: 'googleGallery', label: 'Google Imported Photos', description: 'Verified Google Business photo gallery' },
  { key: 'googleMapFooter', label: 'Google Map & Customer Reviews', description: 'Map, address, rating & customer reviews footer' },
];

export function isSidebarFeatureVisible(
  config: FeatureVisibilityConfig | undefined | null,
  target: string
): boolean {
  if (target === 'Settings' || target === 'Special Design AI Agent') return true;
  if (!config?.sidebar) return true;
  return config.sidebar[target] !== false;
}

export function isLiveShopSectionVisible(
  config: FeatureVisibilityConfig | undefined | null,
  sectionKey: string
): boolean {
  if (!config?.homeSections) return true;
  return config.homeSections[sectionKey] !== false;
}
