'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { requirePermission, destroySession, getCurrentUser } from '../auth';
import { setSetting } from '../settings';
import { storeFile } from '../files';
import { logAction } from '../log';
import { buildBackup, restoreBackup, isBackupFile, type BackupFile } from '../backup';

/* ---------------- Backups ---------------- */

export async function createStoredBackupAction() {
  const user = await requirePermission('admin');
  const backup = await buildBackup();
  const json = JSON.stringify(backup);
  const rec = await prisma.backupRecord.create({
    data: {
      name: `erpgen-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`,
      size: Buffer.byteLength(json),
      data: backup as never,
      createdById: user.id,
    },
  });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'Backup', itemId: rec.id, itemLabel: rec.name });
  revalidatePath('/admin/backups');
  redirect('/admin/backups?created=1');
}

export async function deleteStoredBackupAction(id: number) {
  const user = await requirePermission('admin');
  // Aligned with download/restore: deleting every stored backup is recovery sabotage.
  if (user.role !== 'superadmin') throw new Error('Only a superadmin can delete a stored backup.');
  const rec = await prisma.backupRecord.findUnique({ where: { id } });
  await prisma.backupRecord.delete({ where: { id } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'Backup', itemId: id, itemLabel: rec?.name });
  revalidatePath('/admin/backups');
  redirect('/admin/backups');
}

export async function restoreStoredBackupAction(id: number) {
  const user = await requirePermission('admin');
  if (user.role !== 'superadmin') throw new Error('Only a superadmin can restore a backup.');
  const rec = await prisma.backupRecord.findUnique({ where: { id } });
  if (!rec || !isBackupFile(rec.data)) throw new Error('That backup record is not a valid backup file.');
  await logAction({ userId: user.id, actionType: 'restore', itemType: 'Backup', itemId: id, itemLabel: rec.name, note: 'Backup restore started' });
  await restoreBackup(rec.data as BackupFile);
  await destroySession();
  redirect('/login?restored=1');
}

export async function restoreUploadedBackupAction(formData: FormData) {
  const user = await requirePermission('admin');
  if (user.role !== 'superadmin') throw new Error('Only a superadmin can restore a backup.');
  const file = formData.get('backupFile');
  if (!(file instanceof File) || file.size === 0) redirect('/admin/backups?error=missing');
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file!.text());
  } catch {
    redirect('/admin/backups?error=invalid');
  }
  if (!isBackupFile(parsed)) redirect('/admin/backups?error=invalid');
  await restoreBackup(parsed as BackupFile);
  await destroySession();
  redirect('/login?restored=1');
}

/* ---------------- Purge deleted records ---------------- */

export async function purgeDeletedAction(formData: FormData) {
  const user = await requirePermission('admin');
  if (user.role !== 'superadmin') throw new Error('Only a superadmin can purge deleted records.');
  if (String(formData.get('confirm') ?? '') !== 'PURGE') {
    redirect('/admin/purge?error=confirm');
  }
  const counts: Record<string, number> = {};
  const purge = async (label: string, fn: () => Promise<{ count: number }>) => {
    counts[label] = (await fn()).count;
  };
  await purge('assets', () => prisma.asset.deleteMany({ where: { deletedAt: { not: null } } }));
  await purge('users', () => prisma.user.deleteMany({ where: { deletedAt: { not: null } } }));
  await purge('accessories', () => prisma.accessory.deleteMany({ where: { deletedAt: { not: null } } }));
  await purge('components', () => prisma.component.deleteMany({ where: { deletedAt: { not: null } } }));
  await purge('consumables', () => prisma.consumable.deleteMany({ where: { deletedAt: { not: null } } }));
  const summary = Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(', ');
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'Purge', itemLabel: 'Purge deleted records', note: summary });
  redirect(`/admin/purge?done=${encodeURIComponent(summary)}`);
}

/* ---------------- Notification thresholds ---------------- */

export async function updateExistingAuditDatesAction() {
  const user = await requirePermission('admin');
  const { getSettings } = await import('../settings');
  const { addMonths } = await import('../utils');
  const s = await getSettings();
  const interval = parseInt(s.audit_interval_months || '12', 10) || 12;
  const assets = await prisma.asset.findMany({ where: { deletedAt: null, lastAuditDate: { not: null } }, select: { id: true, lastAuditDate: true } });
  for (const a of assets) {
    await prisma.asset.update({ where: { id: a.id }, data: { nextAuditDate: addMonths(a.lastAuditDate as Date, interval) } });
  }
  await logAction({ userId: user.id, actionType: 'update', itemType: 'Asset', itemLabel: 'Bulk next-audit dates', note: `Recalculated from ${interval}-month interval (${assets.length} assets)` });
  redirect('/admin/notifications?saved=1&auditUpdated=1');
}

/** Branding uploads: store a logo / favicon file and point the setting at it. */
export async function uploadBrandingFileAction(kind: 'logo' | 'favicon', formData: FormData) {
  const user = await requirePermission('settings.manage');
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) redirect('/admin/branding');
  const saved = await storeFile(file, { uploadedById: user.id });
  await setSetting(kind === 'logo' ? 'site_logo_file_id' : 'favicon_file_id', String(saved.id));
  revalidatePath('/admin/branding');
  redirect('/admin/branding');
}

/** Toggle the signed-in user's dark-mode preference. */
export async function toggleDarkModeAction() {
  const me = await getCurrentUser();
  if (!me) return;
  const fresh = await prisma.user.findUnique({ where: { id: me.id }, select: { darkMode: true } });
  await prisma.user.update({ where: { id: me.id }, data: { darkMode: !fresh?.darkMode } });
  revalidatePath('/', 'layout');
}
