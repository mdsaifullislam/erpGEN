'use server';

import { revalidatePath } from 'next/cache';
import { randomUUID } from 'crypto';
import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { requirePermission, getCurrentUser, hasPermission } from '../auth';
import { logAction } from '../log';
import { nextAssetTag, getSettings } from '../settings';
import { parseDate, parseFloatOrNull, parseIntOrNull, str, addMonths } from '../utils';
import { storeFile, fileUrl } from '../files';
import { notifyCheckout, notifyCheckin, fireWebhook } from '../mail';

/** If the form included an uploaded image file, store it in the DB and return its URL. */
async function uploadedImageUrl(formData: FormData, assetId: number, userId: number): Promise<string | null> {
  const f = formData.get('imageFile');
  if (f instanceof File && f.size > 0) {
    const saved = await storeFile(f, { assetId, uploadedById: userId });
    return fileUrl(saved.id);
  }
  return null;
}

/** Remove a previously DB-uploaded image when it is replaced. */
async function cleanupUploadedImage(imageUrl: string | null | undefined) {
  const m = imageUrl?.match(/^\/api\/files\/(\d+)$/);
  if (m) await prisma.uploadedFile.delete({ where: { id: parseInt(m[1], 10) } }).catch(() => null);
}

async function deployedStatusId(): Promise<number | null> {
  const s = await prisma.statusLabel.findFirst({ where: { name: { contains: 'Deployed', mode: 'insensitive' }, type: 'deployable' } });
  if (s) return s.id;
  const any = await prisma.statusLabel.findFirst({ where: { type: 'deployable' } });
  return any?.id ?? null;
}

async function readyStatusId(): Promise<number | null> {
  const s = await prisma.statusLabel.findFirst({ where: { name: { contains: 'Ready', mode: 'insensitive' } } });
  if (s) return s.id;
  const any = await prisma.statusLabel.findFirst({ where: { type: 'deployable' } });
  return any?.id ?? null;
}

/** An asset may only be checked out when it is free, deployable and not deleted.
 *  Used as the WHERE of a conditional updateMany claim so concurrent checkouts
 *  cannot both succeed: exactly one claim updates a row, the rest see count 0. */
function availableAssetWhere(id: number) {
  return {
    id,
    deletedAt: null,
    assignedToId: null,
    assignedLocationId: null,
    assignedAssetId: null,
    status: { type: 'deployable' },
  };
}

const CF_FORMATS: Record<string, { test: (v: string) => boolean; label: string }> = {
  EMAIL: { test: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), label: 'a valid email address' },
  URL: { test: (v) => { try { new URL(v); return true; } catch { return false; } }, label: 'a valid URL' },
  DATE: { test: (v) => !Number.isNaN(new Date(v).getTime()), label: 'a valid date' },
  NUMERIC: { test: (v) => !Number.isNaN(Number(v)), label: 'a number' },
  BOOLEAN: { test: (v) => ['0', '1', 'true', 'false'].includes(v.toLowerCase()), label: '0 or 1' },
  IP: { test: (v) => /^(\d{1,3}\.){3}\d{1,3}$/.test(v) || v.includes(':'), label: 'an IP address' },
  IPV4: { test: (v) => /^(\d{1,3}\.){3}\d{1,3}$/.test(v), label: 'an IPv4 address' },
  IPV6: { test: (v) => v.includes(':'), label: 'an IPv6 address' },
  MAC: { test: (v) => /^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/.test(v), label: 'a MAC address' },
  ALPHA: { test: (v) => /^[A-Za-z ]+$/.test(v), label: 'letters only' },
  'ALPHA-DASH': { test: (v) => /^[A-Za-z0-9_-]+$/.test(v), label: 'letters, numbers, dashes or underscores' },
  'ALPHA-NUM': { test: (v) => /^[A-Za-z0-9 ]+$/.test(v), label: 'letters and numbers' },
};

