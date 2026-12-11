'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { randomBytes, createHash } from 'crypto';
import { prisma } from '../prisma';
import { requirePermission, getCurrentUser, hashPassword, hasPermission } from '../auth';
import { logAction } from '../log';
import { setSetting, getSettings, passwordPolicyError } from '../settings';
import { parseDate, parseFloatOrNull, parseIntOrNull, str } from '../utils';
import { notifyCheckout, notifyAcceptanceResult, fireWebhook, sendMail } from '../mail';
import { getExpiringItems, formatAlertsSummary } from '../alerts';

/* ---------------- Quantity validation ----------------
 * Checkout/assignment quantities must be positive integers within a sane
 * bound. Previously a negative qty passed the "enough remaining" check and
 * *increased* stock, and fractional/huge values were stored as-is. */
const MAX_QTY = 100_000;
const MAX_SEATS = 10_000;

function positiveQty(formData: FormData, field = 'qty', fallback = 1): number {
  const raw = formData.get(field);
  if (raw === null || (typeof raw === 'string' && raw.trim() === '')) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0 || n > MAX_QTY) {
    throw new Error(`Quantity must be a whole number between 1 and ${MAX_QTY}.`);
  }
  return n;
}

function validSeatCount(formData: FormData, fallback: number): number {
  const raw = formData.get('seats');
  if (raw === null || (typeof raw === 'string' && raw.trim() === '')) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0 || n > MAX_SEATS) {
    throw new Error(`Seats must be a whole number between 1 and ${MAX_SEATS}.`);
  }
  return n;
}

/** Stored kit quantities come from the DB; refuse legacy invalid values. */
function storedQty(qty: number, label: string): number {
  if (!Number.isInteger(qty) || qty <= 0 || qty > MAX_QTY) {
    throw new Error(`Kit item "${label}" has an invalid quantity (${qty}). Fix the kit before checkout.`);
  }
  return qty;
}

/* ---------------- Licenses ---------------- */

/** Duplicate guard: the same product key on another license is almost always a mistake. */
async function guardLicenseKey(productKey: string | null, excludeId?: number) {
  if (!productKey) return;
  const dupe = await prisma.license.findFirst({
    where: { productKey: { equals: productKey, mode: 'insensitive' }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true, name: true },
  });
  if (dupe) {
    throw new Error(`Product key "${productKey}" is already used by license "${dupe.name}" (#${dupe.id}). License keys must be unique — please check for a duplicate entry.`);
  }
}

export async function createLicenseAction(formData: FormData) {
  const user = await requirePermission('licenses.create');
  await guardLicenseKey(str(formData.get('productKey')));
  const seats = validSeatCount(formData, 1);
  const license = await prisma.$transaction(async (tx) => {
    const created = await tx.license.create({
      data: {
        name: str(formData.get('name')) ?? 'Unnamed License',
        productKey: str(formData.get('productKey')),
        categoryId: parseIntOrNull(formData.get('categoryId')),
        manufacturerId: parseIntOrNull(formData.get('manufacturerId')),
        supplierId: parseIntOrNull(formData.get('supplierId')),
        companyId: parseIntOrNull(formData.get('companyId')),
        depreciationId: parseIntOrNull(formData.get('depreciationId')),
        seats,
        purchaseDate: parseDate(formData.get('purchaseDate')),
        purchaseCost: parseFloatOrNull(formData.get('purchaseCost')),
        expirationDate: parseDate(formData.get('expirationDate')),
        terminationDate: parseDate(formData.get('terminationDate')),
        licensedToName: str(formData.get('licensedToName')),
        licensedToEmail: str(formData.get('licensedToEmail')),
        reassignable: formData.get('reassignable') === 'on',
        maintained: formData.get('maintained') === 'on',
        minQty: parseIntOrNull(formData.get('minQty')),
        currency: str(formData.get('currency')),
        notes: str(formData.get('notes')),
      },
    });
    await tx.licenseSeat.createMany({ data: Array.from({ length: seats }, () => ({ licenseId: created.id })) });
    return created;
  });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'License', itemId: license.id, itemLabel: license.name });
  revalidatePath('/licenses');
  redirect(`/licenses/${license.id}`);
}

export async function updateLicenseAction(id: number, formData: FormData) {
  const user = await requirePermission('licenses.edit');
  const license = await prisma.license.findUnique({ where: { id }, include: { licenseSeats: true } });
  if (!license) throw new Error('Not found');
  await guardLicenseKey(str(formData.get('productKey')), id);
  const seats = validSeatCount(formData, license.seats);
  const assignedSeats = license.licenseSeats.filter((seat) => seat.assetId || seat.assignedToId).length;
  if (seats < assignedSeats) {
    throw new Error(`Cannot reduce seats to ${seats}: ${assignedSeats} seat(s) are currently assigned. Unassign seats first.`);
  }
  await prisma.$transaction(async (tx) => {
    await tx.license.update({
      where: { id },
      data: {
        name: str(formData.get('name')) ?? license.name,
        productKey: str(formData.get('productKey')),
        categoryId: parseIntOrNull(formData.get('categoryId')),
        manufacturerId: parseIntOrNull(formData.get('manufacturerId')),
        supplierId: parseIntOrNull(formData.get('supplierId')),
        companyId: parseIntOrNull(formData.get('companyId')),
        depreciationId: parseIntOrNull(formData.get('depreciationId')),
        seats,
        purchaseDate: parseDate(formData.get('purchaseDate')),
        purchaseCost: parseFloatOrNull(formData.get('purchaseCost')),
        expirationDate: parseDate(formData.get('expirationDate')),
        terminationDate: parseDate(formData.get('terminationDate')),
        licensedToName: str(formData.get('licensedToName')),
        licensedToEmail: str(formData.get('licensedToEmail')),
        reassignable: formData.get('reassignable') === 'on',
        maintained: formData.get('maintained') === 'on',
        minQty: parseIntOrNull(formData.get('minQty')),
        currency: str(formData.get('currency')),
        notes: str(formData.get('notes')),
      },
    });
    // Re-read seats inside the transaction and only ever delete still-free
    // rows; if a seat was claimed concurrently the delete count falls short
    // and the whole update rolls back instead of over-allocating.
    const current = await tx.licenseSeat.findMany({ where: { licenseId: id } });
    const diff = seats - current.length;
    if (diff > 0) {
        await tx.licenseSeat.createMany({ data: Array.from({ length: diff }, () => ({ licenseId: id })) });
    } else if (diff < 0) {
        const freeIds = current.filter((seat) => !seat.assetId && !seat.assignedToId).map((seat) => seat.id);
        if (freeIds.length < -diff) {
        throw new Error('Cannot reduce seats below the number currently assigned. Unassign seats first.');
        }
        const deleted = await tx.licenseSeat.deleteMany({
        where: { id: { in: freeIds.slice(0, -diff) }, assetId: null, assignedToId: null },
        });
        if (deleted.count !== -diff) {
        throw new Error('Seats changed while saving — please retry.');
        }
    }
  });
  await logAction({ userId: user.id, actionType: 'update', itemType: 'License', itemId: id, itemLabel: license.name });
  revalidatePath('/licenses');
  redirect(`/licenses/${id}`);
}

export async function deleteLicenseAction(id: number) {
  const user = await requirePermission('licenses.delete');
  const assigned = await prisma.licenseSeat.count({ where: { licenseId: id, OR: [{ assignedToId: { not: null } }, { assetId: { not: null } }] } });
  if (assigned > 0) {
    redirect(`/licenses?error=${encodeURIComponent('You cannot delete a license with assigned seats. Unassign all seats first.')}`);
  }
  const license = await prisma.license.findUnique({ where: { id } });
  await prisma.license.delete({ where: { id } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'License', itemId: id, itemLabel: license?.name });
  revalidatePath('/licenses');
  redirect('/licenses');
}

