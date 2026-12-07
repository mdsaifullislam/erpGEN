export interface AdminField { key: string; label: string; type: 'text' | 'textarea' | 'checkbox' | 'select' | 'number' | 'password'; options?: string[] }
export interface AdminSection { slug: string; title: string; icon: string; description: string; fields: AdminField[] }

export const ADMIN_SECTIONS: AdminSection[] = [
  {
    slug: 'branding', title: 'Branding', icon: '🎨', description: 'Logo, Site Name',
    fields: [
      { key: 'site_name', label: 'Site Name', type: 'text' },
      { key: 'site_logo_text', label: 'Logo Text', type: 'text' },
      { key: 'company_name', label: 'Default Company Name', type: 'text' },
      { key: 'support_url', label: 'Support URL', type: 'text' },
      { key: 'dashboard_link', label: 'Dashboard Link (custom URL, blank = default)', type: 'text' },
      { key: 'single_user_mode', label: 'Enable Single User Mode', type: 'checkbox' },
      { key: 'login_text', label: 'Login Page Text', type: 'textarea' },
      { key: 'footer_text', label: 'Footer Text', type: 'text' },
      { key: 'custom_css', label: 'Custom CSS (injected into every page)', type: 'textarea' },
      { key: 'custom_header_code', label: 'Custom Header Code (HTML, end of <head>)', type: 'textarea' },
      { key: 'custom_footer_code', label: 'Custom Footer Code (HTML, end of <body>)', type: 'textarea' },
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
      { key: 'full_multiple_companies', label: 'Full Multiple Companies Support (users only see their own company)', type: 'checkbox' },
      { key: 'default_eula', label: 'Default EULA Text (used by categories with "Use Default EULA")', type: 'textarea' },
    ],
  },
  {
    slug: 'security', title: 'Security', icon: '🔒', description: 'Password restrictions, two-factor',
    fields: [
      { key: 'password_min_length', label: 'Minimum Password Length', type: 'number' },
      { key: 'password_require_uppercase', label: 'Require at least one uppercase letter', type: 'checkbox' },
      { key: 'password_require_lowercase', label: 'Require at least one lowercase letter', type: 'checkbox' },
      { key: 'password_require_numbers', label: 'Require at least one number', type: 'checkbox' },
      { key: 'password_require_symbols', label: 'Require at least one special character', type: 'checkbox' },
      { key: 'two_factor_setting', label: 'Two-Factor Authentication', type: 'select', options: ['disabled', 'optional', 'required'] },
      { key: 'remote_user_login', label: 'Enable Remote User (header) Login — proxy asserts X-Remote-User', type: 'checkbox' },
    ],
  },
  {
    slug: 'localization', title: 'Localization', icon: '🌐', description: 'Language, date display',
    fields: [
      { key: 'language', label: 'Language', type: 'select', options: ['en', 'bn', 'es', 'de', 'fr'] },
      { key: 'name_display_format', label: 'Name Display Format', type: 'select', options: ['first_last', 'last_first', 'first_initial_last'] },
      { key: 'date_format', label: 'Date Format', type: 'select', options: ['YYYY-MM-DD', 'DD/MM/YYYY', 'MM/DD/YYYY'] },
      { key: 'time_format', label: 'Time Format', type: 'select', options: ['HH:mm', 'hh:mm A'] },
      { key: 'digit_format', label: 'Digit Format', type: 'select', options: ['en-US', 'de-DE'] },
      { key: 'week_start', label: 'Week Starts On', type: 'select', options: ['monday', 'sunday'] },
    ],
  },
  {
    slug: 'notifications', title: 'Notifications', icon: '✉️', description: 'Email alerts, SMTP server & webhook',
    fields: [
      { key: 'alert_email', label: 'Alert Email', type: 'text' },
      { key: 'admin_cc_email', label: 'Admin CC Email', type: 'text' },
      { key: 'admin_cc_mode', label: 'CC the admin email', type: 'select', options: ['always', 'acceptance'] },
      { key: 'inventory_alert_threshold', label: 'Inventory Alert Threshold (qty at/below = low stock)', type: 'number' },
      { key: 'expiring_alert_days', label: 'Expiring Alert Threshold (days)', type: 'number' },
      { key: 'due_checkin_warning_days', label: 'Due for Checkin Warning (days)', type: 'number' },
      { key: 'audit_warning_days', label: 'Audit Warning (days)', type: 'number' },
      { key: 'checkout_notification', label: 'Email on checkout', type: 'checkbox' },
      { key: 'checkin_notification', label: 'Email on checkin', type: 'checkbox' },
      { key: 'audit_notification', label: 'Email on audit', type: 'checkbox' },
      { key: 'low_stock_notification', label: 'Low stock alerts', type: 'checkbox' },
      { key: 'smtp_host', label: 'SMTP Host (or set SMTP_HOST env var)', type: 'text' },
      { key: 'smtp_port', label: 'SMTP Port', type: 'number' },
      { key: 'smtp_user', label: 'SMTP Username', type: 'text' },
      { key: 'smtp_pass', label: 'SMTP Password', type: 'password' },
      { key: 'smtp_from', label: 'SMTP From Address', type: 'text' },
      { key: 'smtp_secure', label: 'SMTP uses TLS (port 465)', type: 'checkbox' },
      { key: 'webhook_url', label: 'Webhook URL (Slack-compatible, fired on checkout/checkin/accept/decline)', type: 'text' },
      { key: 'webhook_enabled', label: 'Enable webhook', type: 'checkbox' },
    ],
  },
  {
    slug: 'asset-tags', title: 'Asset Tags', icon: '🏷️', description: 'Incrementing and prefixes',
    fields: [
      { key: 'asset_tag_prefix', label: 'Asset Tag Prefix', type: 'text' },
      { key: 'asset_tag_start', label: 'Next Asset Tag Number', type: 'number' },
      { key: 'zerofill_count', label: 'Zerofill Count (pad number with leading zeros, 0 = off)', type: 'number' },
      { key: 'auto_increment_asset_tags', label: 'Auto-increment asset tags', type: 'checkbox' },
    ],
  },
  {
    slug: 'ldap', title: 'LDAP & Active Directory', icon: '🗂️', description: 'Directory login & field mapping',
    fields: [
      { key: 'ldap_enabled', label: 'Enable LDAP login (local login remains as fallback)', type: 'checkbox' },
      { key: 'ldap_server', label: 'LDAP Server (hostname)', type: 'text' },
      { key: 'ldap_port', label: 'Port', type: 'number' },
      { key: 'ldap_base_dn', label: 'Base DN', type: 'text' },
      { key: 'ldap_bind_dn', label: 'Bind DN (service account)', type: 'text' },
      { key: 'ldap_bind_pw', label: 'Bind Password', type: 'password' },
      { key: 'ldap_filter', label: 'Extra LDAP Filter (optional, ANDed with username filter)', type: 'text' },
      { key: 'ldap_username_field', label: 'Username Field', type: 'text' },
      { key: 'ldap_firstname_field', label: 'First Name Field', type: 'text' },
      { key: 'ldap_lastname_field', label: 'Last Name Field', type: 'text' },
      { key: 'ldap_email_field', label: 'Email Field', type: 'text' },
      { key: 'ldap_empno_field', label: 'Employee Number Field', type: 'text' },
      { key: 'ldap_title_field', label: 'Job Title Field', type: 'text' },
      { key: 'ldap_phone_field', label: 'Phone Field', type: 'text' },
      { key: 'ldap_location_field', label: 'Location Field (stored in notes on sync)', type: 'text' },
      { key: 'ldap_dept_field', label: 'Department Field (stored in notes on sync)', type: 'text' },
      { key: 'ldap_company_field', label: 'Company Field (stored in notes on sync)', type: 'text' },
      { key: 'ldap_manager_field', label: 'Manager Field (stored in notes on sync)', type: 'text' },
    ],
  },
  {
    slug: 'saml', title: 'SAML', icon: '🔐', description: 'Single sign-on (settings)',
    fields: [
      { key: 'saml_enabled', label: 'Enable SAML (requires IdP integration to activate)', type: 'checkbox' },
      { key: 'saml_idp_metadata_url', label: 'IdP Metadata URL', type: 'text' },
      { key: 'saml_idp_metadata_xml', label: 'IdP Metadata XML', type: 'textarea' },
      { key: 'saml_attr_username', label: 'Username Attribute Mapping', type: 'text' },
      { key: 'saml_force_login', label: 'Force SAML Login', type: 'checkbox' },
      { key: 'saml_slo', label: 'Single Logout (SLO)', type: 'checkbox' },
      { key: 'saml_autocreate', label: 'Auto-create Users on Login', type: 'checkbox' },
      { key: 'saml_custom_settings', label: 'Custom Settings (JSON)', type: 'textarea' },
    ],
  },
  {
    slug: 'google', title: 'Google Workspace', icon: '🔎', description: 'Google sign-in (settings)',
    fields: [
      { key: 'google_login_enabled', label: 'Enable Google Workspace Login (requires OAuth integration to activate)', type: 'checkbox' },
      { key: 'google_client_id', label: 'Client ID', type: 'text' },
      { key: 'google_client_secret', label: 'Client Secret', type: 'password' },
      { key: 'google_no_autoprovision', label: 'Do NOT auto-provision users', type: 'checkbox' },
      { key: 'google_username_must_match_email', label: 'Username must match Google email', type: 'checkbox' },
    ],
  },
  {
    slug: 'adapters', title: 'Sync Adapters (BETA)', icon: '🔄', description: 'MDM/RMM integrations (config storage)',
    fields: [
      { key: 'sync_adapters', label: 'Adapter Configuration (JSON: { "intune": { "enabled": true, "clientId": "…" } })', type: 'textarea' },
    ],
  },
];

export function getAdminSection(slug: string) {
  return ADMIN_SECTIONS.find((s) => s.slug === slug);
}