/** Validate custom-field values against the model fieldset's formats / required / unique rules (Snipe-IT parity). */
async function validateCustomFields(modelId: number, values: Record<string, string>, excludeAssetId?: number) {
  const model = await prisma.assetModel.findUnique({ where: { id: modelId }, include: { fieldset: { include: { fields: true } } } });
  for (const f of model?.fieldset?.fields ?? []) {
    const v = (values[f.name] ?? '').trim();
    if (f.required && !v) throw new Error(`Custom field "${f.name}" is required.`);
    if (!v) continue;
    const fmt = (f.format ?? '').toUpperCase();
    if (fmt === 'LIST') {
      const options = (f.fieldValues ?? '').split('\n').map((o) => o.trim()).filter(Boolean);
      if (options.length && !options.includes(v)) throw new Error(`Custom field "${f.name}" must be one of: ${options.join(', ')}.`);
    } else if (fmt && CF_FORMATS[fmt] && !CF_FORMATS[fmt].test(v)) {
      throw new Error(`Custom field "${f.name}" must be ${CF_FORMATS[fmt].label}.`);
    }
    if (f.isUnique) {
      const others = await prisma.asset.findMany({
        where: { deletedAt: null, ...(excludeAssetId ? { id: { not: excludeAssetId } } : {}) },
        select: { customFields: true, assetTag: true },
        take: 5000,
      });
      const clash = others.find((a) => ((a.customFields as Record<string, string>) ?? {})[f.name] === v);
      if (clash) throw new Error(`Custom field "${f.name}" must be unique — "${v}" is already used by ${clash.assetTag}.`);
    }
  }
}

function collectCustomFields(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    if (k.startsWith('cf_')) out[k.slice(3)] = String(v);
  }
  return out;
}

/** Duplicate guards: asset tag is a hard block; a duplicate serial only warns (logged). */
async function guardAssetDuplicates(tag: string, serial: string | null, excludeId?: number) {
  const dupeTag = await prisma.asset.findFirst({
    where: { assetTag: { equals: tag, mode: 'insensitive' }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true, assetTag: true },
  });
  if (dupeTag) {
    throw new Error(`Asset tag "${tag}" is already in use by asset #${dupeTag.id}. Asset tags must be unique — please choose a different tag.`);
  }
  if (serial) {
    const dupeSerial = await prisma.asset.findFirst({
      where: { serial: { equals: serial, mode: 'insensitive' }, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true, assetTag: true },
    });
    if (dupeSerial) return dupeSerial; // warning only — caller logs it
  }
  return null;
}

export async function createAssetAction(formData: FormData) {
  const user = await requirePermission('assets.create');
  const modelId = parseIntOrNull(formData.get('modelId'));
  const statusId = parseIntOrNull(formData.get('statusId'));
  if (!modelId || !statusId) throw new Error('Model and status are required');
  await validateCustomFields(modelId, collectCustomFields(formData));
  const tag = str(formData.get('assetTag')) ?? (await nextAssetTag());
  const serialWarning = await guardAssetDuplicates(tag, str(formData.get('serial')));
  const settings = await getSettings();
  const purchaseDate = parseDate(formData.get('purchaseDate'));
  const asset = await prisma.asset.create({
    data: {
      name: str(formData.get('name')) ?? 'Unnamed Asset',
      assetTag: tag,
      serial: str(formData.get('serial')),
      modelId,
      statusId,
      supplierId: parseIntOrNull(formData.get('supplierId')),
      companyId: parseIntOrNull(formData.get('companyId')),
      locationId: parseIntOrNull(formData.get('locationId')),
      purchaseDate,
      purchaseCost: parseFloatOrNull(formData.get('purchaseCost')),
      orderNumber: str(formData.get('orderNumber')),
      warrantyMonths: parseIntOrNull(formData.get('warrantyMonths')),
      imageUrl: str(formData.get('imageUrl')),
      requestable: formData.get('requestable') === 'on',
      notes: str(formData.get('notes')),
      byod: formData.get('byod') === 'on',
      uuid: randomUUID(),
      customFields: collectCustomFields(formData),
      nextAuditDate: purchaseDate ? addMonths(new Date(), parseInt(settings.audit_interval_months || '12', 10)) : null,
      createdById: user.id,
    },
  });
  const uploaded = await uploadedImageUrl(formData, asset.id, user.id);
  if (uploaded) await prisma.asset.update({ where: { id: asset.id }, data: { imageUrl: uploaded } });
  await logAction({
    userId: user.id, actionType: 'create', itemType: 'Asset', itemId: asset.id, itemLabel: `${asset.name} (${asset.assetTag})`,
    note: serialWarning ? `⚠️ Warning: serial "${asset.serial}" is also used by ${serialWarning.assetTag}` : null,
  });
  revalidatePath('/hardware');
  redirect(`/hardware/${asset.id}`);
}