export async function checkoutSeatAction(seatId: number, formData: FormData) {
  const user = await requirePermission('licenses.checkout');
  const seat = await prisma.licenseSeat.findUnique({ where: { id: seatId }, include: { license: true } });
  if (!seat) throw new Error('Seat not found');
  const toType = String(formData.get('toType') ?? 'user');
  let targetLabel: string | null = null;
  let targetType: string | null = null;
  let targetId: number | null = null;
  // Conditional free-seat claim: an occupied seat is never silently
  // reassigned, and concurrent checkouts of the same seat cannot both win.
  const claimSeat = async (data: { assetId: number | null; assignedToId: number | null }) => {
    const claimed = await prisma.licenseSeat.updateMany({
        where: { id: seatId, assetId: null, assignedToId: null },
        data,
    });
    if (claimed.count !== 1) throw new Error('This seat is already assigned. Check it in before reassigning.');
  };
  if (toType === 'asset') {
    const assetId = parseIntOrNull(formData.get('assetId'));
    if (!assetId) throw new Error('Select an asset');
    const asset = await prisma.asset.findUnique({ where: { id: assetId } });
    if (!asset || asset.deletedAt) throw new Error('Select a valid asset');
    await claimSeat({ assetId, assignedToId: null });
    targetLabel = `${asset.name} (${asset.assetTag})`; targetType = 'Asset'; targetId = assetId;
  } else {
    const uid = parseIntOrNull(formData.get('userId'));
    if (!uid) throw new Error('Select a user');
    const target = await prisma.user.findUnique({ where: { id: uid } });
    if (!target || target.deletedAt) throw new Error('Select a valid user');
    await claimSeat({ assignedToId: uid, assetId: null });
    targetLabel = target.name; targetType = 'User'; targetId = uid;
    await notifyCheckout({ toEmail: target.email ?? null, itemLabel: `License seat: ${seat.license.name}`, targetName: target.name });
  }
  await logAction({ userId: user.id, actionType: 'checkout', itemType: 'License', itemId: seat.licenseId, itemLabel: seat.license.name, targetType, targetId, targetLabel });
  revalidatePath(`/licenses/${seat.licenseId}`);
  redirect(`/licenses/${seat.licenseId}`);
}

export async function checkinSeatAction(seatId: number) {
  const user = await getCurrentUser();
  if (!user || (!hasPermission(user, 'licenses.checkin') && !hasPermission(user, 'licenses.checkout'))) {
    throw new Error('Missing permission: licenses.checkin');
  }
  const seat = await prisma.licenseSeat.findUnique({ where: { id: seatId }, include: { license: true, assignedTo: true, asset: true } });
  if (!seat) throw new Error('Seat not found');
  // Pin the assignee read above: seat rows are reused, so "someone is
  // assigned" would also match a seat that was checked in and re-assigned
  // to someone else in between, freeing the new holder's seat. The OR
  // keeps a seat that was already free from matching the pinned nulls.
  const freed = await prisma.licenseSeat.updateMany({
    where: {
      id: seatId,
      assignedToId: seat.assignedToId,
      assetId: seat.assetId,
      OR: [{ assignedToId: { not: null } }, { assetId: { not: null } }],
    },
    data: { assignedToId: null, assetId: null },
  });
  if (freed.count !== 1) throw new Error('This seat is not assigned as shown (already checked in or reassigned), so it was not checked in again.');
  await logAction({
    userId: user.id, actionType: 'checkin', itemType: 'License', itemId: seat.licenseId, itemLabel: seat.license.name,
    targetLabel: seat.assignedTo?.name ?? seat.asset?.name ?? null,
  });
  revalidatePath(`/licenses/${seat.licenseId}`);
  redirect(`/licenses/${seat.licenseId}`);
}

/* ---------------- Accessories ---------------- */

function accessoryData(formData: FormData) {
  return {
    name: str(formData.get('name')) ?? 'Unnamed Accessory',
    categoryId: parseIntOrNull(formData.get('categoryId')),
    manufacturerId: parseIntOrNull(formData.get('manufacturerId')),
    supplierId: parseIntOrNull(formData.get('supplierId')),
    locationId: parseIntOrNull(formData.get('locationId')),
    companyId: parseIntOrNull(formData.get('companyId')),
    modelNumber: str(formData.get('modelNumber')),
    qty: parseIntOrNull(formData.get('qty')) ?? 1,
    minQty: parseIntOrNull(formData.get('minQty')),
    purchaseDate: parseDate(formData.get('purchaseDate')),
    purchaseCost: parseFloatOrNull(formData.get('purchaseCost')),
    currency: str(formData.get('currency')),
    orderNumber: str(formData.get('orderNumber')),
    imageUrl: str(formData.get('imageUrl')),
    requestable: formData.get('requestable') === 'on',
    archived: formData.get('archived') === 'on',
    notes: str(formData.get('notes')),
  };
}

export async function createAccessoryAction(formData: FormData) {
  const user = await requirePermission('accessories.create');
  const a = await prisma.accessory.create({ data: accessoryData(formData) });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'Accessory', itemId: a.id, itemLabel: a.name });
  revalidatePath('/accessories');
  redirect(`/accessories/${a.id}`);
}

export async function updateAccessoryAction(id: number, formData: FormData) {
  const user = await requirePermission('accessories.edit');
  const a = await prisma.accessory.update({ where: { id }, data: accessoryData(formData) });
  await logAction({ userId: user.id, actionType: 'update', itemType: 'Accessory', itemId: id, itemLabel: a.name });
  revalidatePath('/accessories');
  redirect(`/accessories/${id}`);
}

export async function deleteAccessoryAction(id: number) {
  const user = await requirePermission('accessories.delete');
  const open = await prisma.accessoryCheckout.count({ where: { accessoryId: id, checkedInAt: null } });
  if (open > 0) {
    redirect(`/accessories?error=${encodeURIComponent('You cannot delete an accessory that is currently checked out. Check in all units first.')}`);
  }
  const a = await prisma.accessory.findUnique({ where: { id } });
  await prisma.accessory.update({ where: { id }, data: { deletedAt: new Date() } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'Accessory', itemId: id, itemLabel: a?.name });
  revalidatePath('/accessories');
  redirect('/accessories');
}

export async function restoreAccessoryAction(id: number) {
  const user = await requirePermission('accessories.delete');
  await prisma.accessory.update({ where: { id }, data: { deletedAt: null } });
  await logAction({ userId: user.id, actionType: 'restore', itemType: 'Accessory', itemId: id });
  revalidatePath('/accessories');
  redirect('/accessories?filter=deleted');
}

export async function checkoutAccessoryAction(id: number, formData: FormData) {
  const user = await requirePermission('accessories.checkout');
  const uid = parseIntOrNull(formData.get('userId'));
  const qty = positiveQty(formData);
  if (!uid) throw new Error('Select a user');
  const target = await prisma.user.findUnique({ where: { id: uid } });
  if (!target || target.deletedAt) throw new Error('Select a valid user');
  // Lock the accessory row so the remaining-stock check and the checkout
  // insert are atomic against concurrent checkouts of the same accessory.
  const accessory = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Accessory" WHERE id = ${id} FOR UPDATE`;
    const row = await tx.accessory.findUnique({ where: { id }, include: { checkouts: { where: { checkedInAt: null } } } });
    if (!row || row.deletedAt) throw new Error('Not found');
    const used = row.checkouts.reduce((sum, c) => sum + c.qty, 0);
    if (qty > row.qty - used) throw new Error('Not enough remaining');
    await tx.accessoryCheckout.create({ data: { accessoryId: id, assignedToId: uid, qty, note: str(formData.get('note')), createdById: user.id } });
    return row;
  });
  await logAction({ userId: user.id, actionType: 'checkout', itemType: 'Accessory', itemId: id, itemLabel: accessory.name, targetType: 'User', targetId: uid, targetLabel: target.name, note: `Qty ${qty}` });
  await notifyCheckout({ toEmail: target.email ?? null, itemLabel: `${accessory.name} × ${qty}`, targetName: target.name });
  await fireWebhook('checkout', { itemType: 'Accessory', itemId: id, itemLabel: accessory.name, targetType: 'User', targetId: uid, targetLabel: target.name, checkedOutBy: user.name });
  revalidatePath(`/accessories/${id}`);
  redirect(`/accessories/${id}`);
}

export async function checkinAccessoryAction(checkoutId: number, accessoryId: number) {
  const user = await requirePermission('accessories.checkout');
  const co = await prisma.accessoryCheckout.findUnique({ where: { id: checkoutId }, include: { accessory: true, assignedTo: true } });
  if (!co) throw new Error('Not found');
  const checkedIn = await prisma.accessoryCheckout.updateMany({
    where: { id: checkoutId, checkedInAt: null },
    data: { checkedInAt: new Date() },
  });
  if (checkedIn.count !== 1) throw new Error('This checkout has already been checked in.');
  await logAction({ userId: user.id, actionType: 'checkin', itemType: 'Accessory', itemId: accessoryId, itemLabel: co.accessory.name, targetType: 'User', targetId: co.assignedToId, targetLabel: co.assignedTo.name });
  revalidatePath(`/accessories/${accessoryId}`);
  redirect(`/accessories/${accessoryId}`);
}

