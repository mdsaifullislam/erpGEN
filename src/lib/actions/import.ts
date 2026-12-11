'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { requirePermission, hashPassword, hasPermission } from '../auth';
import { logAction } from '../log';
import { parseCsv } from '../utils';
import { nextAssetTag } from '../settings';

async function findOrCreate(model: 'category' | 'manufacturer' | 'supplier' | 'location' | 'company' | 'statusLabel', name: string, extra: Record<string, unknown> = {}) {
  if (!name.trim()) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const delegate = (prisma as any)[model];
  const existing = await delegate.findFirst({ where: { name: name.trim() } });
  if (existing) return existing;
  return delegate.create({ data: { name: name.trim(), ...extra } });
}

export async function importAssetsAction(formData: FormData) {
  const user = await requirePermission('import.run');
  const file = formData.get('file');
  if (!(file instanceof File)) throw new Error('Choose a CSV file');
  const text = await file.text();
  const rows = parseCsv(text);
  let created = 0; let skipped = 0;
  const ready = await prisma.statusLabel.findFirst({ where: { type: 'deployable' } });
  for (const r of rows) {
    try {
      const tag = r.asset_tag || (await nextAssetTag());
      const exists = await prisma.asset.findUnique({ where: { assetTag: tag } });
      if (exists) { skipped++; continue; }
      const category = r.category ? await findOrCreate('category', r.category, { type: 'asset' }) : null;
      const manufacturer = r.manufacturer ? await findOrCreate('manufacturer', r.manufacturer) : null;
      let model = null;
      if (r.model) {
        model = await prisma.assetModel.findFirst({ where: { name: r.model } });
        if (!model) {
          model = await prisma.assetModel.create({
            data: { name: r.model, modelNumber: r.model_number || null, categoryId: category?.id ?? null, manufacturerId: manufacturer?.id ?? null },
          });
        }
      }
      if (!model) { skipped++; continue; }
      const status = r.status ? await findOrCreate('statusLabel', r.status, { type: 'deployable' }) : ready;
      if (!status) { skipped++; continue; }
      const supplier = r.supplier ? await findOrCreate('supplier', r.supplier) : null;
      const location = r.location ? await findOrCreate('location', r.location) : null;
      const company = r.company ? await findOrCreate('company', r.company) : null;
      const asset = await prisma.asset.create({
        data: {
          name: r.name || r.asset_name || 'Imported Asset',
          assetTag: tag,
          serial: r.serial || null,
          modelId: model.id,
          statusId: status.id,
          supplierId: supplier?.id ?? null,
          locationId: location?.id ?? null,
          companyId: company?.id ?? null,
          purchaseDate: r.purchase_date ? new Date(r.purchase_date) : null,
          purchaseCost: r.purchase_cost ? parseFloat(r.purchase_cost) : null,
          orderNumber: r.order_number || null,
          warrantyMonths: r.warranty_months ? parseInt(r.warranty_months, 10) : null,
          notes: r.notes || null,
          createdById: user.id,
        },
      });
      await logAction({ userId: user.id, actionType: 'create', itemType: 'Asset', itemId: asset.id, itemLabel: `${asset.name} (${asset.assetTag})`, note: 'CSV import' });
      created++;
    } catch {
      skipped++;
    }
  }
  await recordImport(user.id, file.name || 'assets.csv', 'assets', text, `${created} created, ${skipped} skipped`);
  revalidatePath('/hardware');
  redirect(`/import?assets_created=${created}&assets_skipped=${skipped}`);
}