export async function updateAssetAction(id: number, formData: FormData) {
  const user = await requirePermission('assets.edit');
  const modelId = parseIntOrNull(formData.get('modelId'));
  const statusId = parseIntOrNull(formData.get('statusId'));
  if (!modelId || !statusId) throw new Error('Model and status are required');
  const newTag = str(formData.get('assetTag'));
  if (newTag) await guardAssetDuplicates(newTag, null, id);
  const existing = await prisma.asset.findUnique({ where: { id } });
  const prevCustom = (existing?.customFields as Record<string, string>) ?? {};
  await validateCustomFields(modelId, { ...prevCustom, ...collectCustomFields(formData) }, id);
  const asset = await prisma.asset.update({
    where: { id },
    data: {
      name: str(formData.get('name')) ?? 'Unnamed Asset',
      assetTag: str(formData.get('assetTag')) ?? undefined,
      serial: str(formData.get('serial')),
      modelId,
      statusId,
      supplierId: parseIntOrNull(formData.get('supplierId')),
      companyId: parseIntOrNull(formData.get('companyId')),
      locationId: parseIntOrNull(formData.get('locationId')),
      purchaseDate: parseDate(formData.get('purchaseDate')),
      purchaseCost: parseFloatOrNull(formData.get('purchaseCost')),
      orderNumber: str(formData.get('orderNumber')),
      warrantyMonths: parseIntOrNull(formData.get('warrantyMonths')),
      imageUrl: str(formData.get('imageUrl')),
      requestable: formData.get('requestable') === 'on',
      byod: formData.get('byod') === 'on',
      notes: str(formData.get('notes')),
      customFields: { ...prevCustom, ...collectCustomFields(formData) },
    },
  });
  const uploaded = await uploadedImageUrl(formData, id, user.id);
  if (uploaded) {
    if (existing?.imageUrl && existing.imageUrl !== uploaded) await cleanupUploadedImage(existing.imageUrl);
    await prisma.asset.update({ where: { id }, data: { imageUrl: uploaded } });
  }
  await logAction({ userId: user.id, actionType: 'update', itemType: 'Asset', itemId: id, itemLabel: `${asset.name} (${asset.assetTag})` });
  revalidatePath('/hardware');
  redirect(`/hardware/${id}`);
}

export async function deleteAssetAction(id: number) {
  const user = await requirePermission('assets.delete');
  const asset = await prisma.asset.update({ where: { id }, data: { deletedAt: new Date() } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'Asset', itemId: id, itemLabel: `${asset.name} (${asset.assetTag})` });
  revalidatePath('/hardware');
  redirect('/hardware');
}

export async function restoreAssetAction(id: number) {
  const user = await requirePermission('assets.delete');
  const asset = await prisma.asset.update({ where: { id }, data: { deletedAt: null } });
  await logAction({ userId: user.id, actionType: 'restore', itemType: 'Asset', itemId: id, itemLabel: `${asset.name} (${asset.assetTag})` });
  revalidatePath('/hardware');
  redirect('/hardware?filter=deleted');
}

export async function cloneAssetAction(id: number) {
  const user = await requirePermission('assets.create');
  const src = await prisma.asset.findUnique({ where: { id } });
  if (!src) throw new Error('Asset not found');
  const tag = await nextAssetTag();
  const copy = await prisma.asset.create({
    data: {
      name: src.name,
      assetTag: tag,
      serial: null,
      modelId: src.modelId,
      statusId: (await readyStatusId()) ?? src.statusId,
      supplierId: src.supplierId,
      companyId: src.companyId,
      locationId: src.locationId,
      purchaseDate: src.purchaseDate,
      purchaseCost: src.purchaseCost,
      orderNumber: src.orderNumber,
      warrantyMonths: src.warrantyMonths,
      imageUrl: src.imageUrl,
      requestable: src.requestable,
      notes: src.notes,
      customFields: (src.customFields as Record<string, string>) ?? {},
      createdById: user.id,
    },
  });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'Asset', itemId: copy.id, itemLabel: `${copy.name} (${copy.assetTag})`, note: `Cloned from ${src.assetTag}` });
  revalidatePath('/hardware');
  redirect(`/hardware/${copy.id}`);
}