/* ---------------- Components ---------------- */

function componentData(formData: FormData) {
  return {
    name: str(formData.get('name')) ?? 'Unnamed Component',
    serial: str(formData.get('serial')),
    categoryId: parseIntOrNull(formData.get('categoryId')),
    locationId: parseIntOrNull(formData.get('locationId')),
    companyId: parseIntOrNull(formData.get('companyId')),
    qty: parseIntOrNull(formData.get('qty')) ?? 1,
    minQty: parseIntOrNull(formData.get('minQty')),
    purchaseDate: parseDate(formData.get('purchaseDate')),
    purchaseCost: parseFloatOrNull(formData.get('purchaseCost')),
    currency: str(formData.get('currency')),
    orderNumber: str(formData.get('orderNumber')),
    imageUrl: str(formData.get('imageUrl')),
    archived: formData.get('archived') === 'on',
    notes: str(formData.get('notes')),
  };
}

export async function createComponentAction(formData: FormData) {
  const user = await requirePermission('components.create');
  const c = await prisma.component.create({ data: componentData(formData) });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'Component', itemId: c.id, itemLabel: c.name });
  revalidatePath('/components');
  redirect(`/components/${c.id}`);
}

export async function updateComponentAction(id: number, formData: FormData) {
  const user = await requirePermission('components.edit');
  const c = await prisma.component.update({ where: { id }, data: componentData(formData) });
  await logAction({ userId: user.id, actionType: 'update', itemType: 'Component', itemId: id, itemLabel: c.name });
  revalidatePath('/components');
  redirect(`/components/${id}`);
}

export async function deleteComponentAction(id: number) {
  const user = await requirePermission('components.delete');
  const assigned = await prisma.componentAsset.count({ where: { componentId: id } });
  if (assigned > 0) {
    redirect(`/components?error=${encodeURIComponent('You cannot delete a component that is assigned to assets. Unassign it first.')}`);
  }
  const c = await prisma.component.findUnique({ where: { id } });
  await prisma.component.update({ where: { id }, data: { deletedAt: new Date() } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'Component', itemId: id, itemLabel: c?.name });
  revalidatePath('/components');
  redirect('/components');
}

export async function restoreComponentAction(id: number) {
  const user = await requirePermission('components.delete');
  await prisma.component.update({ where: { id }, data: { deletedAt: null } });
  await logAction({ userId: user.id, actionType: 'restore', itemType: 'Component', itemId: id });
  revalidatePath('/components');
  redirect('/components?filter=deleted');
}

export async function assignComponentAction(id: number, formData: FormData) {
  const user = await requirePermission('components.edit');
  const assetId = parseIntOrNull(formData.get('assetId'));
  const qty = positiveQty(formData);
  if (!assetId) throw new Error('Select an asset');
  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset || asset.deletedAt) throw new Error('Select a valid asset');
  // Row lock serialises the stock check + upsert against concurrent assigns.
  const component = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Component" WHERE id = ${id} FOR UPDATE`;
    const row = await tx.component.findUnique({ where: { id }, include: { assets: true } });
    if (!row || row.deletedAt) throw new Error('Not found');
    const used = row.assets.reduce((sum, a) => sum + a.qty, 0);
    const existing = row.assets.find((a) => a.assetId === assetId);
    if (used - (existing?.qty ?? 0) + qty > row.qty) throw new Error('Not enough remaining');
    await tx.componentAsset.upsert({
      where: { componentId_assetId: { componentId: id, assetId } },
      create: { componentId: id, assetId, qty },
      update: { qty },
    });
    return row;
  });
  await logAction({ userId: user.id, actionType: 'checkout', itemType: 'Component', itemId: id, itemLabel: component.name, targetType: 'Asset', targetId: assetId, targetLabel: `${asset.name} (${asset.assetTag})`, note: `Qty ${qty}` });
  revalidatePath(`/components/${id}`);
  redirect(`/components/${id}`);
}

export async function unassignComponentAction(id: number, assetId: number) {
  const user = await requirePermission('components.edit');
  const component = await prisma.component.findUnique({ where: { id } });
  await prisma.componentAsset.delete({ where: { componentId_assetId: { componentId: id, assetId } } });
  await logAction({ userId: user.id, actionType: 'checkin', itemType: 'Component', itemId: id, itemLabel: component?.name, targetType: 'Asset', targetId: assetId });
  revalidatePath(`/components/${id}`);
  redirect(`/components/${id}`);
}

/* ---------------- Consumables ---------------- */

function consumableData(formData: FormData) {
  return {
    name: str(formData.get('name')) ?? 'Unnamed Consumable',
    categoryId: parseIntOrNull(formData.get('categoryId')),
    manufacturerId: parseIntOrNull(formData.get('manufacturerId')),
    supplierId: parseIntOrNull(formData.get('supplierId')),
    locationId: parseIntOrNull(formData.get('locationId')),
    companyId: parseIntOrNull(formData.get('companyId')),
    modelNumber: str(formData.get('modelNumber')),
    itemNo: str(formData.get('itemNo')),
    qty: parseIntOrNull(formData.get('qty')) ?? 0,
    minQty: parseIntOrNull(formData.get('minQty')),
    purchaseDate: parseDate(formData.get('purchaseDate')),
    purchaseCost: parseFloatOrNull(formData.get('purchaseCost')),
    currency: str(formData.get('currency')),
    orderNumber: str(formData.get('orderNumber')),
    imageUrl: str(formData.get('imageUrl')),
    requestable: formData.get('requestable') === 'on',
    notes: str(formData.get('notes')),
  };
}

export async function createConsumableAction(formData: FormData) {
  const user = await requirePermission('consumables.create');
  const c = await prisma.consumable.create({ data: consumableData(formData) });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'Consumable', itemId: c.id, itemLabel: c.name });
  revalidatePath('/consumables');
  redirect(`/consumables/${c.id}`);
}

export async function updateConsumableAction(id: number, formData: FormData) {
  const user = await requirePermission('consumables.edit');
  const c = await prisma.consumable.update({ where: { id }, data: consumableData(formData) });
  await logAction({ userId: user.id, actionType: 'update', itemType: 'Consumable', itemId: id, itemLabel: c.name });
  revalidatePath('/consumables');
  redirect(`/consumables/${id}`);
}

export async function deleteConsumableAction(id: number) {
  const user = await requirePermission('consumables.delete');
  const c = await prisma.consumable.findUnique({ where: { id } });
  await prisma.consumable.update({ where: { id }, data: { deletedAt: new Date() } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'Consumable', itemId: id, itemLabel: c?.name });
  revalidatePath('/consumables');
  redirect('/consumables');
}

export async function restoreConsumableAction(id: number) {
  const user = await requirePermission('consumables.delete');
  await prisma.consumable.update({ where: { id }, data: { deletedAt: null } });
  await logAction({ userId: user.id, actionType: 'restore', itemType: 'Consumable', itemId: id });
  revalidatePath('/consumables');
  redirect('/consumables?filter=deleted');
}

export async function checkoutConsumableAction(id: number, formData: FormData) {
  const user = await requirePermission('consumables.checkout');
  const uid = parseIntOrNull(formData.get('userId'));
  const qty = positiveQty(formData);
  if (!uid) throw new Error('Select a user');
  const consumable = await prisma.consumable.findUnique({ where: { id } });
  if (!consumable || consumable.deletedAt) throw new Error('Not found');
  const target = await prisma.user.findUnique({ where: { id: uid } });
  if (!target || target.deletedAt) throw new Error('Select a valid user');
  // Atomic conditional decrement: only succeeds while stock covers qty, so
  // concurrent checkouts can never drive qty negative.
  await prisma.$transaction(async (tx) => {
    const decremented = await tx.consumable.updateMany({
      where: { id, deletedAt: null, qty: { gte: qty } },
      data: { qty: { decrement: qty } },
    });
    if (decremented.count !== 1) throw new Error('Not enough remaining');
    await tx.consumableAssignment.create({ data: { consumableId: id, assignedToId: uid, qty, note: str(formData.get('note')), createdById: user.id } });
  });
  await logAction({ userId: user.id, actionType: 'checkout', itemType: 'Consumable', itemId: id, itemLabel: consumable.name, targetType: 'User', targetId: uid, targetLabel: target.name, note: `Qty ${qty}` });
  revalidatePath(`/consumables/${id}`);
  redirect(`/consumables/${id}`);
}

