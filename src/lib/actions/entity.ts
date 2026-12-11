'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { getEntity, type EntityDef } from '../entities';
import { requirePermission, getCurrentUser } from '../auth';
import { logAction } from '../log';
import { parseDate, parseFloatOrNull, parseIntOrNull, str } from '../utils';

function delegate(model: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (prisma as any)[model];
}

function buildData(def: EntityDef, formData: FormData): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const f of def.fields) {
    if (f.type === 'members') {
      continue; // handled separately (group membership join table)
    } else if (f.type === 'checkbox') {
      data[f.name] = formData.get(f.name) === 'on';
    } else if (f.type === 'permissions') {
      data[f.name] = formData.getAll('permissions').map(String);
    } else if (f.type === 'number') {
      const v = formData.get(f.name);
      const asFloat = typeof v === 'string' && v.includes('.');
      data[f.name] = asFloat ? parseFloatOrNull(v) : parseIntOrNull(v);
    } else if (f.type === 'date') {
      data[f.name] = parseDate(formData.get(f.name));
    } else if (f.type === 'select' && f.optionsFrom) {
      data[f.name] = parseIntOrNull(formData.get(f.name));
    } else if (f.type === 'color') {
      data[f.name] = str(formData.get(f.name)) ?? '#3c8dbc';
    } else {
      data[f.name] = str(formData.get(f.name));
    }
  }
  return data;
}

async function syncGroupMembers(groupId: number, formData: FormData) {
  const ids = formData.getAll('memberIds').map((v) => parseInt(String(v), 10)).filter((n) => !Number.isNaN(n));
  await prisma.groupUser.deleteMany({ where: { groupId } });
  if (ids.length) {
    await prisma.groupUser.createMany({ data: ids.map((userId) => ({ groupId, userId })), skipDuplicates: true });
  }
}

export async function createEntityAction(slug: string, formData: FormData) {
  const def = getEntity(slug);
  if (!def) throw new Error('Unknown entity');
  const user = await requirePermission(def.permission);
  const data = buildData(def, formData);
  const row = await delegate(def.model).create({ data });
  if (slug === 'groups') await syncGroupMembers(row.id, formData);
  await logAction({ userId: user.id, actionType: 'create', itemType: def.singular, itemId: row.id, itemLabel: String(row.name ?? row.title ?? `#${row.id}`) });
  revalidatePath(`/settings/${slug}`);
  redirect(`/settings/${slug}`);
}

export async function updateEntityAction(slug: string, id: number, formData: FormData) {
  const def = getEntity(slug);
  if (!def) throw new Error('Unknown entity');
  const user = await requirePermission(def.permission);
  const data = buildData(def, formData);
  const row = await delegate(def.model).update({ where: { id }, data });
  if (slug === 'groups') await syncGroupMembers(id, formData);
  await logAction({ userId: user.id, actionType: 'update', itemType: def.singular, itemId: id, itemLabel: String(row.name ?? row.title ?? `#${id}`) });
  revalidatePath(`/settings/${slug}`);
  redirect(`/settings/${slug}`);
}

/** Snipe-IT-style delete blocks: refuse with a reason when the record is in use. */
async function deleteBlockReason(slug: string, id: number): Promise<string | null> {
  if (slug === 'maintenance-types') {
    const n = await prisma.maintenance.count({ where: { typeId: id } });
    if (n > 0) return `You cannot delete a maintenance type that is in use (${n} maintenance(s) reference it).`;
  }
  if (slug === 'status-labels') {
    const n = await prisma.asset.count({ where: { statusId: id } });
    if (n > 0) return `You cannot delete a status label that is in use (${n} asset(s) use it).`;
  }
  if (slug === 'categories') {
    const [m, l, a, c, co] = await Promise.all([
      prisma.assetModel.count({ where: { categoryId: id } }), prisma.license.count({ where: { categoryId: id } }),
      prisma.accessory.count({ where: { categoryId: id } }), prisma.component.count({ where: { categoryId: id } }),
      prisma.consumable.count({ where: { categoryId: id } }),
    ]);
    if (m + l + a + c + co > 0) return 'You cannot delete a category that still has items assigned to it.';
  }
  if (slug === 'fieldsets') {
    const n = await prisma.assetModel.count({ where: { fieldsetId: id } });
    if (n > 0) return 'You cannot delete a fieldset that is assigned to asset models.';
  }
  return null;
}

export async function deleteEntityAction(slug: string, id: number) {
  const def = getEntity(slug);
  if (!def) throw new Error('Unknown entity');
  const user = await requirePermission(def.permission);
  const blocked = await deleteBlockReason(slug, id);
  if (blocked) redirect(`/settings/${slug}?error=${encodeURIComponent(blocked)}`);
  const row = await delegate(def.model).findUnique({ where: { id } });
  await delegate(def.model).delete({ where: { id } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: def.singular, itemId: id, itemLabel: String(row?.name ?? `#${id}`) });
  revalidatePath(`/settings/${slug}`);
}

/** Delegates that may back a settings select field (see entities.ts optionsFrom). */
const SELECT_OPTION_DELEGATES = new Set(['asset', 'category', 'company', 'depreciation', 'fieldset', 'location', 'maintenanceType', 'manufacturer', 'supplier', 'user']);

export async function loadSelectOptions(optionsFrom: string): Promise<{ value: string; label: string }[]> {
  // Server actions are callable by anyone who can reach the app — require a
  // session and whitelist the delegate so this can't enumerate arbitrary tables.
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  if (!SELECT_OPTION_DELEGATES.has(optionsFrom)) throw new Error('Unknown options source');
  const select = optionsFrom === 'user' ? { id: true, name: true, username: true } : { id: true, name: true };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = await (prisma as any)[optionsFrom].findMany({ orderBy: { id: 'asc' }, take: 500, select });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return rows.map((r: any) => ({ value: String(r.id), label: r.name ?? r.username ?? `#${r.id}` }));
}

export async function currentUserOrNull() {
  const user = await getCurrentUser();
  if (!user) return null;
  const { passwordHash: _passwordHash, twoFactorSecret: _twoFactorSecret, ...safe } = user;
  return safe;
}