/** Custom-field values flagged "include in emails" for an asset (Snipe-IT parity). */
async function emailCustomFieldLines(assetId: number): Promise<string[]> {
  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
    include: { model: { include: { fieldset: { include: { fields: true } } } } },
  });
  if (!asset) return [];
  const cf = (asset.customFields as Record<string, string>) ?? {};
  const lines: string[] = [];
  for (const f of asset.model.fieldset?.fields ?? []) {
    if (f.includeInEmails && cf[f.name]) lines.push(`${f.name}: ${cf[f.name]}`);
  }
  return lines;
}

export async function checkoutAssetAction(id: number, formData: FormData) {
  const user = await requirePermission('assets.checkout');
  const asset = await prisma.asset.findUnique({ where: { id }, include: { model: { include: { category: true } } } });
  if (!asset) throw new Error('Asset not found');
  const toType = String(formData.get('checkoutToType') ?? 'user');
  const note = str(formData.get('note'));
  const expected = parseDate(formData.get('expectedCheckin'));
  const statusId = (await deployedStatusId()) ?? asset.statusId;
  let targetLabel = '';
  let targetType: string | null = null;
  let targetId: number | null = null;
  let targetEmail: string | null = null;
  let needsAcceptance = false;
  const data: Record<string, unknown> = {
    checkoutToType: toType,
    statusId,
    lastCheckoutAt: new Date(),
    expectedCheckin: expected,
    assignedToId: null,
    assignedLocationId: null,
    assignedAssetId: null,
  };
  if (toType === 'user') {
    const uid = parseIntOrNull(formData.get('assignedUserId'));
    if (!uid) throw new Error('Select a user');
    const target = await prisma.user.findUnique({ where: { id: uid } });
    if (!target || target.deletedAt) throw new Error('Select a valid user');
    data.assignedToId = uid;
    targetLabel = target.name;
    targetEmail = target.email ?? null;
    targetType = 'User'; targetId = uid;
    needsAcceptance = !!asset.model.category?.requireAcceptance;
  } else if (toType === 'location') {
    const lid = parseIntOrNull(formData.get('assignedLocationId'));
    if (!lid) throw new Error('Select a location');
    const target = await prisma.location.findUnique({ where: { id: lid } });
    if (!target) throw new Error('Select a valid location');
    data.assignedLocationId = lid;
    targetLabel = target.name;
    targetType = 'Location'; targetId = lid;
  } else {
    const aid = parseIntOrNull(formData.get('assignedAssetId'));
    if (!aid) throw new Error('Select an asset');
    if (aid === id) throw new Error('An asset cannot be checked out to itself');
    const target = await prisma.asset.findUnique({ where: { id: aid } });
    if (!target || target.deletedAt) throw new Error('Select a valid asset');
    data.assignedAssetId = aid;
    targetLabel = `${target.name} (${target.assetTag})`;
    targetType = 'Asset'; targetId = aid;
  }
  // Conditional claim + acceptance row in one transaction: if the asset was
  // checked out / archived / deleted since the form loaded, nothing is written.
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.asset.updateMany({ where: availableAssetWhere(id), data });
    if (claimed.count !== 1) {
      throw new Error('This asset is no longer available for checkout (already checked out, not deployable, or deleted).');
    }
    if (needsAcceptance && targetId) {
      await tx.checkoutAcceptance.create({ data: { assetId: id, assignedToId: targetId } });
    }
  });
  await logAction({
    userId: user.id, actionType: 'checkout', itemType: 'Asset', itemId: id,
    itemLabel: `${asset.name} (${asset.assetTag})`, targetType, targetId, targetLabel, note,
  });
  await notifyCheckout({
    toEmail: targetEmail, itemLabel: `${asset.name} (${asset.assetTag})`,
    targetName: targetLabel, needsAcceptance, note,
    extraLines: await emailCustomFieldLines(id),
  });
  await fireWebhook('checkout', {
    itemType: 'Asset', itemId: id, itemLabel: `${asset.name} (${asset.assetTag})`,
    targetType, targetId, targetLabel, checkedOutBy: user.name,
  });
  revalidatePath('/hardware');
  redirect(`/hardware/${id}`);
}

