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
    if (f.type === 'checkbox') {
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

export async function createEntityAction(slug: string, formData: FormData) {
  const def = getEntity(slug);
  if (!def) throw new Error('Unknown entity');
  const user = await requirePermission(def.permission);
  const data = buildData(def, formData);
  const row = await delegate(def.model).create({ data });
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
  await logAction({ userId: user.id, actionType: 'update', itemType: def.singular, itemId: id, itemLabel: String(row.name ?? row.title ?? `#${id}`) });
  revalidatePath(`/settings/${slug}`);
  redirect(`/settings/${slug}`);
}

export async function deleteEntityAction(slug: string, id: number) {
  const def = getEntity(slug);
  if (!def) throw new Error('Unknown entity');
  const user = await requirePermission(def.permission);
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