/* ---------------- Kits ---------------- */

export async function createKitAction(formData: FormData) {
  const user = await requirePermission('kits.manage');
  const kit = await prisma.kit.create({
    data: { name: str(formData.get('name')) ?? 'Unnamed Kit', categoryId: parseIntOrNull(formData.get('categoryId')), notes: str(formData.get('notes')) },
  });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'Kit', itemId: kit.id, itemLabel: kit.name });
  revalidatePath('/kits');
  redirect(`/kits/${kit.id}`);
}

export async function updateKitAction(id: number, formData: FormData) {
  const user = await requirePermission('kits.manage');
  const kit = await prisma.kit.update({
      where: { id },
    data: { name: str(formData.get('name')) ?? 'Unnamed Kit', categoryId: parseIntOrNull(formData.get('categoryId')), notes: str(formData.get('notes')) },
  });
  await logAction({ userId: user.id, actionType: 'update', itemType: 'Kit', itemId: id, itemLabel: kit.name });
  revalidatePath('/kits');
  redirect(`/kits/${id}`);
}

export async function deleteKitAction(id: number) {
  const user = await requirePermission('kits.manage');
  const kit = await prisma.kit.findUnique({ where: { id } });
  await prisma.kit.delete({ where: { id } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'Kit', itemId: id, itemLabel: kit?.name });
  revalidatePath('/kits');
  redirect('/kits');
}

export async function setKitItemAction(kitId: number, kind: string, formData: FormData) {
  const user = await requirePermission('kits.manage');
  const itemId = parseIntOrNull(formData.get('itemId'));
  const qty = positiveQty(formData);
  if (!itemId) throw new Error('Select an item');
  if (kind === 'model') {
    await prisma.kitModel.upsert({ where: { kitId_modelId: { kitId, modelId: itemId } }, create: { kitId, modelId: itemId, qty }, update: { qty } });
  } else if (kind === 'license') {
    await prisma.kitLicense.upsert({ where: { kitId_licenseId: { kitId, licenseId: itemId } }, create: { kitId, licenseId: itemId, qty }, update: { qty } });
  } else if (kind === 'accessory') {
    await prisma.kitAccessory.upsert({ where: { kitId_accessoryId: { kitId, accessoryId: itemId } }, create: { kitId, accessoryId: itemId, qty }, update: { qty } });
  } else if (kind === 'consumable') {
    await prisma.kitConsumable.upsert({ where: { kitId_consumableId: { kitId, consumableId: itemId } }, create: { kitId, consumableId: itemId, qty }, update: { qty } });
  } else if (kind === 'component') {
    await prisma.kitComponent.upsert({ where: { kitId_componentId: { kitId, componentId: itemId } }, create: { kitId, componentId: itemId, qty }, update: { qty } });
  }
  await logAction({ userId: user.id, actionType: 'update', itemType: 'Kit', itemId: kitId, note: `Set ${kind} #${itemId} × ${qty}` });
  revalidatePath(`/kits/${kitId}`);
  redirect(`/kits/${kitId}`);
}

export async function removeKitItemAction(kitId: number, kind: string, itemId: number) {
  await requirePermission('kits.manage');
  if (kind === 'model') await prisma.kitModel.delete({ where: { kitId_modelId: { kitId, modelId: itemId } } });
  if (kind === 'license') await prisma.kitLicense.delete({ where: { kitId_licenseId: { kitId, licenseId: itemId } } });
  if (kind === 'accessory') await prisma.kitAccessory.delete({ where: { kitId_accessoryId: { kitId, accessoryId: itemId } } });
  if (kind === 'consumable') await prisma.kitConsumable.delete({ where: { kitId_consumableId: { kitId, consumableId: itemId } } });
  if (kind === 'component') await prisma.kitComponent.delete({ where: { kitId_componentId: { kitId, componentId: itemId } } });
  revalidatePath(`/kits/${kitId}`);
  redirect(`/kits/${kitId}`);
}

