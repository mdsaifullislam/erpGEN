import { prisma } from './prisma';

/**
 * Full-database JSON backup / restore (Snipe-IT Admin → Backups).
 * The backup contains every business table (including password hashes, so a
 * restore keeps logins working — treat backup files as secrets). Binary
 * uploads, API tokens, password-reset tokens, login attempts and stored
 * backups themselves are NOT included.
 */

// [backupKey, prisma delegate] in dependency-safe INSERT order.
const TABLES: [string, string][] = [
  ['settings', 'setting'],
  ['groups', 'group'],
  ['statusLabels', 'statusLabel'],
  ['categories', 'category'],
  ['manufacturers', 'manufacturer'],
  ['suppliers', 'supplier'],
  ['locations', 'location'],
  ['companies', 'company'],
  ['departments', 'department'],
  ['depreciations', 'depreciation'],
  ['fieldsets', 'fieldset'],
  ['customFields', 'customField'],
  ['users', 'user'],
  ['groupUsers', 'groupUser'],
  ['models', 'assetModel'],
  ['assets', 'asset'],
  ['licenses', 'license'],
  ['licenseSeats', 'licenseSeat'],
  ['accessories', 'accessory'],
  ['accessoryCheckouts', 'accessoryCheckout'],
  ['components', 'component'],
  ['componentAssets', 'componentAsset'],
  ['consumables', 'consumable'],
  ['consumableAssignments', 'consumableAssignment'],
  ['kits', 'kit'],
  ['kitModels', 'kitModel'],
  ['kitLicenses', 'kitLicense'],
  ['kitAccessories', 'kitAccessory'],
  ['kitConsumables', 'kitConsumable'],
  ['kitComponents', 'kitComponent'],
  ['maintenanceTypes', 'maintenanceType'],
  ['maintenances', 'maintenance'],
  ['acceptances', 'checkoutAcceptance'],
  ['requests', 'assetRequest'],
  ['actionLogs', 'actionLog'],
];

export interface BackupFile {
  exportedAt: string;
  app: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Record<string, any[]>;
}

export async function buildBackup(): Promise<BackupFile> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: Record<string, any[]> = {};
  for (const [key, delegate] of TABLES) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    data[key] = await (prisma as any)[delegate].findMany();
  }
  return { exportedAt: new Date().toISOString(), app: 'erpGEN Asset Management', data };
}

/** Hard caps so a hostile/corrupt upload cannot exhaust memory or the restore transaction. */
export const MAX_BACKUP_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_BACKUP_ROWS = 200_000;

const KNOWN_TABLES = new Set(TABLES.map(([key]) => key));
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

/**
 * Structural validation of a backup before anything is deleted. Returns an
 * error message, or null when the file is a plausible erpGEN backup.
 * Restore replaces ALL data, so this is deliberately strict: known tables
 * only, plain-object rows, no prototype-polluting keys, row cap, and at
 * least one restorable user (an empty user table would lock everyone out).
 */