export async function importUsersAction(formData: FormData) {
  const user = await requirePermission('import.run');
  const file = formData.get('file');
  if (!(file instanceof File)) throw new Error('Choose a CSV file');
  const text = await file.text();
  const rows = parseCsv(text);
  let created = 0; let skipped = 0;
  for (const r of rows) {
    try {
      const email = r.email;
      const username = r.username || (email ? email.split('@')[0] : '');
      if (!email || !username) { skipped++; continue; }
      const exists = await prisma.user.findFirst({ where: { OR: [{ email }, { username }] } });
      if (exists) { skipped++; continue; }
      const dept = r.department
        ? (await prisma.department.findFirst({ where: { name: r.department } })) ?? (await prisma.department.create({ data: { name: r.department } }))
        : null;
      const loc = r.location
        ? (await prisma.location.findFirst({ where: { name: r.location } })) ?? (await prisma.location.create({ data: { name: r.location } }))
        : null;
      const company = r.company ? await findOrCreate('company', r.company) : null;
      const manager = r.manager_username
        ? await prisma.user.findFirst({ where: { username: r.manager_username } })
        : null;
      const createdUser = await prisma.user.create({
        data: {
          name: r.name || r.full_name || username,
          username,
          email,
          passwordHash: await hashPassword(r.password || 'password'),
          // Imported roles are capped at the importer's own level: superadmin rows
          // only from a superadmin, admin rows only from an admin; otherwise 'user'.
          role:
            r.role === 'superadmin' && user.role === 'superadmin' ? 'superadmin'
            : r.role === 'admin' && (user.role === 'superadmin' || user.role === 'admin' || hasPermission(user, 'admin')) ? 'admin'
            : 'user',
          jobTitle: r.job_title || r.title || null,
          phone: r.phone || null,
          employeeNum: r.employee_num || null,
          departmentId: dept?.id ?? null,
          locationId: loc?.id ?? null,
          companyId: company?.id ?? null,
          managerId: manager?.id ?? null,
        },
      });
      await logAction({ userId: user.id, actionType: 'create', itemType: 'User', itemId: createdUser.id, itemLabel: createdUser.name, note: 'CSV import' });
      created++;
    } catch {
      skipped++;
    }
  }
  await recordImport(user.id, file.name || 'users.csv', 'users', text, `${created} created, ${skipped} skipped`);
  revalidatePath('/people');
  redirect(`/import?users_created=${created}&users_skipped=${skipped}`);
}

/** Blank out any password column so stored import files never keep plaintext credentials. */
function redactPasswords(content: string): string {
  const lines = content.split(/\r?\n/);
  if (!lines.length) return content;
  const splitRow = (line: string): string[] => {
    const out: string[] = []; let cur = ''; let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inQ) {
        if (c === '"' && line[i + 1] === '"') { cur += '""'; i++; }
        else if (c === '"') { inQ = false; cur += c; }
        else cur += c;
      } else if (c === '"') { inQ = true; cur += c; }
      else if (c === ',') { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out;
  };
  const header = splitRow(lines[0]).map((h) => h.trim().replace(/^"|"$/g, '').toLowerCase());
  const pwIdx = header.map((h, i) => (h === 'password' ? i : -1)).filter((i) => i >= 0);
  if (!pwIdx.length) return content;
  return lines.map((line, li) => {
    if (li === 0 || !line.trim()) return line;
    const cells = splitRow(line);
    for (const i of pwIdx) if (i < cells.length) cells[i] = '';
    return cells.join(',');
  }).join('\n');
}

/** Record an uploaded CSV in the import library so it can be re-run or deleted later. */
async function recordImport(userId: number, filename: string, type: string, content: string, _result: string) {
  void _result;
  const stored = redactPasswords(content);
  await prisma.importFile.create({ data: { name: filename, kind: type, size: stored.length, content: stored, uploadedById: userId } }).catch(() => null);
}

type ItemRow = Record<string, string>;

