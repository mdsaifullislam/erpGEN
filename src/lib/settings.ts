import { prisma } from './prisma';

/**
 * Setting keys whose values are credentials/secrets. Non-superadmins must never
 * receive these values in page HTML; the settings form renders them blank
 * ("unchanged if left blank") and saveSettingsAction treats a blank submission
 * as no-change. All of these are also superadmin-only-to-change.
 */
export const SECRET_SETTING_KEYS = new Set([
  'ldap_bind_pw', 'google_client_secret', 'smtp_pass', 'sync_adapters', 'saml_custom_settings',
]);
export const isSecretSettingKey = (key: string) => SECRET_SETTING_KEYS.has(key);

export const DEFAULT_SETTINGS: Record<string, string> = {
  site_name: 'erpGEN Asset Management',
  site_logo_text: 'erpGEN',
  company_name: 'Potaka IT',
  alert_email: 'admin@erpgen.local',
  low_stock_threshold: '3',
  asset_tag_prefix: 'AST-',
  asset_tag_start: '1001',
  auto_increment_asset_tags: '1',
  label_size: 'standard',
  label_width_mm: '',
  label_height_mm: '',
  label_show_name: '1',
  label_show_tag: '1',
  label_show_serial: '1',
  label_show_model: '1',
  label_show_company: '1',
  date_format: 'YYYY-MM-DD',
  time_format: 'HH:mm',
  language: 'en',
  currency: 'USD',
  per_page: '20',
  audit_interval_months: '12',
  require_signature: '1',
  login_text: '',
  footer_text: 'erpGEN Asset Management — powered by Next.js + PostgreSQL',
  password_min_length: '8',
  password_require_uppercase: '0',
  password_require_lowercase: '0',
  password_require_numbers: '0',
  password_require_symbols: '0',
  two_factor_setting: 'optional', // disabled | optional | required
  remote_user_login: '0',
  // Notification thresholds (Snipe-IT Admin → Notifications)
  inventory_alert_threshold: '3',
  expiring_alert_days: '30',
  due_checkin_warning_days: '14',
  audit_warning_days: '30',
  admin_cc_email: '',
  admin_cc_mode: 'acceptance', // always | acceptance (only when acceptance is required)
  default_eula: '',
  // Localization extras
  name_display_format: 'first_last', // first_last | last_first | first_initial_last
  digit_format: 'en-US', // en-US = 1,234.56 | de-DE = 1.234,56
  week_start: 'monday',
  // Multi-company
  full_multiple_companies: '0',
  // Asset tags extras
  zerofill_count: '0',
  // Branding extras
  support_url: '',
  custom_css: '',
  custom_header_code: '',
  custom_footer_code: '',
  site_logo_file_id: '',
  favicon_file_id: '',
  single_user_mode: '0',
  dashboard_link: '',
  // LDAP (login path is feature-flagged OFF by default)
  ldap_enabled: '0',
  ldap_server: '',
  ldap_port: '389',
  ldap_base_dn: '',
  ldap_bind_dn: '',
  ldap_bind_pw: '',
  ldap_filter: '',
  ldap_username_field: 'sAMAccountName',
  ldap_firstname_field: 'givenName',
  ldap_lastname_field: 'sn',
  ldap_email_field: 'mail',
  ldap_empno_field: 'employeeNumber',
  ldap_title_field: 'title',
  ldap_phone_field: 'telephoneNumber',
  ldap_location_field: 'physicalDeliveryOfficeName',
  ldap_dept_field: 'department',
  ldap_company_field: 'company',
  ldap_manager_field: 'manager',
  // SAML (settings only — requires an IdP integration to activate)
  saml_enabled: '0',
  saml_idp_metadata_url: '',
  saml_idp_metadata_xml: '',
  saml_attr_username: 'email',
  saml_force_login: '0',
  saml_slo: '0',
  saml_autocreate: '0',
  saml_custom_settings: '',
  // Google Workspace sign-in (settings only)
  google_login_enabled: '0',
  google_client_id: '',
  google_client_secret: '',
  google_no_autoprovision: '0',
  google_username_must_match_email: '1',
  // OAuth clients note + sync adapters config
  sync_adapters: '{}',
  checkout_notification: '1',
  checkin_notification: '1',
  audit_notification: '1',
  low_stock_notification: '1',
  smtp_host: '',
  smtp_port: '587',
  smtp_user: '',
  smtp_pass: '',
  smtp_from: '',
  smtp_secure: '0',
  webhook_url: '',
  webhook_enabled: '0',
};

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await prisma.setting.findMany();
  const out = { ...DEFAULT_SETTINGS };
  for (const r of rows) out[r.key] = r.value ?? '';
  return out;
}

export async function getSetting(key: string): Promise<string> {
  const row = await prisma.setting.findUnique({ where: { key } });
  return row?.value ?? DEFAULT_SETTINGS[key] ?? '';
}

export async function setSetting(key: string, value: string) {
  await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

export async function nextAssetTag(): Promise<string> {
  const s = await getSettings();
  const prefix = s.asset_tag_prefix ?? 'AST-';
  if (s.auto_increment_asset_tags !== '1') return `${prefix}${Date.now()}`;
  const last = await prisma.asset.findFirst({ orderBy: { id: 'desc' }, select: { assetTag: true } });
  let next = parseInt(s.asset_tag_start || '1001', 10);
  if (last?.assetTag?.startsWith(prefix)) {
    const n = parseInt(last.assetTag.slice(prefix.length), 10);
    if (!Number.isNaN(n) && n >= next) next = n + 1;
  }
  const zerofill = parseInt(s.zerofill_count || '0', 10);
  const num = zerofill > 0 ? String(next).padStart(zerofill, '0') : String(next);
  return `${prefix}${num}`;
}

/** Validate a NEW password against the Security settings policy. Returns an error message or null. */
export function passwordPolicyError(password: string, settings: Record<string, string>): string | null {
  const min = parseInt(settings.password_min_length || '8', 10) || 8;
  if (password.length < min) return `Password must be at least ${min} characters long.`;
  if (settings.password_require_uppercase === '1' && !/[A-Z]/.test(password)) return 'Password must contain at least one uppercase letter.';
  if (settings.password_require_lowercase === '1' && !/[a-z]/.test(password)) return 'Password must contain at least one lowercase letter.';
  if (settings.password_require_numbers === '1' && !/[0-9]/.test(password)) return 'Password must contain at least one number.';
  if (settings.password_require_symbols === '1' && !/[^A-Za-z0-9]/.test(password)) return 'Password must contain at least one special character.';
  return null;
}
