export interface AdminField { key: string; label: string; type: 'text' | 'textarea' | 'checkbox' | 'select' | 'number'; options?: string[] }
export interface AdminSection { slug: string; title: string; icon: string; description: string; fields: AdminField[] }

export const ADMIN_SECTIONS: AdminSection[] = [
  {
    slug: 'branding', title: 'Branding', icon: '🎨', description: 'Logo, Site Name',
    fields: [
      { key: 'site_name', label: 'Site Name', type: 'text' },
      { key: 'site_logo_text', label: 'Logo Text', type: 'text' },
      { key: 'company_name', label: 'Default Company Name', type: 'text' },
      { key: 'login_text', label: 'Login Page Text', type: 'textarea' },
      { key: 'footer_text', label: 'Footer Text', type: 'text' },
    ],
  },
  {
    slug: 'general', title: 'General Settings', icon: '⚙️', description: 'Per-page, currency, audit interval',
    fields: [
      { key: 'per_page', label: 'Items Per Page', type: 'number' },
      { key: 'currency', label: 'Currency', type: 'text' },
      { key: 'audit_interval_months', label: 'Audit Interval (months)', type: 'number' },
      { key: 'low_stock_threshold', label: 'Low Stock Threshold', type: 'number' },
      { key: 'require_signature', label: 'Require signature on acceptance', type: 'checkbox' },
    ],
  },
  {
    slug: 'security', title: 'Security', icon: '🔒', description: 'Password restrictions',
    fields: [
      { key: 'password_min_length', label: 'Minimum Password Length', type: 'number' },
    ],
  },
  {
    slug: 'localization', title: 'Localization', icon: '🌐', description: 'Language, date display',
    fields: [
      { key: 'language', label: 'Language', type: 'select', options: ['en', 'bn', 'es', 'de', 'fr'] },
      { key: 'date_format', label: 'Date Format', type: 'select', options: ['YYYY-MM-DD', 'DD/MM/YYYY', 'MM/DD/YYYY'] },
      { key: 'time_format', label: 'Time Format', type: 'select', options: ['HH:mm', 'hh:mm A'] },
    ],
  },
  {
    slug: 'notifications', title: 'Notifications', icon: '✉️', description: 'Email alerts & audit settings',
    fields: [
      { key: 'alert_email', label: 'Alert Email', type: 'text' },
      { key: 'checkout_notification', label: 'Email on checkout', type: 'checkbox' },
      { key: 'checkin_notification', label: 'Email on checkin', type: 'checkbox' },
      { key: 'audit_notification', label: 'Email on audit', type: 'checkbox' },
      { key: 'low_stock_notification', label: 'Low stock alerts', type: 'checkbox' },
    ],
  },
  {
    slug: 'asset-tags', title: 'Asset Tags', icon: '🏷️', description: 'Incrementing and prefixes',
    fields: [
      { key: 'asset_tag_prefix', label: 'Asset Tag Prefix', type: 'text' },
      { key: 'asset_tag_start', label: 'Next Asset Tag Number', type: 'number' },
      { key: 'auto_increment_asset_tags', label: 'Auto-increment asset tags', type: 'checkbox' },
    ],
  },
  {
    slug: 'labels', title: 'Labels', icon: '🖨️', description: 'Barcodes & label settings',
    fields: [
      { key: 'label_size', label: 'Label Size', type: 'select', options: ['standard', 'small', 'large'] },
      { key: 'label_show_name', label: 'Show asset name', type: 'checkbox' },
      { key: 'label_show_tag', label: 'Show asset tag + barcode', type: 'checkbox' },
      { key: 'label_show_serial', label: 'Show serial', type: 'checkbox' },
      { key: 'label_show_model', label: 'Show model', type: 'checkbox' },
      { key: 'label_show_company', label: 'Show company', type: 'checkbox' },
    ],
  },
];

export function getAdminSection(slug: string) {
  return ADMIN_SECTIONS.find((s) => s.slug === slug);
}