export async function checkinAssetAction(id: number, formData: FormData) {
  const user = await requirePermission('assets.checkin');
  const asset = await prisma.asset.findUnique({
    where: { id },
    include: { assignedTo: true, assignedLocation: true, assignedAsset: true },
  });
  if (!asset) throw new Error('Asset not found');
  const fromLabel = asset.assignedTo?.name ?? asset.assignedLocation?.name ?? asset.assignedAsset?.name ?? null;
  const fromEmail = asset.assignedTo?.email ?? null;
  const note = str(formData.get('note'));
  await prisma.checkoutAcceptance.deleteMany({ where: { assetId: id, acceptedAt: null, declinedAt: null } });
  await prisma.asset.update({
    where: { id },
    data: {
      assignedToId: null,
      assignedLocationId: null,
      assignedAssetId: null,
      checkoutToType: null,
      expectedCheckin: null,
      lastCheckinAt: new Date(),
      statusId: (await readyStatusId()) ?? asset.statusId,
    },
  });
  await logAction({
    userId: user.id, actionType: 'checkin', itemType: 'Asset', itemId: id,
    itemLabel: `${asset.name} (${asset.assetTag})`, targetType: 'User', targetLabel: fromLabel, note,
  });
  await notifyCheckin({ toEmail: fromEmail, itemLabel: `${asset.name} (${asset.assetTag})`, targetName: fromLabel });
  await fireWebhook('checkin', {
    itemType: 'Asset', itemId: id, itemLabel: `${asset.name} (${asset.assetTag})`,
    targetLabel: fromLabel, checkedInBy: user.name,
  });
  revalidatePath('/hardware');
  redirect(`/hardware/${id}`);
}

export async function auditAssetAction(id: number, formData: FormData) {
  const user = await getCurrentUser();
  if (!user || (!hasPermission(user, 'assets.audit') && !hasPermission(user, 'assets.edit'))) {
    throw new Error('Missing permission: assets.audit');
  }
  const settings = await getSettings();
  const months = parseInt(settings.audit_interval_months || '12', 10);
  const now = new Date();
  const next = parseDate(formData.get('nextAuditDate')) ?? addMonths(now, months);
  const asset = await prisma.asset.update({ where: { id }, data: { lastAuditDate: now, nextAuditDate: next } });
  await logAction({ userId: user.id, actionType: 'audit', itemType: 'Asset', itemId: id, itemLabel: `${asset.name} (${asset.assetTag})`, note: str(formData.get('note')) });
  revalidatePath('/hardware');
  redirect(`/hardware/${id}`);
}

export async function addAssetNoteAction(id: number, formData: FormData) {
  const user = await requirePermission('assets.edit');
  const note = str(formData.get('note'));
  if (!note) redirect(`/hardware/${id}?tab=notes`);
  const asset = await prisma.asset.findUnique({ where: { id }, select: { name: true, assetTag: true } });
  await logAction({ userId: user.id, actionType: 'note', itemType: 'Asset', itemId: id, itemLabel: asset ? `${asset.name} (${asset.assetTag})` : undefined, note: note! });
  revalidatePath(`/hardware/${id}`);
  redirect(`/hardware/${id}?tab=notes`);
}

function parseIds(formData: FormData): number[] {
  return formData.getAll('ids').map((v) => parseInt(String(v), 10)).filter((n) => !Number.isNaN(n));
}