export async function checkoutKitAction(kitId: number, formData: FormData) {
  const user = await requirePermission('assets.checkout');
  const uid = parseIntOrNull(formData.get('userId'));
  if (!uid) throw new Error('Select a user');
  const target = await prisma.user.findUnique({ where: { id: uid } });
  if (!target || target.deletedAt) throw new Error('Select a valid user');
  const deployed = await prisma.statusLabel.findFirst({ where: { type: 'deployable', name: { contains: 'Deployed', mode: 'insensitive' } } })
    ?? await prisma.statusLabel.findFirst({ where: { type: 'deployable' } });

  // All-or-nothing: every asset/seat/stock claim happens in one transaction.
  // If any part of the kit cannot be fulfilled in full, the transaction
  // rolls back and nothing is checked out (previously the kit partially
  // fulfilled, silently clamped quantities, and skipped components).
  //
  // Assumption (documented): components are assigned to an *asset*, not a
  // user, so kit components are attached to the first asset checked out
  // from this kit. A kit with components but no model assets therefore
  // cannot be checked out until a model is added to it.
  const result = await prisma.$transaction(async (tx) => {
    const kit = await tx.kit.findUnique({
      where: { id: kitId },
      include: { models: true, licenses: true, accessories: true, consumables: true, components: true },
    });
    if (!kit) throw new Error('Kit not found');
    const summary: string[] = [];
    const assetLogs: { id: number; label: string }[] = [];
    let firstAssetId: number | null = null;
    let needsAcceptance = false;

    for (const km of kit.models) {
      const qty = storedQty(km.qty, `model #${km.modelId}`);
      const candidates = await tx.asset.findMany({
        where: {
          modelId: km.modelId, deletedAt: null,
          assignedToId: null, assignedLocationId: null, assignedAssetId: null,
          status: { type: 'deployable' },
        },
        include: { model: { include: { category: true } } },
        orderBy: { id: 'asc' },
        take: qty,
      });
      if (candidates.length < qty) {
        throw new Error(`Kit checkout cancelled: only ${candidates.length} of ${qty} deployable asset(s) available for model #${km.modelId}. Nothing was checked out.`);
      }
      for (const asset of candidates) {
        const claimed = await tx.asset.updateMany({
          where: {
            id: asset.id, deletedAt: null,
            assignedToId: null, assignedLocationId: null, assignedAssetId: null,
            status: { type: 'deployable' },
          },
          data: { assignedToId: uid, checkoutToType: 'user', statusId: deployed?.id ?? asset.statusId, lastCheckoutAt: new Date() },
        });
        if (claimed.count !== 1) {
          throw new Error(`Kit checkout cancelled: asset ${asset.assetTag} was just checked out by someone else. Nothing was checked out.`);
        }
        if (asset.model.category?.requireAcceptance) {
          needsAcceptance = true;
          await tx.checkoutAcceptance.create({ data: { assetId: asset.id, assignedToId: uid } });
        }
        firstAssetId ??= asset.id;
        assetLogs.push({ id: asset.id, label: `${asset.name} (${asset.assetTag})` });
        summary.push(`Asset ${asset.assetTag}`);
      }
    }

    for (const kl of kit.licenses) {
      const qty = storedQty(kl.qty, `license #${kl.licenseId}`);
      const seats = await tx.licenseSeat.findMany({
        where: { licenseId: kl.licenseId, assetId: null, assignedToId: null },
        orderBy: { id: 'asc' },
        take: qty,
      });
      if (seats.length < qty) {
        throw new Error(`Kit checkout cancelled: only ${seats.length} of ${qty} free seat(s) available for license #${kl.licenseId}. Nothing was checked out.`);
      }
      for (const seat of seats) {
        const claimed = await tx.licenseSeat.updateMany({
          where: { id: seat.id, assetId: null, assignedToId: null },
          data: { assignedToId: uid },
        });
        if (claimed.count !== 1) {
          throw new Error('Kit checkout cancelled: a license seat was just assigned by someone else. Nothing was checked out.');
        }
        summary.push(`License seat #${seat.id}`);
      }
    }

    // Sort stock items by id so concurrent kit checkouts lock rows in the
    // same order and cannot deadlock each other.
    for (const ka of [...kit.accessories].sort((a, b) => a.accessoryId - b.accessoryId)) {
      const qty = storedQty(ka.qty, `accessory #${ka.accessoryId}`);
      await tx.$queryRaw`SELECT id FROM "Accessory" WHERE id = ${ka.accessoryId} FOR UPDATE`;
      const accessory = await tx.accessory.findUnique({
        where: { id: ka.accessoryId },
        include: { checkouts: { where: { checkedInAt: null } } },
      });
      if (!accessory || accessory.deletedAt) {
        throw new Error(`Kit checkout cancelled: accessory #${ka.accessoryId} no longer exists. Nothing was checked out.`);
      }
      const remaining = accessory.qty - accessory.checkouts.reduce((sum, c) => sum + c.qty, 0);
      if (remaining < qty) {
        throw new Error(`Kit checkout cancelled: only ${remaining} of ${qty} "${accessory.name}" available. Nothing was checked out.`);
      }
      await tx.accessoryCheckout.create({
        data: { accessoryId: ka.accessoryId, assignedToId: uid, qty, createdById: user.id, note: `Kit: ${kit.name}` },
      });
      summary.push(`Accessory ${accessory.name} × ${qty}`);
    }

    for (const kc of kit.consumables) {
      const qty = storedQty(kc.qty, `consumable #${kc.consumableId}`);
      const decremented = await tx.consumable.updateMany({
        where: { id: kc.consumableId, deletedAt: null, qty: { gte: qty } },
        data: { qty: { decrement: qty } },
      });
      if (decremented.count !== 1) {
        throw new Error(`Kit checkout cancelled: not enough stock of consumable #${kc.consumableId} (need ${qty}). Nothing was checked out.`);
      }
      const consumable = await tx.consumable.findUnique({ where: { id: kc.consumableId } });
      await tx.consumableAssignment.create({
        data: { consumableId: kc.consumableId, assignedToId: uid, qty, createdById: user.id, note: `Kit: ${kit.name}` },
      });
      summary.push(`Consumable ${consumable?.name ?? `#${kc.consumableId}`} × ${qty}`);
    }

    for (const kc of [...kit.components].sort((a, b) => a.componentId - b.componentId)) {
      const qty = storedQty(kc.qty, `component #${kc.componentId}`);
      if (!firstAssetId) {
        throw new Error('Kit checkout cancelled: this kit contains components, which must be attached to an asset, but the kit has no model assets to attach them to. Add a model to the kit first. Nothing was checked out.');
      }
      await tx.$queryRaw`SELECT id FROM "Component" WHERE id = ${kc.componentId} FOR UPDATE`;
      const component = await tx.component.findUnique({
        where: { id: kc.componentId },
        include: { assets: true },
      });
      if (!component || component.deletedAt) {
        throw new Error(`Kit checkout cancelled: component #${kc.componentId} no longer exists. Nothing was checked out.`);
      }
      const used = component.assets.reduce((sum, a) => sum + a.qty, 0);
      if (component.qty - used < qty) {
        throw new Error(`Kit checkout cancelled: only ${component.qty - used} of ${qty} "${component.name}" available. Nothing was checked out.`);
      }
      const existing = component.assets.find((a) => a.assetId === firstAssetId);
      await tx.componentAsset.upsert({
        where: { componentId_assetId: { componentId: kc.componentId, assetId: firstAssetId } },
        create: { componentId: kc.componentId, assetId: firstAssetId, qty },
        update: { qty: (existing?.qty ?? 0) + qty },
      });
      summary.push(`Component ${component.name} × ${qty}`);
    }

    return { kitName: kit.name, summary, assetLogs, needsAcceptance };
  });

  for (const entry of result.assetLogs) {
    await logAction({
      userId: user.id, actionType: 'checkout', itemType: 'Asset', itemId: entry.id, itemLabel: entry.label,
      targetType: 'User', targetId: uid, targetLabel: target.name, note: `Kit: ${result.kitName}`,
    });
  }
  await logAction({
    userId: user.id, actionType: 'checkout', itemType: 'Kit', itemId: kitId, itemLabel: result.kitName,
    targetType: 'User', targetId: uid, targetLabel: target.name, note: result.summary.join('; '),
  });
  await notifyCheckout({
    toEmail: target.email ?? null, itemLabel: `Kit: ${result.kitName} (${result.summary.join('; ')})`,
    targetName: target.name, needsAcceptance: result.needsAcceptance, note: `Kit checkout: ${result.kitName}`,
  });
  revalidatePath('/kits');
  redirect(`/kits/${kitId}?checkedout=1`);
}

/* ---------------- Maintenances ---------------- */

const REPEAT_MONTHS: Record<string, number> = { monthly: 1, quarterly: 3, yearly: 12 };

function maintenanceData(formData: FormData) {
  const repeatRaw = str(formData.get('repeat'));
  return {
    assetId: parseIntOrNull(formData.get('assetId')) ?? 0,
    typeId: parseIntOrNull(formData.get('typeId')),
    title: str(formData.get('title')) ?? 'Maintenance',
    supplierId: parseIntOrNull(formData.get('supplierId')),
    responsibleId: parseIntOrNull(formData.get('responsibleId')),
    startDate: parseDate(formData.get('startDate')),
    expectedCompletion: parseDate(formData.get('expectedCompletion')),
    completionDate: parseDate(formData.get('completionDate')),
    warrantyImprovement: formData.get('warrantyImprovement') === 'on',
    url: str(formData.get('url')),
    cost: parseFloatOrNull(formData.get('cost')),
    notes: str(formData.get('notes')),
    repeat: repeatRaw && REPEAT_MONTHS[repeatRaw] ? repeatRaw : null,
  };
}

/** When a recurring maintenance is completed, schedule its next occurrence. */
async function scheduleNextOccurrence(m: {
  id: number; assetId: number; typeId: number | null; title: string; supplierId: number | null;
  cost: number | null; notes: string | null; repeat: string | null; completionDate: Date | null;
  responsibleId?: number | null; warrantyImprovement?: boolean; url?: string | null;
}, createdById: number) {
  if (!m.repeat || !m.completionDate) return null;
  const months = REPEAT_MONTHS[m.repeat];
  if (!months) return null;
  const nextStart = new Date(m.completionDate);
  nextStart.setMonth(nextStart.getMonth() + months);
  // Avoid duplicates if the next occurrence was already scheduled.
  const existing = await prisma.maintenance.findFirst({
    where: { assetId: m.assetId, title: m.title, repeat: m.repeat, completionDate: null, startDate: nextStart },
    select: { id: true },
  });
  if (existing) return existing;
  return prisma.maintenance.create({
      data: {
        assetId: m.assetId, typeId: m.typeId, title: m.title, supplierId: m.supplierId,
        responsibleId: m.responsibleId ?? null, warrantyImprovement: m.warrantyImprovement ?? false, url: m.url ?? null,
        startDate: nextStart, completionDate: null, cost: m.cost, repeat: m.repeat,
        notes: [m.notes, `Recurring (${m.repeat}) — scheduled automatically after maintenance #${m.id} was completed.`].filter(Boolean).join('\n'),
        createdById,
      },
  });
}

export async function createMaintenanceAction(formData: FormData) {
  const user = await requirePermission('maintenances.manage');
  const data = maintenanceData(formData);
  if (!data.assetId) throw new Error('Select an asset');
  const m = await prisma.maintenance.create({ data: { ...data, createdById: user.id } });
  const asset = await prisma.asset.findUnique({ where: { id: data.assetId } });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'Maintenance', itemId: m.id, itemLabel: m.title, targetType: 'Asset', targetId: data.assetId, targetLabel: asset ? `${asset.name} (${asset.assetTag})` : null });
  if (m.completionDate) await scheduleNextOccurrence(m, user.id);
  revalidatePath('/maintenances');
  redirect('/maintenances');
}

