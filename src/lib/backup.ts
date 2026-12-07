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

export function isBackupFile(v: unknown): v is BackupFile {
  if (!v || typeof v !== 'object') return false;
  const b = v as BackupFile;
  return typeof b.data === 'object' && b.data !== null && Array.isArray(b.data.users) && Array.isArray(b.data.assets);
}

/** Replace ALL data with the backup's contents, in one transaction. Logs everyone out afterwards (caller destroys the session). */
export async function restoreBackup(backup: BackupFile): Promise<{ tables: number; rows: number }> {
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