export async function bulkCheckoutAction(formData: FormData) {
  const user = await requirePermission('assets.checkout');
  const ids = parseIds(formData);
  if (ids.length === 0) throw new Error('Select assets');
  const toType = String(formData.get('bulkTargetType') ?? 'user');
  const statusId = await deployedStatusId();
  let targetLabel: string | null = null;
  let targetType: string | null = null;
  let targetId: number | null = null;
  let targetEmail: string | null = null;
  const assignment: Record<string, unknown> = { assignedToId: null, assignedLocationId: null, assignedAssetId: null, checkoutToType: toType };
  if (toType === 'location') {
    const lid = parseIntOrNull(formData.get('assignedLocationId'));
    if (!lid) throw new Error('Select a location');
    const target = await prisma.location.findUnique({ where: { id: lid } });
    assignment.assignedLocationId = lid;
    targetLabel = target?.name ?? null; targetType = 'Location'; targetId = lid;
  } else if (toType === 'asset') {
    const aid = parseIntOrNull(formData.get('assignedAssetId'));
    if (!aid) throw new Error('Select an asset');
    const target = await prisma.asset.findUnique({ where: { id: aid } });
    assignment.assignedAssetId = aid;
    targetLabel = target ? `${target.name} (${target.assetTag})` : null; targetType = 'Asset'; targetId = aid;
  } else {
    const uid = parseIntOrNull(formData.get('assignedUserId'));
    if (!uid) throw new Error('Select a user');
    const target = await prisma.user.findUnique({ where: { id: uid } });
    assignment.assignedToId = uid;
    targetLabel = target?.name ?? null; targetType = 'User'; targetId = uid; targetEmail = target?.email ?? null;
  }
  const doneLabels: string[] = [];
  let anyAcceptance = false;
  for (const id of ids) {
    const asset = await prisma.asset.findUnique({ where: { id }, include: { model: { include: { category: true } } } });
    if (!asset) continue;
    // Same conditional claim as single checkout; unavailable assets are skipped.
    const claimed = await prisma.$transaction(async (tx) => {
      const res = await tx.asset.updateMany({
        where: availableAssetWhere(id),
        data: { ...assignment, statusId: statusId ?? asset.statusId, lastCheckoutAt: new Date() },
      });
      if (res.count !== 1) return false;
      if (toType === 'user' && asset.model.category?.requireAcceptance) {
        await tx.checkoutAcceptance.create({ data: { assetId: id, assignedToId: targetId as number } });
      }
      return true;
    });
    if (!claimed) continue;
    if (toType === 'user' && asset.model.category?.requireAcceptance) anyAcceptance = true;
    doneLabels.push(`${asset.name} (${asset.assetTag})`);
    await logAction({ userId: user.id, actionType: 'checkout', itemType: 'Asset', itemId: id, itemLabel: `${asset.name} (${asset.assetTag})`, targetType, targetId, targetLabel, note: 'Bulk checkout' });
  }
  if (doneLabels.length) {
    await notifyCheckout({
      toEmail: targetEmail, itemLabel: doneLabels.join(', '),
      targetName: targetLabel, needsAcceptance: anyAcceptance, note: 'Bulk checkout',
    });
    await fireWebhook('checkout', {
      itemType: 'Asset', itemLabel: doneLabels.join(', '), targetType, targetId, targetLabel,
      checkedOutBy: user.name, bulk: true, count: doneLabels.length,
    });
  }
  revalidatePath('/hardware');
  redirect('/hardware');
}

export async function bulkCheckinAction(formData: FormData) {
  const user = await requirePermission('assets.checkin');
  const ids = parseIds(formData);
  if (ids.length === 0) throw new Error('Select assets');
  const readyId = await readyStatusId();
  let count = 0;
  for (const id of ids) {
    const asset = await prisma.asset.findUnique({
      where: { id },
      include: { assignedTo: true, assignedLocation: true, assignedAsset: true },
    });
    if (!asset || (!asset.assignedToId && !asset.assignedLocationId && !asset.assignedAssetId)) continue;
    const fromLabel = asset.assignedTo?.name ?? asset.assignedLocation?.name ?? asset.assignedAsset?.name ?? null;
    await prisma.checkoutAcceptance.deleteMany({ where: { assetId: id, acceptedAt: null, declinedAt: null } });
    await prisma.asset.update({
      where: { id },
      data: {
        assignedToId: null, assignedLocationId: null, assignedAssetId: null, checkoutToType: null,
        expectedCheckin: null, lastCheckinAt: new Date(), statusId: readyId ?? asset.statusId,
      },
    });
    count++;
    await logAction({ userId: user.id, actionType: 'checkin', itemType: 'Asset', itemId: id, itemLabel: `${asset.name} (${asset.assetTag})`, targetType: 'User', targetLabel: fromLabel, note: 'Bulk checkin' });
    await notifyCheckin({ toEmail: asset.assignedTo?.email ?? null, itemLabel: `${asset.name} (${asset.assetTag})`, targetName: fromLabel });
  }
  if (count) {
    await fireWebhook('checkin', { itemType: 'Asset', itemLabel: `${count} asset(s)`, checkedInBy: user.name, bulk: true, count });
  }
  revalidatePath('/hardware');
  redirect('/hardware');
}

