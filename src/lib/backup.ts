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

// Scalar fields per backup table (mirrors prisma/schema.prisma). Restore
// passes rows to Prisma create(), so anything outside this list — above
// all nested relation objects like assignedTo:{create:{role:'superadmin'}}
// — must be rejected, not smuggled past validation as extra writes.
const TABLE_FIELDS: Record<string, string[]> = {
  settings: ["key", "value"],
  groups: ["id", "name", "permissions", "createdAt", "updatedAt"],
  statusLabels: ["id", "name", "type", "color", "isDefault", "showInNav", "notes", "createdAt", "updatedAt"],
  categories: ["id", "name", "type", "eulaText", "requireAcceptance", "checkinEmail", "useDefaultEula", "imageUrl", "createdAt", "updatedAt"],
  manufacturers: ["id", "name", "url", "supportUrl", "supportPhone", "supportEmail", "imageUrl", "notes", "createdAt", "updatedAt"],
  suppliers: ["id", "name", "contactName", "email", "phone", "fax", "address", "city", "state", "country", "zip", "notes", "createdAt", "updatedAt"],
  locations: ["id", "name", "parentId", "currency", "address", "city", "state", "country", "zip", "imageUrl", "createdAt", "updatedAt"],
  companies: ["id", "name", "imageUrl", "createdAt", "updatedAt"],
  departments: ["id", "name", "locationId", "managerId", "notes", "createdAt", "updatedAt"],
  depreciations: ["id", "name", "months", "floor", "createdAt", "updatedAt"],
  fieldsets: ["id", "name", "notes", "createdAt", "updatedAt"],
  customFields: ["id", "fieldsetId", "name", "element", "fieldValues", "format", "helpText", "required", "isUnique", "showInList", "encrypted", "includeInEmails", "showInRequestable", "createdAt", "updatedAt"],
  users: ["id", "username", "email", "name", "passwordHash", "role", "jobTitle", "phone", "employeeNum", "avatarUrl", "notes", "displayName", "startDate", "endDate", "vip", "remote", "autoAssignLicenses", "lastLoginAt", "twoFactorSecret", "twoFactorEnabled", "language", "darkMode", "uuid", "activated", "departmentId", "locationId", "companyId", "managerId", "deletedAt", "createdAt", "updatedAt"],
  groupUsers: ["userId", "groupId"],
  models: ["id", "name", "modelNumber", "categoryId", "manufacturerId", "fieldsetId", "depreciationId", "eolMonths", "minQty", "notes", "imageUrl", "requestable", "createdAt", "updatedAt"],
  assets: ["id", "name", "assetTag", "serial", "modelId", "statusId", "supplierId", "companyId", "locationId", "assignedToId", "assignedLocationId", "assignedAssetId", "checkoutToType", "purchaseDate", "purchaseCost", "orderNumber", "warrantyMonths", "requestable", "byod", "uuid", "imageUrl", "notes", "customFields", "lastCheckoutAt", "lastCheckinAt", "expectedCheckin", "lastAuditDate", "nextAuditDate", "deletedAt", "createdById", "createdAt", "updatedAt"],
  licenses: ["id", "name", "productKey", "categoryId", "manufacturerId", "supplierId", "companyId", "depreciationId", "seats", "purchaseDate", "purchaseCost", "expirationDate", "terminationDate", "licensedToName", "licensedToEmail", "reassignable", "maintained", "minQty", "currency", "notes", "createdAt", "updatedAt"],
  licenseSeats: ["id", "licenseId", "assetId", "assignedToId", "notes", "createdAt", "updatedAt"],
  accessories: ["id", "name", "categoryId", "manufacturerId", "supplierId", "locationId", "companyId", "modelNumber", "qty", "minQty", "purchaseDate", "purchaseCost", "currency", "orderNumber", "imageUrl", "notes", "requestable", "archived", "deletedAt", "createdAt", "updatedAt"],
  accessoryCheckouts: ["id", "accessoryId", "assignedToId", "qty", "note", "checkedOutAt", "checkedInAt", "createdById"],
  components: ["id", "name", "serial", "categoryId", "locationId", "companyId", "qty", "minQty", "purchaseDate", "purchaseCost", "currency", "orderNumber", "imageUrl", "notes", "archived", "deletedAt", "createdAt", "updatedAt"],
  componentAssets: ["id", "componentId", "assetId", "qty", "assignedAt"],
  consumables: ["id", "name", "categoryId", "manufacturerId", "supplierId", "locationId", "companyId", "modelNumber", "itemNo", "qty", "minQty", "purchaseDate", "purchaseCost", "currency", "orderNumber", "deletedAt", "imageUrl", "notes", "requestable", "createdAt", "updatedAt"],
  consumableAssignments: ["id", "consumableId", "assignedToId", "qty", "note", "createdById", "createdAt"],
  kits: ["id", "name", "categoryId", "notes", "createdAt", "updatedAt"],
  kitModels: ["id", "kitId", "modelId", "qty"],
  kitLicenses: ["id", "kitId", "licenseId", "qty"],
  kitAccessories: ["id", "kitId", "accessoryId", "qty"],
  kitConsumables: ["id", "kitId", "consumableId", "qty"],
  kitComponents: ["id", "kitId", "componentId", "qty"],
  maintenanceTypes: ["id", "name", "createdAt", "updatedAt"],
  maintenances: ["id", "assetId", "typeId", "title", "supplierId", "responsibleId", "startDate", "expectedCompletion", "completionDate", "warrantyImprovement", "url", "cost", "notes", "repeat", "createdById", "createdAt", "updatedAt"],
  acceptances: ["id", "assetId", "assignedToId", "acceptedAt", "declinedAt", "signatureName", "note", "createdAt"],
  requests: ["id", "itemType", "itemId", "itemName", "qty", "note", "startDate", "endDate", "status", "requestedById", "fulfilledById", "createdAt", "updatedAt"],
  actionLogs: ["id", "userId", "actionType", "itemType", "itemId", "itemLabel", "targetType", "targetId", "targetLabel", "note", "createdAt"],
};