export async function updateMaintenanceAction(id: number, formData: FormData) {
  const user = await requirePermission('maintenances.manage');
  const data = maintenanceData(formData);
  if (!data.assetId) throw new Error('Select an asset');
  const before = await prisma.maintenance.findUnique({ where: { id } });
  const m = await prisma.maintenance.update({ where: { id }, data });
  await logAction({ userId: user.id, actionType: 'update', itemType: 'Maintenance', itemId: id, itemLabel: m.title });
  // Transition into "completed" on a recurring maintenance → schedule the next one.
  if (m.completionDate && !before?.completionDate) await scheduleNextOccurrence(m, user.id);
  revalidatePath('/maintenances');
  redirect('/maintenances');
}

export async function completeMaintenanceAction(id: number) {
  const user = await requirePermission('maintenances.manage');
  const before = await prisma.maintenance.findUnique({ where: { id } });
  if (!before || before.completionDate) return;
  const m = await prisma.maintenance.update({ where: { id }, data: { completionDate: new Date() } });
  await logAction({ userId: user.id, actionType: 'update', itemType: 'Maintenance', itemId: id, itemLabel: m.title, note: 'Marked complete' });
  await scheduleNextOccurrence(m, user.id);
  revalidatePath('/maintenances');
  revalidatePath('/');
  revalidatePath('/calendar');
}

export async function bulkCompleteMaintenancesAction(formData: FormData) {
  const user = await requirePermission('maintenances.manage');
  const ids = formData.getAll('ids').map((v) => parseInt(String(v), 10)).filter((n) => !Number.isNaN(n));
  for (const id of ids) {
    const before = await prisma.maintenance.findUnique({ where: { id } });
    if (!before || before.completionDate) continue;
    const m = await prisma.maintenance.update({ where: { id }, data: { completionDate: new Date() } });
    await logAction({ userId: user.id, actionType: 'update', itemType: 'Maintenance', itemId: id, itemLabel: m.title, note: 'Marked complete (bulk)' });
    await scheduleNextOccurrence(m, user.id);
  }
  revalidatePath('/maintenances');
  redirect('/maintenances');
}

export async function deleteMaintenanceAction(id: number) {
  const user = await requirePermission('maintenances.manage');
  const m = await prisma.maintenance.findUnique({ where: { id } });
  await prisma.maintenance.delete({ where: { id } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'Maintenance', itemId: id, itemLabel: m?.title });
  revalidatePath('/maintenances');
  redirect('/maintenances');
}

/* ---------------- People ---------------- */

export async function saveUserAction(id: number | null, formData: FormData) {
  const user = await requirePermission(id ? 'users.edit' : 'users.create');
  // Friendly duplicate guards (username/email are unique in the DB; fail with a clear message, not a raw Prisma error).
  const newUsername = str(formData.get('username'));
  const newEmail = str(formData.get('email'));
  const notSelf = id ? { id: { not: id } } : {};
  if (newUsername) {
    const dupe = await prisma.user.findFirst({ where: { username: { equals: newUsername, mode: 'insensitive' }, ...notSelf }, select: { name: true } });
    if (dupe) throw new Error(`Username "${newUsername}" is already taken by ${dupe.name}. Please choose a different username.`);
  }
  if (newEmail) {
    const dupe = await prisma.user.findFirst({ where: { email: { equals: newEmail, mode: 'insensitive' }, ...notSelf }, select: { name: true } });
    if (dupe) throw new Error(`Email "${newEmail}" is already used by ${dupe.name}. Please use a different email address.`);
  }
  const password = str(formData.get('password'));
  if (password) {
    const settings = await getSettings().catch(() => ({} as Record<string, string>));
    const policyError = passwordPolicyError(password, settings);
    if (policyError) throw new Error(policyError);
  }
  const data: Record<string, unknown> = {
    name: str(formData.get('name')) ?? 'Unnamed',
    username: str(formData.get('username')) ?? '',
    email: str(formData.get('email')) ?? '',
    role: str(formData.get('role')) ?? 'user',
    jobTitle: str(formData.get('jobTitle')),
    phone: str(formData.get('phone')),
    employeeNum: str(formData.get('employeeNum')),
    avatarUrl: str(formData.get('avatarUrl')),
    notes: str(formData.get('notes')),
    displayName: str(formData.get('displayName')),
    startDate: parseDate(formData.get('startDate')),
    endDate: parseDate(formData.get('endDate')),
    vip: formData.get('vip') === 'on',
    remote: formData.get('remote') === 'on',
    autoAssignLicenses: formData.get('autoAssignLicenses') === 'on',
    activated: formData.get('activated') === 'on',
    departmentId: parseIntOrNull(formData.get('departmentId')),
    locationId: parseIntOrNull(formData.get('locationId')),
    companyId: parseIntOrNull(formData.get('companyId')),
    managerId: parseIntOrNull(formData.get('managerId')),
  };
  if (password) data.passwordHash = await hashPassword(password);
  let savedId: number;
  if (id) {
    await prisma.user.update({ where: { id }, data });
    savedId = id;
  } else {
    if (!password) throw new Error('Password is required for new users');
    const created = await prisma.user.create({ data: data as never });
    savedId = created.id;
  }
  const groupIds = formData.getAll('groupIds').map((v) => parseInt(String(v), 10)).filter((n) => !Number.isNaN(n));
  await prisma.groupUser.deleteMany({ where: { userId: savedId } });
  if (groupIds.length) {
    await prisma.groupUser.createMany({ data: groupIds.map((groupId) => ({ userId: savedId, groupId })) });
  }
  await logAction({ userId: user.id, actionType: id ? 'update' : 'create', itemType: 'User', itemId: savedId, itemLabel: String(data.name) });
  revalidatePath('/people');
  redirect(`/people/${savedId}`);
}

export async function deleteUserAction(id: number) {
  const user = await requirePermission('users.delete');
  const target = await prisma.user.findUnique({ where: { id } });
  await prisma.user.update({ where: { id }, data: { deletedAt: new Date() } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'User', itemId: id, itemLabel: target?.name });
  revalidatePath('/people');
  redirect('/people');
}

export async function restoreUserAction(id: number) {
  const user = await requirePermission('users.delete');
  await prisma.user.update({ where: { id }, data: { deletedAt: null } });
  await logAction({ userId: user.id, actionType: 'restore', itemType: 'User', itemId: id });
  revalidatePath('/people');
  redirect('/people?filter=deleted');
}

/* ---------------- Acceptances & Requests ---------------- */

export async function acceptItemAction(acceptanceId: number, formData: FormData) {
  const me = await getCurrentUser();
  if (!me) throw new Error('Unauthorized');
  const signature = str(formData.get('signatureName'));
  // State machine: only a *pending* acceptance (not accepted, not declined)
  // for an asset still assigned to me can be accepted. The asset row lock
  // serialises this against checkin/reassignment, so a stale acceptance can
  // never act on an asset that has moved to someone else.
  const acc = await prisma.$transaction(async (tx) => {
    const row = await tx.checkoutAcceptance.findUnique({ where: { id: acceptanceId }, include: { asset: true } });
    if (!row || row.assignedToId !== me.id) throw new Error('Not your acceptance');
    await tx.$queryRaw`SELECT id FROM "Asset" WHERE id = ${row.assetId} FOR UPDATE`;
    const asset = await tx.asset.findUnique({ where: { id: row.assetId } });
    const claimed = await tx.checkoutAcceptance.updateMany({
      where: { id: acceptanceId, assignedToId: me.id, acceptedAt: null, declinedAt: null },
      data: { acceptedAt: new Date(), signatureName: signature },
    });
    if (claimed.count !== 1) throw new Error('This acceptance has already been actioned.');
    if (!asset || asset.assignedToId !== me.id) {
      throw new Error('This item is no longer assigned to you, so it cannot be accepted.');
    }
    return row;
  });
  await logAction({ userId: me.id, actionType: 'accept', itemType: 'Asset', itemId: acc.assetId, itemLabel: `${acc.asset.name} (${acc.asset.assetTag})`, note: signature ? `Signed: ${signature}` : null });
  await notifyAcceptanceResult({ assetLabel: `${acc.asset.name} (${acc.asset.assetTag})`, userName: me.name, accepted: true });
  await fireWebhook('accept', { itemType: 'Asset', itemId: acc.assetId, itemLabel: `${acc.asset.name} (${acc.asset.assetTag})`, targetLabel: me.name });
  revalidatePath('/account/accept');
  redirect('/account/accept');
}