export function validateBackup(v: unknown): string | null {
  if (!isPlainRecord(v)) return 'Backup is not a JSON object.';
  if (v.app !== 'erpGEN Asset Management') return 'Backup was not produced by erpGEN.';
  if (typeof v.exportedAt !== 'string' || Number.isNaN(Date.parse(v.exportedAt))) {
    return 'Backup has no valid exportedAt timestamp.';
  }
  if (!isPlainRecord(v.data)) return 'Backup has no data object.';
  const data = v.data as Record<string, unknown>;
  for (const key of Object.keys(data)) {
    if (!KNOWN_TABLES.has(key)) return `Backup contains unknown table "${key}".`;
  }
  if (!Array.isArray(data.users) || !Array.isArray(data.assets)) {
    return 'Backup is missing its users/assets tables.';
  }
  let totalRows = 0;
  for (const [key, rows] of Object.entries(data)) {
    if (!Array.isArray(rows)) return `Backup table "${key}" is not an array.`;
    totalRows += rows.length;
    if (totalRows > MAX_BACKUP_ROWS) return `Backup exceeds the ${MAX_BACKUP_ROWS}-row restore cap.`;
    const seenIds = new Set<unknown>();
    for (const row of rows) {
      if (!isPlainRecord(row)) return `Backup table "${key}" contains a non-object row.`;
      for (const [field, value] of Object.entries(row)) {
        if (FORBIDDEN_KEYS.has(field)) return `Backup table "${key}" contains a forbidden field "${field}".`;
        if (typeof value === 'number' && !Number.isFinite(value)) {
          return `Backup table "${key}" contains a non-finite number.`;
        }
      }
      if ('id' in row) {
        if (seenIds.has(row.id)) return `Backup table "${key}" contains duplicate id ${String(row.id)}.`;
        seenIds.add(row.id);
      }
    }
  }
  const users = data.users as Record<string, unknown>[];
  if (users.length === 0) return 'Backup contains no users — restoring it would lock everyone out.';
  const usernames = new Set<string>();
  const emails = new Set<string>();
  for (const u of users) {
    for (const field of ['username', 'email', 'name', 'passwordHash'] as const) {
      if (typeof u[field] !== 'string' || !(u[field] as string).trim()) {
        return `Backup user is missing a valid ${field}.`;
      }
    }
    if (u.role !== undefined && !['superadmin', 'admin', 'user'].includes(u.role as string)) {
      return `Backup user "${String(u.username)}" has an unknown role.`;
    }
    if (usernames.has(u.username as string) || emails.has(u.email as string)) {
      return 'Backup contains duplicate usernames/emails.';
    }
    usernames.add(u.username as string);
    emails.add(u.email as string);
  }
  return null;
}

export function isBackupFile(v: unknown): v is BackupFile {
  return validateBackup(v) === null;
}

/** Replace ALL data with the backup's contents, in one transaction. Logs everyone out afterwards (caller destroys the session). */
export async function restoreBackup(backup: BackupFile): Promise<{ tables: number; rows: number }> {
  // Defence in depth: never start deleting on an unvalidated file, even if a
  // caller forgot to check isBackupFile first.
  const invalid = validateBackup(backup);
  if (invalid) throw new Error(`Invalid backup: ${invalid}`);
  const data = backup.data;
  let rows = 0;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await prisma.$transaction(async (tx: any) => {
    // Binary uploads and tokens are not part of the backup; clear them so FK deletes succeed.
    await tx.uploadedFile.deleteMany();
    await tx.apiToken.deleteMany();
    await tx.passwordReset.deleteMany();
    // delete children first (reverse insert order)
    for (const [, delegate] of [...TABLES].reverse()) {
      await tx[delegate].deleteMany();
    }
    for (const [key, delegate] of TABLES) {
      const records = data[key] ?? [];
      for (const rec of records) {
        await tx[delegate].create({ data: rec });
        rows++;
      }
    }
  }, { timeout: 120000 });
  // Restored rows carry explicit ids — resync the serial sequences so new rows don't collide.
  const serialTables = [
    'User', 'Group', 'StatusLabel', 'Category', 'Manufacturer', 'Supplier', 'Location', 'Company',
    'Department', 'Depreciation', 'Fieldset', 'CustomField', 'AssetModel', 'Asset', 'License',
    'LicenseSeat', 'Accessory', 'AccessoryCheckout', 'Component', 'ComponentAsset', 'Consumable',
    'ConsumableAssignment', 'Kit', 'KitModel', 'KitLicense', 'KitAccessory', 'KitConsumable',
    'KitComponent', 'MaintenanceType', 'Maintenance', 'CheckoutAcceptance', 'AssetRequest', 'ActionLog',
  ];
  for (const t of serialTables) {
    await prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('"${t}"', 'id'), COALESCE((SELECT MAX("id") FROM "${t}"), 0) + 1, false)`,
    ).catch(() => undefined);
  }
  return { tables: TABLES.length, rows };
}