export async function bulkEditAction(formData: FormData) {
  const user = await requirePermission('assets.edit');
  const ids = parseIds(formData);
  if (ids.length === 0) throw new Error('Select assets');
  const data: Record<string, unknown> = {};
  const statusId = parseIntOrNull(formData.get('statusId'));
  const locationId = parseIntOrNull(formData.get('locationId'));
  const companyId = parseIntOrNull(formData.get('companyId'));
  const supplierId = parseIntOrNull(formData.get('supplierId'));
  if (statusId) data.statusId = statusId;
  if (locationId) data.locationId = locationId;
  if (companyId) data.companyId = companyId;
  if (supplierId) data.supplierId = supplierId;
  if (Object.keys(data).length === 0) throw new Error('Nothing to update');
  await prisma.asset.updateMany({ where: { id: { in: ids } }, data });
  for (const id of ids) {
    const asset = await prisma.asset.findUnique({ where: { id } });
    await logAction({ userId: user.id, actionType: 'update', itemType: 'Asset', itemId: id, itemLabel: asset ? `${asset.name} (${asset.assetTag})` : `#${id}`, note: 'Bulk edit' });
  }
  revalidatePath('/hardware');
  redirect('/hardware');
}

export async function bulkDeleteAction(formData: FormData) {
  const user = await requirePermission('assets.delete');
  const ids = parseIds(formData);
  if (ids.length === 0) throw new Error('Select assets');
  await prisma.asset.updateMany({ where: { id: { in: ids } }, data: { deletedAt: new Date() } });
  for (const id of ids) {
    await logAction({ userId: user.id, actionType: 'delete', itemType: 'Asset', itemId: id, note: 'Bulk delete' });
  }
  revalidatePath('/hardware');
  redirect('/hardware');
}

/** One-click checkin (dashboard Action Center / quick scan) — no form fields needed. */
export async function quickCheckinAssetAction(id: number) {
  const user = await requirePermission('assets.checkin');
  const asset = await prisma.asset.findUnique({
    where: { id },
    include: { assignedTo: true, assignedLocation: true, assignedAsset: true },
  });
  if (!asset) throw new Error('Asset not found');
  if (!asset.assignedToId && !asset.assignedLocationId && !asset.assignedAssetId) return; // already in
  const fromLabel = asset.assignedTo?.name ?? asset.assignedLocation?.name ?? asset.assignedAsset?.name ?? null;
  await prisma.checkoutAcceptance.deleteMany({ where: { assetId: id, acceptedAt: null, declinedAt: null } });
  await prisma.asset.update({
    where: { id },
    data: {
      assignedToId: null, assignedLocationId: null, assignedAssetId: null, checkoutToType: null,
      expectedCheckin: null, lastCheckinAt: new Date(), statusId: (await readyStatusId()) ?? asset.statusId,
    },
  });
  await logAction({
    userId: user.id, actionType: 'checkin', itemType: 'Asset', itemId: id,
    itemLabel: `${asset.name} (${asset.assetTag})`, targetType: 'User', targetLabel: fromLabel, note: 'Quick checkin',
  });
  await notifyCheckin({ toEmail: asset.assignedTo?.email ?? null, itemLabel: `${asset.name} (${asset.assetTag})`, targetName: fromLabel });
  revalidatePath('/');
  revalidatePath('/hardware');
}

/** Bulk bar → print view for the selected assets' labels. */
export async function bulkLabelsAction(formData: FormData) {
  await requirePermission('assets.view');
  const ids = parseIds(formData);
  if (ids.length === 0) throw new Error('Select assets');
  redirect(`/hardware/labels/print?ids=${ids.join(',')}`);
}

/* ---------------- Quick Scan ---------------- */

function scanBack(tag: string, msg: string): never {
  redirect(`/hardware/scan?tag=${encodeURIComponent(tag)}&msg=${encodeURIComponent(msg)}`);
}