// Json columns: object/array values allowed here (deep-checked), nowhere else.
const JSON_FIELDS: Record<string, Set<string>> = {
  groups: new Set(['permissions']),
  assets: new Set(['customFields']),
};

function deepForbidden(v: unknown): boolean {
  if (Array.isArray(v)) return v.some(deepForbidden);
  if (isPlainRecord(v)) {
    return Object.entries(v).some(([k, val]) => FORBIDDEN_KEYS.has(k) || deepForbidden(val));
  }
  return typeof v === 'number' && !Number.isFinite(v);
}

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
  // buildBackup always emits every table; a backup missing any of them is
  // truncated/crafted, and restore (delete-all, re-insert present) would
  // silently wipe the missing tables. Require all of them.
  for (const [key] of TABLES) {
    if (!Array.isArray(data[key])) return `Backup is missing its "${key}" table.`;
  }
  let totalRows = 0;
  for (const [key, rows] of Object.entries(data)) {
    if (!Array.isArray(rows)) return `Backup table "${key}" is not an array.`;
    totalRows += rows.length;
    if (totalRows > MAX_BACKUP_ROWS) return `Backup exceeds the ${MAX_BACKUP_ROWS}-row restore cap.`;
    const seenIds = new Set<unknown>();
    for (const row of rows) {
      if (!isPlainRecord(row)) return `Backup table "${key}" contains a non-object row.`;
      const allowed = TABLE_FIELDS[key];
      for (const [field, value] of Object.entries(row)) {
        if (FORBIDDEN_KEYS.has(field)) return `Backup table "${key}" contains a forbidden field "${field}".`;
        if (allowed && !allowed.includes(field)) {
          return `Backup table "${key}" contains unknown field "${field}".`;
        }
        if (JSON_FIELDS[key]?.has(field)) {
          if (deepForbidden(value)) {
            return `Backup table "${key}" contains a forbidden value in "${field}".`;
          }
        } else if (value !== null && typeof value === 'object') {
          // Nested relation writes / arrays are not scalar column values.
          return `Backup table "${key}" field "${field}" is not a scalar value.`;
        }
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
    const uname = (u.username as string).toLowerCase();
    const email = (u.email as string).toLowerCase();
    // Case variants and username/email cross-collisions make the
    // OR:[{username},{email}] login lookup ambiguous after restore.
    if (usernames.has(uname) || emails.has(email) || usernames.has(email) || emails.has(uname)) {
      return 'Backup contains duplicate or colliding usernames/emails.';
    }
    usernames.add(uname);
    emails.add(email);
  }
  // Anti-lockout: at least one usable superadmin must survive the restore.
  const usableAdmin = users.some((u) =>
    u.role === 'superadmin'
    && u.activated !== false
    && !u.deletedAt
    && typeof u.passwordHash === 'string'
    && /^\$2[aby]\$\d{2}\$/.test(u.passwordHash));
  if (!usableAdmin) {
    return 'Backup contains no activated superadmin with a valid password hash — restoring it would lock everyone out.';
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
    // Self-references (and departments.managerId -> users, inserted later)
    // can point at rows not yet inserted; null them on create and patch
    // them in a second pass once every table exists.
    const DEFERRED_FKS: Record<string, string[]> = {
      users: ['managerId'],
      locations: ['parentId'],
      assets: ['assignedAssetId'],
      departments: ['managerId'],
    };
    const deferred: { delegate: string; id: unknown; patch: Record<string, unknown> }[] = [];
    for (const [key, delegate] of TABLES) {
      const records = data[key] ?? [];
      for (const rec of records) {
        const defer = DEFERRED_FKS[key]?.filter((f) => rec[f] != null) ?? [];
        if (defer.length === 0) {
          await tx[delegate].create({ data: rec });
        } else {
          const patch: Record<string, unknown> = {};
          const dataRec = { ...rec };
          for (const f of defer) { patch[f] = rec[f]; dataRec[f] = null; }
          await tx[delegate].create({ data: dataRec });
          deferred.push({ delegate, id: rec.id, patch });
        }
        rows++;
      }
    }
    for (const d of deferred) {
      await tx[d.delegate].update({ where: { id: d.id }, data: d.patch });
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
