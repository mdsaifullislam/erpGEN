'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { getEntity, type EntityDef } from '../entities';
import { requirePermission, getCurrentUser, hasPermission, expandPermissions } from '../auth';
import { ALL_PERMISSION_KEYS } from '../permissions';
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

function submittedMemberIds(formData: FormData): number[] {
  return [...new Set(formData.getAll('memberIds').map((v) => parseInt(String(v), 10)).filter((n) => !Number.isNaN(n)))];
}

type Actor = { id: number; role: string; groups?: { group: { permissions: unknown } }[] };

/**
 * Group editing must not defeat the group-assignment cap in saveUserAction:
 * a non-superadmin may only grant permissions they hold themselves.
 * - Submitted permissions must be catalogue keys (no arbitrary strings).
 * - Permissions newly added to the group are capped at the actor's own
 *   (expanded) permissions; pre-existing ones may stay, so unrelated edits
 *   to a powerful group are not blocked.
 * - Adding members (including self) to a group grants them the group's full
 *   permission set, so that full set must be within the actor's own.
 * Superadmins are exempt. Returns the validated member ids.
 */
async function guardGroupWrite(
  user: Actor,
  data: Record<string, unknown>,
  formData: FormData,
  existingId: number | null,
): Promise<number[]> {
  const submitted = Array.isArray(data.permissions) ? data.permissions.map(String) : [];
  const unknown = submitted.filter((k) => !ALL_PERMISSION_KEYS.includes(k));
  if (unknown.length) throw new Error(`Unknown permission key(s): ${unknown.join(', ')}`);
  data.permissions = [...new Set(submitted)];

  const memberIds = submittedMemberIds(formData);
  if (memberIds.length) {
    const found = await prisma.user.count({ where: { id: { in: memberIds } } });
    if (found !== memberIds.length) throw new Error('One or more selected group members do not exist.');
  }
  if (user.role === 'superadmin') return memberIds;

  const existing = existingId
    ? await prisma.group.findUnique({ where: { id: existingId }, include: { users: true } })
    : null;
  if (existingId && !existing) throw new Error('Group not found');
  const existingPerms = existing && Array.isArray(existing.permissions)
    ? existing.permissions.filter((x): x is string => typeof x === 'string')
    : [];
  const addedPerms = submitted.filter((k) => !existingPerms.includes(k));
  const existingMemberIds = new Set((existing?.users ?? []).map((m) => m.userId));
  const addedMembers = memberIds.filter((id) => !existingMemberIds.has(id));

  const capped = addedMembers.length ? submitted : addedPerms;
  for (const key of expandPermissions(capped)) {
    if (!hasPermission(user, key)) {
      throw new Error(
        addedMembers.length
          ? `You cannot add members to this group: it grants "${key}", which you do not hold.`
          : `You cannot grant "${key}" to a group: you do not hold it yourself.`,
      );
    }
  }
  return memberIds;
}

async function syncGroupMembers(
  tx: Pick<typeof prisma, 'groupUser'>,
  groupId: number,
  memberIds: number[],
) {
  await tx.groupUser.deleteMany({ where: { groupId } });
  if (memberIds.length) {
    await tx.groupUser.createMany({ data: memberIds.map((userId) => ({ groupId, userId })), skipDuplicates: true });
  }
}

export async function createEntityAction(slug: string, formData: FormData) {
  const def = getEntity(slug);
  if (!def) throw new Error('Unknown entity');
  const user = await requirePermission(def.permission);
  const data = buildData(def, formData);
  let row;
  if (slug === 'groups') {
    const memberIds = await guardGroupWrite(user, data, formData, null);
    row = await prisma.$transaction(async (tx) => {
      const created = await tx.group.create({ data: data as never });
      await syncGroupMembers(tx, created.id, memberIds);
      return created;
    });
  } else {
    row = await delegate(def.model).create({ data });
  }
  await logAction({ userId: user.id, actionType: 'create', itemType: def.singular, itemId: row.id, itemLabel: String(row.name ?? row.title ?? `#${row.id}`) });
  revalidatePath(`/settings/${slug}`);
  redirect(`/settings/${slug}`);
}

export async function updateEntityAction(slug: string, id: number, formData: FormData) {
  const def = getEntity(slug);
  if (!def) throw new Error('Unknown entity');
  const user = await requirePermission(def.permission);
  const data = buildData(def, formData);
  let row;
  if (slug === 'groups') {
    const memberIds = await guardGroupWrite(user, data, formData, id);
    row = await prisma.$transaction(async (tx) => {
      const updated = await tx.group.update({ where: { id }, data: data as never });
      await syncGroupMembers(tx, id, memberIds);
      return updated;
    });
  } else {
    row = await delegate(def.model).update({ where: { id }, data });
  }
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

export async function loadSelectOptions(optionsFrom: string): Promise<{ value: string; label: string }[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = await (prisma as any)[optionsFrom].findMany({ orderBy: { id: 'asc' }, take: 500 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return rows.map((r: any) => ({ value: String(r.id), label: r.name ?? r.title ?? r.username ?? `#${r.id}` }));
}

export async function currentUserOrNull() {
  return getCurrentUser();
}