export async function scanCheckoutAction(id: number, formData: FormData) {
  const user = await requirePermission('assets.checkout');
  const asset = await prisma.asset.findUnique({ where: { id }, include: { model: { include: { category: true } } } });
  if (!asset) throw new Error('Asset not found');
  const uid = parseIntOrNull(formData.get('assignedUserId'));
  if (!uid) scanBack(asset.assetTag, 'Pick a user to check out to.');
  const target = await prisma.user.findUnique({ where: { id: uid as number } });
  if (!target || target.deletedAt) scanBack(asset.assetTag, 'Pick a valid user to check out to.');
  const statusId = (await deployedStatusId()) ?? asset.statusId;
  const claimed = await prisma.$transaction(async (tx) => {
    const res = await tx.asset.updateMany({
      where: availableAssetWhere(id),
      data: {
        assignedToId: uid, assignedLocationId: null, assignedAssetId: null, checkoutToType: 'user',
        statusId, lastCheckoutAt: new Date(),
        expectedCheckin: parseDate(formData.get('expectedCheckin')),
      },
    });
    if (res.count !== 1) return false;
    if (asset.model.category?.requireAcceptance) {
      await tx.checkoutAcceptance.create({ data: { assetId: id, assignedToId: uid as number } });
    }
    return true;
  });
  if (!claimed) scanBack(asset.assetTag, 'Not available: already checked out, not deployable, or deleted.');
  await logAction({
    userId: user.id, actionType: 'checkout', itemType: 'Asset', itemId: id,
    itemLabel: `${asset.name} (${asset.assetTag})`, targetType: 'User', targetId: uid, targetLabel: target?.name, note: 'Quick scan checkout',
  });
  await notifyCheckout({
    toEmail: target?.email ?? null, itemLabel: `${asset.name} (${asset.assetTag})`,
    targetName: target?.name ?? null, needsAcceptance: !!asset.model.category?.requireAcceptance, note: 'Quick scan checkout',
  });
  revalidatePath('/hardware');
  scanBack(asset.assetTag, `Checked out to ${target?.name ?? 'user'}.`);
}

export async function scanCheckinAction(id: number) {
  await quickCheckinAssetAction(id);
  const asset = await prisma.asset.findUnique({ where: { id } });
  if (asset) scanBack(asset.assetTag, 'Checked in.');
}

export async function scanAuditAction(id: number) {
  const user = await requirePermission('assets.edit');
  const settings = await getSettings();
  const months = parseInt(settings.audit_interval_months || '12', 10);
  const now = new Date();
  const asset = await prisma.asset.update({
    where: { id },
    data: { lastAuditDate: now, nextAuditDate: addMonths(now, months) },
  });
  await logAction({ userId: user.id, actionType: 'audit', itemType: 'Asset', itemId: id, itemLabel: `${asset.name} (${asset.assetTag})`, note: 'Quick scan audit' });
  revalidatePath('/hardware');
  scanBack(asset.assetTag, 'Audit recorded.');
}

/* ---------------- Bulk Audit ---------------- */

export interface BulkAuditResult {
  audited: string[];
  notFound: string[];
}

export async function bulkAuditAction(formData: FormData) {
  const user = await requirePermission('assets.edit');
  const settings = await getSettings();
  const months = parseInt(settings.audit_interval_months || '12', 10);
  const now = new Date();
  const nextOverride = parseDate(formData.get('nextAuditDate'));
  const raw = String(formData.get('tags') ?? '');
  const tags = [...new Set(raw.split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean))];
  if (tags.length === 0) throw new Error('Enter at least one asset tag');
  const audited: string[] = [];
  const notFound: string[] = [];
  for (const tag of tags) {
    const asset = await prisma.asset.findFirst({ where: { assetTag: { equals: tag, mode: 'insensitive' }, deletedAt: null } });
    if (!asset) {
      notFound.push(tag);
      continue;
    }
    await prisma.asset.update({
      where: { id: asset.id },
      data: { lastAuditDate: now, nextAuditDate: nextOverride ?? addMonths(now, months) },
    });
    await logAction({
      userId: user.id, actionType: 'audit', itemType: 'Asset', itemId: asset.id,
      itemLabel: `${asset.name} (${asset.assetTag})`, note: str(formData.get('note')) ?? 'Bulk audit',
    });
    audited.push(asset.assetTag);
  }
  revalidatePath('/hardware');
  const params = new URLSearchParams();
  if (audited.length) params.set('audited', audited.join(','));
  if (notFound.length) params.set('missing', notFound.join(','));
  redirect(`/hardware/bulk-audit?${params.toString()}`);
}

export async function getMe() {
  return getCurrentUser();
}