async function importItemRows(type: string, rows: ItemRow[], userId: number): Promise<{ created: number; skipped: number }> {
  let created = 0; let skipped = 0;
  for (const r of rows) {
    try {
      const name = r.name;
      if (!name) { skipped++; continue; }
      const catType = type === 'accessories' ? 'accessory' : type.slice(0, -1);
      const category = r.category ? await findOrCreate('category', r.category, { type: catType }) : null;
      const manufacturer = r.manufacturer ? await findOrCreate('manufacturer', r.manufacturer) : null;
      const supplier = r.supplier ? await findOrCreate('supplier', r.supplier) : null;
      const location = r.location ? await findOrCreate('location', r.location) : null;
      const company = r.company ? await findOrCreate('company', r.company) : null;
      const base = {
        name,
        categoryId: category?.id ?? null,
        manufacturerId: manufacturer?.id ?? null,
        supplierId: supplier?.id ?? null,
        locationId: location?.id ?? null,
        companyId: company?.id ?? null,
        purchaseDate: r.purchase_date ? new Date(r.purchase_date) : null,
        purchaseCost: r.purchase_cost ? parseFloat(r.purchase_cost) : null,
        orderNumber: r.order_number || null,
        notes: r.notes || null,
      };
      if (type === 'accessories') {
        await prisma.accessory.create({ data: { ...base, qty: r.qty ? parseInt(r.qty, 10) : 0, minQty: r.min_qty ? parseInt(r.min_qty, 10) : null, modelNumber: r.model_number || null } });
      } else if (type === 'components') {
        const { manufacturerId: _m, supplierId: _s, ...compBase } = base;
        void _m; void _s;
        await prisma.component.create({ data: { ...compBase, qty: r.qty ? parseInt(r.qty, 10) : 0, minQty: r.min_qty ? parseInt(r.min_qty, 10) : null, serial: r.serial || null } });
      } else if (type === 'consumables') {
        await prisma.consumable.create({ data: { ...base, qty: r.qty ? parseInt(r.qty, 10) : 0, minQty: r.min_qty ? parseInt(r.min_qty, 10) : null, itemNo: r.item_no || null, modelNumber: r.model_number || null } });
      } else if (type === 'licenses') {
        const seats = r.seats ? parseInt(r.seats, 10) : 1;
        const license = await prisma.license.create({
          data: {
            ...base,
            productKey: r.product_key || null,
            seats,
            expirationDate: r.expiration_date ? new Date(r.expiration_date) : null,
            terminationDate: r.termination_date ? new Date(r.termination_date) : null,
          },
        });
        const seatRows = Array.from({ length: seats }, () => ({ licenseId: license.id }));
        if (seatRows.length) await prisma.licenseSeat.createMany({ data: seatRows });
      } else {
        skipped++; continue;
      }
      await logAction({ userId, actionType: 'create', itemType: type, itemLabel: name, note: 'CSV import' });
      created++;
    } catch {
      skipped++;
    }
  }
  return { created, skipped };
}

/** Generic CSV import for accessories / components / consumables / licenses. */
export async function importItemsAction(type: string, formData: FormData) {
  const user = await requirePermission('import.run');
  const file = formData.get('file');
  if (!(file instanceof File)) throw new Error('Choose a CSV file');
  const text = await file.text();
  const { created, skipped } = await importItemRows(type, parseCsv(text), user.id);
  await recordImport(user.id, file.name || `${type}.csv`, type, text, `${created} created, ${skipped} skipped`);
  revalidatePath('/import');
  redirect(`/import?${type}_created=${created}&${type}_skipped=${skipped}`);
}

/** Re-run a stored import file from the library. */
export async function importStoredFileAction(id: number) {
  const user = await requirePermission('import.run');
  const stored = await prisma.importFile.findUnique({ where: { id } });
  if (!stored) redirect('/import');
  const rows = parseCsv(stored!.content);
  if (stored!.kind === 'assets' || stored!.kind === 'users') {
    redirect('/import?note=stored-rerun-items-only');
  }
  const { created, skipped } = await importItemRows(stored!.kind, rows, user.id);
  revalidatePath('/import');
  redirect(`/import?${stored!.kind}_created=${created}&${stored!.kind}_skipped=${skipped}`);
}

export async function deleteImportFileAction(id: number) {
  await requirePermission('import.run');
  await prisma.importFile.delete({ where: { id } });
  revalidatePath('/import');
}