export async function declineItemAction(acceptanceId: number) {
  const me = await getCurrentUser();
  if (!me) throw new Error('Unauthorized');
  const ready = await prisma.statusLabel.findFirst({ where: { name: { contains: 'Ready', mode: 'insensitive' } } })
    ?? await prisma.statusLabel.findFirst({ where: { type: 'deployable' } });
  // Same guards as accept, plus the auto-checkin only unassigns the asset
  // while it is still assigned to me — a stale decline must never unassign
  // an asset that now belongs to someone else.
  const acc = await prisma.$transaction(async (tx) => {
    const row = await tx.checkoutAcceptance.findUnique({ where: { id: acceptanceId }, include: { asset: true } });
    if (!row || row.assignedToId !== me.id) throw new Error('Not your acceptance');
    await tx.$queryRaw`SELECT id FROM "Asset" WHERE id = ${row.assetId} FOR UPDATE`;
    const claimed = await tx.checkoutAcceptance.updateMany({
      where: { id: acceptanceId, assignedToId: me.id, acceptedAt: null, declinedAt: null },
      data: { declinedAt: new Date() },
    });
    if (claimed.count !== 1) throw new Error('This acceptance has already been actioned.');
    const unassigned = await tx.asset.updateMany({
      where: { id: row.assetId, assignedToId: me.id },
      data: { assignedToId: null, checkoutToType: null, expectedCheckin: null, lastCheckinAt: new Date(), statusId: ready?.id ?? row.asset.statusId },
    });
    if (unassigned.count !== 1) {
      throw new Error('This item is no longer assigned to you, so it cannot be declined.');
    }
    return row;
  });
  await logAction({ userId: me.id, actionType: 'decline', itemType: 'Asset', itemId: acc.assetId, itemLabel: `${acc.asset.name} (${acc.asset.assetTag})`, note: 'Declined — auto checked in' });
  await notifyAcceptanceResult({ assetLabel: `${acc.asset.name} (${acc.asset.assetTag})`, userName: me.name, accepted: false });
  await fireWebhook('decline', { itemType: 'Asset', itemId: acc.assetId, itemLabel: `${acc.asset.name} (${acc.asset.assetTag})`, targetLabel: me.name });
  revalidatePath('/account/accept');
  redirect('/account/accept');
}

export async function createRequestAction(formData: FormData) {
  const me = await getCurrentUser();
  if (!me) throw new Error('Unauthorized');
  const itemType = String(formData.get('itemType') ?? 'asset');
  if (!['asset', 'model', 'accessory', 'consumable', 'license'].includes(itemType)) {
    throw new Error('Invalid item type');
  }
  const itemId = parseIntOrNull(formData.get('itemId'));
  const itemName = str(formData.get('itemName')) ?? 'Item';
  const req = await prisma.assetRequest.create({
    data: {
      itemType, itemId, itemName, qty: positiveQty(formData), note: str(formData.get('note')), requestedById: me.id,
      startDate: parseDate(formData.get('startDate')), endDate: parseDate(formData.get('endDate')),
    },
  });
  await logAction({ userId: me.id, actionType: 'create', itemType: 'Request', itemId: req.id, itemLabel: itemName });
  revalidatePath('/account/requests');
  redirect('/account/requests');
}

export async function cancelRequestAction(id: number) {
  const me = await getCurrentUser();
  if (!me) throw new Error('Unauthorized');
  const req = await prisma.assetRequest.findUnique({ where: { id } });
  if (!req) throw new Error('Not found');
  if (req.requestedById !== me.id && !hasPermission(me, 'assets.checkout')) throw new Error('You can only cancel your own requests');
  const canceled = await prisma.assetRequest.updateMany({
    where: { id, status: 'pending' },
    data: { status: 'canceled' },
  });
  if (canceled.count !== 1) throw new Error('Only a pending request can be canceled.');
  revalidatePath('/account/requests');
  revalidatePath('/admin/requests');
  redirect('/account/requests');
}

export async function fulfilRequestAction(id: number) {
  const user = await requirePermission('assets.checkout');
  const req = await prisma.assetRequest.findUnique({ where: { id } });
  if (!req) throw new Error('Not found');
  if (req.status !== 'pending') throw new Error('Only a pending request can be fulfilled.');
  // Do not mark a request fulfilled when the requested item cannot actually
  // be checked out; the checkout itself still happens on the checkout page
  // this redirects to (asset/model) or via the module checkout screens.
  if (req.itemId) {
    if (req.itemType === 'asset') {
      const asset = await prisma.asset.findUnique({ where: { id: req.itemId }, include: { status: true } });
      if (!asset || asset.deletedAt || asset.assignedToId || asset.assignedLocationId || asset.assignedAssetId || asset.status.type !== 'deployable') {
        throw new Error('The requested asset is not available for checkout, so the request was left pending.');
      }
    } else if (req.itemType === 'model') {
      const available = await prisma.asset.count({
        where: {
          modelId: req.itemId, deletedAt: null,
          assignedToId: null, assignedLocationId: null, assignedAssetId: null,
          status: { type: 'deployable' },
        },
      });
      if (available < req.qty) {
        throw new Error(`Only ${available} deployable asset(s) of the requested model are available, so the request was left pending.`);
      }
    } else if (req.itemType === 'accessory') {
      const accessory = await prisma.accessory.findUnique({
        where: { id: req.itemId },
        include: { checkouts: { where: { checkedInAt: null } } },
      });
      const remaining = accessory && !accessory.deletedAt
        ? accessory.qty - accessory.checkouts.reduce((sum, c) => sum + c.qty, 0)
        : 0;
      if (remaining < req.qty) {
        throw new Error('Not enough of the requested accessory is available, so the request was left pending.');
      }
    } else if (req.itemType === 'consumable') {
      const consumable = await prisma.consumable.findUnique({ where: { id: req.itemId } });
      if (!consumable || consumable.deletedAt || consumable.qty < req.qty) {
        throw new Error('Not enough of the requested consumable is in stock, so the request was left pending.');
      }
    } else if (req.itemType === 'license') {
      const freeSeats = await prisma.licenseSeat.count({
        where: { licenseId: req.itemId, assetId: null, assignedToId: null },
      });
      if (freeSeats < req.qty) {
        throw new Error('Not enough free license seats are available, so the request was left pending.');
      }
    }
  }
  const fulfilled = await prisma.assetRequest.updateMany({
    where: { id, status: 'pending' },
    data: { status: 'fulfilled', fulfilledById: user.id },
  });
  if (fulfilled.count !== 1) throw new Error('Only a pending request can be fulfilled.');
  await logAction({ userId: user.id, actionType: 'update', itemType: 'Request', itemId: id, itemLabel: req.itemName, note: 'Fulfilled' });
  revalidatePath('/admin/requests');
  if (req.itemType === 'asset' && req.itemId) redirect(`/hardware/${req.itemId}/checkout`);
  if (req.itemType === 'model') redirect(`/hardware?filter=ready`);
  redirect('/admin/requests');
}

export async function cancelRequestAdminAction(id: number) {
  const user = await requirePermission('assets.checkout');
  const canceled = await prisma.assetRequest.updateMany({
    where: { id, status: 'pending' },
    data: { status: 'canceled', fulfilledById: user.id },
  });
  if (canceled.count !== 1) throw new Error('Only a pending request can be canceled.');
  revalidatePath('/admin/requests');
  redirect('/admin/requests');
}

/* ---------------- Settings & API tokens ---------------- */

export async function saveSettingsAction(keys: string[], formData: FormData) {
  await requirePermission('settings.manage');
  for (const key of keys) {
    const v = formData.get(key);
    if (v === null) {
      // checkbox unchecked
      await setSetting(key, '0');
    } else {
      await setSetting(key, String(v));
    }
  }
  revalidatePath('/admin');
  redirect('/admin?saved=1');
}

export async function createApiTokenAction(formData: FormData) {
  const me = await getCurrentUser();
  if (!me) throw new Error('Unauthorized');
  const name = str(formData.get('name')) ?? 'Token';
  const plain = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(plain).digest('hex');
  await prisma.apiToken.create({ data: { userId: me.id, name, tokenHash } });
  redirect(`/account/api-tokens?created=${plain}`);
}

export async function revokeApiTokenAction(id: number) {
  const me = await getCurrentUser();
  if (!me) throw new Error('Unauthorized');
  await prisma.apiToken.deleteMany({ where: { id, userId: me.id } });
  revalidatePath('/account/api-tokens');
  redirect('/account/api-tokens');
}

