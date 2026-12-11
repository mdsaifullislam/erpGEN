'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { randomBytes, createHash } from 'crypto';
import { prisma } from '../prisma';
import { requirePermission, getCurrentUser, hashPassword, hasPermission, expandPermissions } from '../auth';
import { logAction } from '../log';
import { setSetting, getSettings, passwordPolicyError, DEFAULT_SETTINGS, isSecretSettingKey } from '../settings';
import { parseDate, parseFloatOrNull, parseIntOrNull, str } from '../utils';
import { notifyCheckout, notifyAcceptanceResult, fireWebhook, sendMail } from '../mail';
import { getExpiringItems, formatAlertsSummary } from '../alerts';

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
  const seats = parseIntOrNull(formData.get('seats')) ?? 1;
  const license = await prisma.license.create({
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
  await prisma.licenseSeat.createMany({ data: Array.from({ length: seats }, () => ({ licenseId: license.id })) });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'License', itemId: license.id, itemLabel: license.name });
  revalidatePath('/licenses');
  redirect(`/licenses/${license.id}`);
}

export async function updateLicenseAction(id: number, formData: FormData) {
  const user = await requirePermission('licenses.edit');
  const license = await prisma.license.findUnique({ where: { id }, include: { licenseSeats: true } });
  if (!license) throw new Error('Not found');
  await guardLicenseKey(str(formData.get('productKey')), id);
  const seats = parseIntOrNull(formData.get('seats')) ?? license.seats;
  await prisma.license.update({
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
  const diff = seats - license.licenseSeats.length;
  if (diff > 0) {
    await prisma.licenseSeat.createMany({ data: Array.from({ length: diff }, () => ({ licenseId: id })) });
  } else if (diff < 0) {
    const free = license.licenseSeats.filter((s) => !s.assetId && !s.assignedToId).slice(0, -diff);
    await prisma.licenseSeat.deleteMany({ where: { id: { in: free.map((s) => s.id) } } });
  }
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
  if (toType === 'asset') {
    const assetId = parseIntOrNull(formData.get('assetId'));
    if (!assetId) throw new Error('Select an asset');
    const asset = await prisma.asset.findUnique({ where: { id: assetId } });
    await prisma.licenseSeat.update({ where: { id: seatId }, data: { assetId, assignedToId: null } });
    targetLabel = asset ? `${asset.name} (${asset.assetTag})` : null; targetType = 'Asset'; targetId = assetId;
  } else {
    const uid = parseIntOrNull(formData.get('userId'));
    if (!uid) throw new Error('Select a user');
    const target = await prisma.user.findUnique({ where: { id: uid } });
    await prisma.licenseSeat.update({ where: { id: seatId }, data: { assignedToId: uid, assetId: null } });
    targetLabel = target?.name ?? null; targetType = 'User'; targetId = uid;
    await notifyCheckout({ toEmail: target?.email ?? null, itemLabel: `License seat: ${seat.license.name}`, targetName: target?.name });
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
  await prisma.licenseSeat.update({ where: { id: seatId }, data: { assignedToId: null, assetId: null } });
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
  const qty = parseIntOrNull(formData.get('qty')) ?? 1;
  if (!uid) throw new Error('Select a user');
  const accessory = await prisma.accessory.findUnique({ where: { id }, include: { checkouts: { where: { checkedInAt: null } } } });
  if (!accessory) throw new Error('Not found');
  const used = accessory.checkouts.reduce((s, c) => s + c.qty, 0);
  if (qty > accessory.qty - used) throw new Error('Not enough remaining');
  const target = await prisma.user.findUnique({ where: { id: uid } });
  await prisma.accessoryCheckout.create({ data: { accessoryId: id, assignedToId: uid, qty, note: str(formData.get('note')), createdById: user.id } });
  await logAction({ userId: user.id, actionType: 'checkout', itemType: 'Accessory', itemId: id, itemLabel: accessory.name, targetType: 'User', targetId: uid, targetLabel: target?.name, note: `Qty ${qty}` });
  await notifyCheckout({ toEmail: target?.email ?? null, itemLabel: `${accessory.name} × ${qty}`, targetName: target?.name });
  await fireWebhook('checkout', { itemType: 'Accessory', itemId: id, itemLabel: accessory.name, targetType: 'User', targetId: uid, targetLabel: target?.name, checkedOutBy: user.name });
  revalidatePath(`/accessories/${id}`);
  redirect(`/accessories/${id}`);
}

export async function checkinAccessoryAction(checkoutId: number, accessoryId: number) {
  const user = await requirePermission('accessories.checkout');
  const co = await prisma.accessoryCheckout.findUnique({ where: { id: checkoutId }, include: { accessory: true, assignedTo: true } });
  if (!co) throw new Error('Not found');
  await prisma.accessoryCheckout.update({ where: { id: checkoutId }, data: { checkedInAt: new Date() } });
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
  const qty = parseIntOrNull(formData.get('qty')) ?? 1;
  if (!assetId) throw new Error('Select an asset');
  const component = await prisma.component.findUnique({ where: { id }, include: { assets: true } });
  if (!component) throw new Error('Not found');
  const used = component.assets.reduce((s, a) => s + a.qty, 0);
  const existing = component.assets.find((a) => a.assetId === assetId);
  if (used - (existing?.qty ?? 0) + qty > component.qty) throw new Error('Not enough remaining');
  await prisma.componentAsset.upsert({
    where: { componentId_assetId: { componentId: id, assetId } },
    create: { componentId: id, assetId, qty },
    update: { qty },
  });
  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  await logAction({ userId: user.id, actionType: 'checkout', itemType: 'Component', itemId: id, itemLabel: component.name, targetType: 'Asset', targetId: assetId, targetLabel: asset ? `${asset.name} (${asset.assetTag})` : null, note: `Qty ${qty}` });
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
  const qty = parseIntOrNull(formData.get('qty')) ?? 1;
  if (!uid) throw new Error('Select a user');
  const consumable = await prisma.consumable.findUnique({ where: { id } });
  if (!consumable) throw new Error('Not found');
  if (qty > consumable.qty) throw new Error('Not enough remaining');
  const target = await prisma.user.findUnique({ where: { id: uid } });
  await prisma.$transaction([
    prisma.consumable.update({ where: { id }, data: { qty: consumable.qty - qty } }),
    prisma.consumableAssignment.create({ data: { consumableId: id, assignedToId: uid, qty, note: str(formData.get('note')), createdById: user.id } }),
  ]);
  await logAction({ userId: user.id, actionType: 'checkout', itemType: 'Consumable', itemId: id, itemLabel: consumable.name, targetType: 'User', targetId: uid, targetLabel: target?.name, note: `Qty ${qty}` });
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
  const qty = parseIntOrNull(formData.get('qty')) ?? 1;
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
  const kit = await prisma.kit.findUnique({
    where: { id: kitId },
    include: { models: true, licenses: true, accessories: true, consumables: true, components: true },
  });
  if (!kit) throw new Error('Kit not found');
  const target = await prisma.user.findUnique({ where: { id: uid } });
  const deployed = await prisma.statusLabel.findFirst({ where: { type: 'deployable', name: { contains: 'Deployed', mode: 'insensitive' } } })
    ?? await prisma.statusLabel.findFirst({ where: { type: 'deployable' } });
  const summary: string[] = [];

  for (const km of kit.models) {
    for (let i = 0; i < km.qty; i++) {
      const asset = await prisma.asset.findFirst({
        where: { modelId: km.modelId, deletedAt: null, assignedToId: null, assignedLocationId: null, assignedAssetId: null, status: { type: 'deployable' } },
        orderBy: { id: 'asc' },
      });
      if (!asset) { summary.push(`No deployable asset for model #${km.modelId}`); break; }
      await prisma.asset.update({ where: { id: asset.id }, data: { assignedToId: uid, checkoutToType: 'user', statusId: deployed?.id ?? asset.statusId, lastCheckoutAt: new Date() } });
      await logAction({ userId: user.id, actionType: 'checkout', itemType: 'Asset', itemId: asset.id, itemLabel: `${asset.name} (${asset.assetTag})`, targetType: 'User', targetId: uid, targetLabel: target?.name, note: `Kit: ${kit.name}` });
      summary.push(`Asset ${asset.assetTag}`);
    }
  }
  for (const kl of kit.licenses) {
    for (let i = 0; i < kl.qty; i++) {
      const seat = await prisma.licenseSeat.findFirst({ where: { licenseId: kl.licenseId, assetId: null, assignedToId: null }, orderBy: { id: 'asc' } });
      if (!seat) { summary.push(`No free seat for license #${kl.licenseId}`); break; }
      await prisma.licenseSeat.update({ where: { id: seat.id }, data: { assignedToId: uid } });
      summary.push(`License seat #${seat.id}`);
    }
  }
  for (const ka of kit.accessories) {
    const accessory = await prisma.accessory.findUnique({ where: { id: ka.accessoryId }, include: { checkouts: { where: { checkedInAt: null } } } });
    if (!accessory) continue;
    const remaining = accessory.qty - accessory.checkouts.reduce((s, c) => s + c.qty, 0);
    const qty = Math.min(ka.qty, remaining);
    if (qty > 0) {
      await prisma.accessoryCheckout.create({ data: { accessoryId: ka.accessoryId, assignedToId: uid, qty, createdById: user.id, note: `Kit: ${kit.name}` } });
      summary.push(`Accessory ${accessory.name} × ${qty}`);
    }
  }
  for (const kc of kit.consumables) {
    const consumable = await prisma.consumable.findUnique({ where: { id: kc.consumableId } });
    if (!consumable) continue;
    const qty = Math.min(kc.qty, consumable.qty);
    if (qty > 0) {
      await prisma.consumable.update({ where: { id: kc.consumableId }, data: { qty: consumable.qty - qty } });
      await prisma.consumableAssignment.create({ data: { consumableId: kc.consumableId, assignedToId: uid, qty, createdById: user.id, note: `Kit: ${kit.name}` } });
      summary.push(`Consumable ${consumable.name} × ${qty}`);
    }
  }
  await logAction({ userId: user.id, actionType: 'checkout', itemType: 'Kit', itemId: kitId, itemLabel: kit.name, targetType: 'User', targetId: uid, targetLabel: target?.name, note: summary.join('; ') });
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

const isAdminActor = (u: { role: string; groups?: { group: { permissions: unknown } }[] }) =>
  u.role === 'superadmin' || u.role === 'admin' || hasPermission(u, 'admin');

export async function saveUserAction(id: number | null, formData: FormData) {
  const user = await requirePermission(id ? 'users.edit' : 'users.create');
  const target = id ? await prisma.user.findUnique({ where: { id }, include: { groups: true } }) : null;
  if (id && !target) throw new Error('User not found');
  // A superadmin account can only be edited (password reset, deactivation, role) by a superadmin.
  if (target?.role === 'superadmin' && user.role !== 'superadmin') {
    throw new Error('Only a superadmin can edit a superadmin account.');
  }
  // Role assignment is capped at the actor's own level.
  const requestedRoleRaw = str(formData.get('role')) ?? target?.role ?? 'user';
  const requestedRole = ['superadmin', 'admin', 'user'].includes(requestedRoleRaw) ? requestedRoleRaw : 'user';
  if (requestedRole !== (target?.role ?? 'user')) {
    if (requestedRole === 'superadmin' && user.role !== 'superadmin') throw new Error('Only a superadmin can grant the superadmin role.');
    if (requestedRole === 'admin' && !isAdminActor(user)) throw new Error('Only an admin can grant the admin role.');
    if (target && target.id === user.id) throw new Error('You cannot change your own role.');
  }
  if (target && target.id === user.id && formData.get('activated') !== 'on') {
    throw new Error('You cannot deactivate your own account.');
  }
  const groupIds = [...new Set(formData.getAll('groupIds').map((v) => parseInt(String(v), 10)).filter((n) => !Number.isNaN(n)))];
  // Newly assigned groups are capped at the actor's own permissions (superadmin exempt).
  // Groups the target already had are left alone so unrelated edits are not blocked.
  if (user.role !== 'superadmin' && groupIds.length) {
    const existingIds = new Set((target?.groups ?? []).map((g) => g.groupId));
    const addedIds = groupIds.filter((gid) => !existingIds.has(gid));
    if (addedIds.length) {
      const added = await prisma.group.findMany({ where: { id: { in: addedIds } } });
      for (const g of added) {
        const perms = Array.isArray(g.permissions) ? g.permissions.filter((x): x is string => typeof x === 'string') : [];
        for (const key of expandPermissions(perms)) {
          if (!hasPermission(user, key)) {
            throw new Error(`You cannot assign group "${g.name}": it grants "${key}", which you do not hold.`);
          }
        }
      }
    }
  }
  if (groupIds.length) {
    const found = await prisma.group.count({ where: { id: { in: groupIds } } });
    if (found !== groupIds.length) throw new Error('One or more selected groups do not exist.');
  }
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
    role: requestedRole,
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
  if (!id && !password) throw new Error('Password is required for new users');
  // User write + membership sync are atomic: a failure must not leave a
  // password/role change persisted with memberships stripped (or vice versa).
  const savedId = await prisma.$transaction(async (tx) => {
    let uid: number;
    if (id) {
      await tx.user.update({ where: { id }, data });
      uid = id;
    } else {
      const created = await tx.user.create({ data: data as never });
      uid = created.id;
    }
    await tx.groupUser.deleteMany({ where: { userId: uid } });
    if (groupIds.length) {
      await tx.groupUser.createMany({ data: groupIds.map((groupId) => ({ userId: uid, groupId })), skipDuplicates: true });
    }
    return uid;
  });
  await logAction({ userId: user.id, actionType: id ? 'update' : 'create', itemType: 'User', itemId: savedId, itemLabel: String(data.name) });
  revalidatePath('/people');
  redirect(`/people/${savedId}`);
}

export async function deleteUserAction(id: number) {
  const user = await requirePermission('users.delete');
  if (id === user.id) throw new Error('You cannot delete your own account.');
  const target = await prisma.user.findUnique({ where: { id } });
  if (target?.role === 'superadmin' && user.role !== 'superadmin') {
    throw new Error('Only a superadmin can delete a superadmin account.');
  }
  await prisma.user.update({ where: { id }, data: { deletedAt: new Date() } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'User', itemId: id, itemLabel: target?.name });
  revalidatePath('/people');
  redirect('/people');
}

export async function restoreUserAction(id: number) {
  const user = await requirePermission('users.delete');
  const target = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  if (target?.role === 'superadmin' && user.role !== 'superadmin') {
    throw new Error('Only a superadmin can restore a superadmin account.');
  }
  await prisma.user.update({ where: { id }, data: { deletedAt: null } });
  await logAction({ userId: user.id, actionType: 'restore', itemType: 'User', itemId: id });
  revalidatePath('/people');
  redirect('/people?filter=deleted');
}

/* ---------------- Acceptances & Requests ---------------- */

export async function acceptItemAction(acceptanceId: number, formData: FormData) {
  const me = await getCurrentUser();
  if (!me) throw new Error('Unauthorized');
  const acc = await prisma.checkoutAcceptance.findUnique({ where: { id: acceptanceId }, include: { asset: true } });
  if (!acc || acc.assignedToId !== me.id) throw new Error('Not your acceptance');
  const signature = str(formData.get('signatureName'));
  await prisma.checkoutAcceptance.update({ where: { id: acceptanceId }, data: { acceptedAt: new Date(), signatureName: signature } });
  await logAction({ userId: me.id, actionType: 'accept', itemType: 'Asset', itemId: acc.assetId, itemLabel: `${acc.asset.name} (${acc.asset.assetTag})`, note: signature ? `Signed: ${signature}` : null });
  await notifyAcceptanceResult({ assetLabel: `${acc.asset.name} (${acc.asset.assetTag})`, userName: me.name, accepted: true });
  await fireWebhook('accept', { itemType: 'Asset', itemId: acc.assetId, itemLabel: `${acc.asset.name} (${acc.asset.assetTag})`, targetLabel: me.name });
  revalidatePath('/account/accept');
  redirect('/account/accept');
}

export async function declineItemAction(acceptanceId: number) {
  const me = await getCurrentUser();
  if (!me) throw new Error('Unauthorized');
  const acc = await prisma.checkoutAcceptance.findUnique({ where: { id: acceptanceId }, include: { asset: true } });
  if (!acc || acc.assignedToId !== me.id) throw new Error('Not your acceptance');
  await prisma.checkoutAcceptance.update({ where: { id: acceptanceId }, data: { declinedAt: new Date() } });
  const ready = await prisma.statusLabel.findFirst({ where: { name: { contains: 'Ready', mode: 'insensitive' } } })
    ?? await prisma.statusLabel.findFirst({ where: { type: 'deployable' } });
  await prisma.asset.update({
    where: { id: acc.assetId },
    data: { assignedToId: null, checkoutToType: null, expectedCheckin: null, lastCheckinAt: new Date(), statusId: ready?.id ?? acc.asset.statusId },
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
  const itemId = parseIntOrNull(formData.get('itemId'));
  const itemName = str(formData.get('itemName')) ?? 'Item';
  const req = await prisma.assetRequest.create({
    data: {
      itemType, itemId, itemName, qty: parseIntOrNull(formData.get('qty')) ?? 1, note: str(formData.get('note')), requestedById: me.id,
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
  await prisma.assetRequest.update({ where: { id }, data: { status: 'canceled' } });
  revalidatePath('/account/requests');
  revalidatePath('/admin/requests');
  redirect('/account/requests');
}

export async function fulfilRequestAction(id: number) {
  const user = await requirePermission('assets.checkout');
  const req = await prisma.assetRequest.findUnique({ where: { id } });
  if (!req) throw new Error('Not found');
  await prisma.assetRequest.update({ where: { id }, data: { status: 'fulfilled', fulfilledById: user.id } });
  await logAction({ userId: user.id, actionType: 'update', itemType: 'Request', itemId: id, itemLabel: req.itemName, note: 'Fulfilled' });
  revalidatePath('/admin/requests');
  if (req.itemType === 'asset' && req.itemId) redirect(`/hardware/${req.itemId}/checkout`);
  if (req.itemType === 'model') redirect(`/hardware?filter=ready`);
  redirect('/admin/requests');
}

export async function cancelRequestAdminAction(id: number) {
  const user = await requirePermission('assets.checkout');
  await prisma.assetRequest.update({ where: { id }, data: { status: 'canceled', fulfilledById: user.id } });
  revalidatePath('/admin/requests');
  redirect('/admin/requests');
}

/* ---------------- Settings & API tokens ---------------- */

// Settings that only a superadmin may change: auth/security policy, SSO/LDAP/Google
// credentials, raw branding code (rendered as HTML/CSS), the whole SMTP endpoint
// (repointing smtp_host makes the mailer authenticate to an attacker's server with
// the stored password and deliver password-reset links through it), the webhook
// endpoint (SSRF/event exfiltration), alert/CC recipients, and sync adapters.
const SUPERADMIN_SETTING_PREFIXES = ['password_', 'ldap_', 'saml_', 'google_', 'smtp_', 'webhook_'];
const SUPERADMIN_SETTING_KEYS = new Set([
  'two_factor_setting', 'remote_user_login',
  'custom_css', 'custom_header_code', 'custom_footer_code',
  'sync_adapters', 'alert_email', 'admin_cc_email',
]);
// Written only by the branding upload action; accepting them here would let a
// settings manager publish any uploaded file unauthenticated as the site logo.
const NON_FORM_SETTING_KEYS = new Set(['site_logo_file_id', 'favicon_file_id']);
const isSuperadminSetting = (key: string) =>
  SUPERADMIN_SETTING_KEYS.has(key) || SUPERADMIN_SETTING_PREFIXES.some((pre) => key.startsWith(pre));

export async function saveSettingsAction(keys: string[], formData: FormData) {
  const user = await requirePermission('settings.manage');
  const current = user.role === 'superadmin' ? null : await getSettings();
  for (const key of keys) {
    // Whitelist: only known setting keys may be written (no arbitrary key injection).
    if (!(key in DEFAULT_SETTINGS)) throw new Error(`Unknown setting: ${key}`);
    if (NON_FORM_SETTING_KEYS.has(key)) throw new Error(`Setting "${key}" can only be changed via the branding upload.`);
    if (current && isSuperadminSetting(key)) {
      // Forms submit every field in a section; only block actual changes by non-superadmins.
      const v = formData.get(key);
      const next = v === null ? '0' : String(v);
      // Secret fields render blank for non-superadmins: blank means unchanged.
      if (isSecretSettingKey(key) && next === '') continue;
      // '' (never set) and '0' (unchecked checkbox) are the same value.
      const cur = current[key] ?? '';
      if (next !== cur && !(next === '0' && cur === '')) {
        throw new Error(`Only a superadmin can change the "${key}" setting.`);
      }
    }
  }
  for (const key of keys) {
    const v = formData.get(key);
    // Blank secret from a non-superadmin = unchanged (value was masked, not cleared).
    if (current && isSecretSettingKey(key) && (v === null || String(v) === '')) continue;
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
