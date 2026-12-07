import { prisma } from './prisma';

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
  return `${prefix}${next}`;
}