/* ---------------- Expiration alerts ---------------- */

export async function sendExpirationAlertsAction() {
  const user = await requirePermission('settings.manage');
  const settings = await getSettings();
  const days = parseInt(settings.expiring_alert_days || '30', 10);
  const data = await getExpiringItems(days);
  const total = data.expiringLicenses.length + data.warrantyAssets.length + data.overdueAssets.length;
  const sent = settings.alert_email
    ? await sendMail({
        to: settings.alert_email,
        subject: `erpGEN alerts: ${total} expiring / overdue item(s)`,
        text: formatAlertsSummary(data, days),
      })
    : false;
  await logAction({
    userId: user.id, actionType: 'update', itemType: 'Setting', itemLabel: 'Expiration alerts',
    note: `${total} item(s); email ${sent ? 'sent' : 'not sent (SMTP not configured or no alert email)'} to ${settings.alert_email ?? '—'}`,
  });
  revalidatePath('/admin/alerts');
  redirect(`/admin/alerts?sent=${sent ? '1' : '0'}&total=${total}`);
}

/* ---------------- Clones ---------------- */

export async function cloneLicenseAction(id: number) {
  const user = await requirePermission('licenses.create');
  const src = await prisma.license.findUnique({ where: { id } });
  if (!src) throw new Error('Not found');
  const { id: _omit, createdAt: _c, updatedAt: _u, ...data } = src;
  const copy = await prisma.license.create({ data: { ...data, name: `${src.name} (Copy)` } });
  await prisma.licenseSeat.createMany({ data: Array.from({ length: copy.seats }, () => ({ licenseId: copy.id })) });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'License', itemId: copy.id, itemLabel: copy.name, note: `Cloned from #${id}` });
  revalidatePath('/licenses');
  redirect(`/licenses/${copy.id}`);
}

export async function cloneAccessoryAction(id: number) {
  const user = await requirePermission('accessories.create');
  const src = await prisma.accessory.findUnique({ where: { id } });
  if (!src) throw new Error('Not found');
  const { id: _omit, createdAt: _c, updatedAt: _u, ...data } = src;
  const copy = await prisma.accessory.create({ data: { ...data, name: `${src.name} (Copy)` } });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'Accessory', itemId: copy.id, itemLabel: copy.name, note: `Cloned from #${id}` });
  revalidatePath('/accessories');
  redirect(`/accessories/${copy.id}`);
}

export async function cloneComponentAction(id: number) {
  const user = await requirePermission('components.create');
  const src = await prisma.component.findUnique({ where: { id } });
  if (!src) throw new Error('Not found');
  const { id: _omit, createdAt: _c, updatedAt: _u, ...data } = src;
  const copy = await prisma.component.create({ data: { ...data, name: `${src.name} (Copy)`, serial: null } });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'Component', itemId: copy.id, itemLabel: copy.name, note: `Cloned from #${id}` });
  revalidatePath('/components');
  redirect(`/components/${copy.id}`);
}

export async function cloneConsumableAction(id: number) {
  const user = await requirePermission('consumables.create');
  const src = await prisma.consumable.findUnique({ where: { id } });
  if (!src) throw new Error('Not found');
  const { id: _omit, createdAt: _c, updatedAt: _u, ...data } = src;
  const copy = await prisma.consumable.create({ data: { ...data, name: `${src.name} (Copy)` } });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'Consumable', itemId: copy.id, itemLabel: copy.name, note: `Cloned from #${id}` });
  revalidatePath('/consumables');
  redirect(`/consumables/${copy.id}`);
}

/** Dashboard low-stock "Adjust Qty": add/remove stock for accessories, components, consumables. */
export async function adjustQtyAction(formData: FormData) {
  const user = await requirePermission('accessories.edit');
  const module = String(formData.get('module') ?? '');
  const id = parseInt(String(formData.get('id') ?? ''), 10);
  const delta = parseInt(String(formData.get('delta') ?? ''), 10);
  if (!id || Number.isNaN(delta) || delta === 0) redirect('/');
  if (module === 'accessories') {
    const row = await prisma.accessory.findUnique({ where: { id } });
    if (row) {
      await prisma.accessory.update({ where: { id }, data: { qty: Math.max(0, row.qty + delta) } });
      await logAction({ userId: user.id, actionType: 'update', itemType: 'Accessory', itemId: id, itemLabel: row.name, note: `Quantity adjusted by ${delta > 0 ? '+' : ''}${delta} → ${Math.max(0, row.qty + delta)}` });
    }
  } else if (module === 'components') {
    const row = await prisma.component.findUnique({ where: { id } });
    if (row) {
      await prisma.component.update({ where: { id }, data: { qty: Math.max(0, row.qty + delta) } });
      await logAction({ userId: user.id, actionType: 'update', itemType: 'Component', itemId: id, itemLabel: row.name, note: `Quantity adjusted by ${delta > 0 ? '+' : ''}${delta} → ${Math.max(0, row.qty + delta)}` });
    }
  } else if (module === 'consumables') {
    const row = await prisma.consumable.findUnique({ where: { id } });
    if (row) {
      await prisma.consumable.update({ where: { id }, data: { qty: Math.max(0, row.qty + delta) } });
      await logAction({ userId: user.id, actionType: 'update', itemType: 'Consumable', itemId: id, itemLabel: row.name, note: `Quantity adjusted by ${delta > 0 ? '+' : ''}${delta} → ${Math.max(0, row.qty + delta)}` });
    }
  }
  revalidatePath('/');
  redirect('/');
}


/** Unaccepted Items: email a reminder to each selected acceptance's assignee. */
export async function sendAcceptanceRemindersAction(formData: FormData) {
  await requirePermission('reports.view');
  const ids = formData.getAll('ids').map((v) => parseInt(String(v), 10)).filter((n) => !Number.isNaN(n));
  if (ids.length === 0) redirect('/reports/unaccepted');
  const pending = await prisma.checkoutAcceptance.findMany({
    where: { id: { in: ids }, acceptedAt: null, declinedAt: null },
    include: { asset: true, assignedTo: true },
  });
  const settings = await getSettings();
  const base = settings.app_url || '';
  let sent = 0;
  for (const acc of pending) {
    if (!acc.assignedTo.email) continue;
    const ok = await sendMail({
      to: acc.assignedTo.email,
      subject: `Reminder: please accept ${acc.asset.assetTag}`,
      text: `Hello ${acc.assignedTo.name},\n\nThis is a reminder that ${acc.asset.name} (${acc.asset.assetTag}) was checked out to you and is still waiting for your acceptance.\nPlease review it here: ${base}/account/accept\n\nThank you.`,
    });
    if (ok) sent++;
  }
  redirect(`/reports/unaccepted?reminded=${sent}`);
}

/** Email the signed-in user a list of everything assigned to them. */
export async function emailAssignedListAction() {
  const me = await getCurrentUser();
  if (!me) throw new Error('Unauthorized');
  const [assets, seats, accessories, consumables] = await Promise.all([
    prisma.asset.findMany({ where: { assignedToId: me.id, deletedAt: null }, include: { model: true }, orderBy: { assetTag: 'asc' } }),
    prisma.licenseSeat.findMany({ where: { assignedToId: me.id }, include: { license: true } }),
    prisma.accessoryCheckout.findMany({ where: { assignedToId: me.id, checkedInAt: null }, include: { accessory: true } }),
    prisma.consumableAssignment.findMany({ where: { assignedToId: me.id }, include: { consumable: true } }),
  ]);
  const lines = [
    `Hello ${me.name},`,
    '',
    'Here is the list of items currently assigned to you:',
    '',
    `ASSETS (${assets.length}):`,
    ...assets.map((a) => `- ${a.assetTag} — ${a.name} (${a.model.name})`),
    '',
    `LICENSES (${seats.length}):`,
    ...seats.map((s) => `- ${s.license.name}`),
    '',
    `ACCESSORIES (${accessories.length}):`,
    ...accessories.map((c) => `- ${c.accessory.name} × ${c.qty}`),
    '',
    `CONSUMABLES (${consumables.length}):`,
    ...consumables.map((c) => `- ${c.consumable.name} × ${c.qty}`),
  ];
  await sendMail({ to: me.email, subject: 'Your assigned items list', text: lines.join('\n') });
  redirect('/account/profile?emailed=1');
}
