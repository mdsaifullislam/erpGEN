import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, hasPermission } from '@/lib/auth';
import { toCsv, fmtDate, currentValue } from '@/lib/utils';

export const dynamic = 'force-dynamic';

function csvResponse(filename: string, rows: (string | number | null | undefined)[][]) {
  return new NextResponse(toCsv(rows), {
    headers: { 'Content-Type': 'text/csv', 'Content-Disposition': `attachment; filename="${filename}"` },
  });
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const module_ = req.nextUrl.searchParams.get('module') ?? 'assets';

  // Exports carry the same data as the module pages (license keys, people PII,
  // costs, activity log), so they need the same view permission — or
  // reports.view for the report-style exports. login-attempts stays
  // superadmin-only below; settings-* is checked against the entity below.
  const EXPORT_PERMISSIONS: Record<string, string[]> = {
    assets: ['assets.view', 'reports.view'],
    custom: ['reports.view'],
    'custom-components': ['reports.view'],
    'custom-consumables': ['reports.view'],
    licenses: ['licenses.view', 'reports.view'],
    accessories: ['accessories.view', 'reports.view'],
    components: ['components.view', 'reports.view'],
    consumables: ['consumables.view', 'reports.view'],
    people: ['users.view', 'reports.view'],
    maintenances: ['maintenances.view', 'reports.view'],
    activity: ['reports.view'],
    depreciation: ['reports.view'],
    'license-report': ['reports.view'],
  };
  if (!module_.startsWith('settings-') && module_ !== 'login-attempts') {
    const allowed = EXPORT_PERMISSIONS[module_];
    if (!allowed) return NextResponse.json({ error: 'Unknown module' }, { status: 400 });
    if (!allowed.some((k) => hasPermission(user, k))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  if (module_ === 'assets' || module_ === 'custom') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = { deletedAt: null };
    const status = req.nextUrl.searchParams.get('status');
    const category = req.nextUrl.searchParams.get('category');
    const location = req.nextUrl.searchParams.get('location');
    if (status) where.statusId = parseInt(status, 10);
    if (location) where.locationId = parseInt(location, 10);
    if (category) where.model = { categoryId: parseInt(category, 10) };
    const assets = await prisma.asset.findMany({
      where,
      include: { model: { include: { category: true, manufacturer: true } }, status: true, location: true, company: true, supplier: true, assignedTo: true },
      orderBy: { id: 'asc' },
      take: 5000,
    });
    const allCols: Record<string, { label: string; get: (a: (typeof assets)[number]) => string | number | null }> = {
      assetTag: { label: 'Asset Tag', get: (a) => a.assetTag },
      name: { label: 'Name', get: (a) => a.name },
      serial: { label: 'Serial', get: (a) => a.serial },
      model: { label: 'Model', get: (a) => a.model.name },
      category: { label: 'Category', get: (a) => a.model.category?.name ?? '' },
      manufacturer: { label: 'Manufacturer', get: (a) => a.model.manufacturer?.name ?? '' },
      status: { label: 'Status', get: (a) => a.status.name },
      location: { label: 'Location', get: (a) => a.location?.name ?? '' },
      company: { label: 'Company', get: (a) => a.company?.name ?? '' },
      supplier: { label: 'Supplier', get: (a) => a.supplier?.name ?? '' },
      assignedTo: { label: 'Checked Out To', get: (a) => a.assignedTo?.name ?? '' },
      purchaseDate: { label: 'Purchase Date', get: (a) => fmtDate(a.purchaseDate) },
      purchaseCost: { label: 'Purchase Cost', get: (a) => a.purchaseCost },
      orderNumber: { label: 'Order Number', get: (a) => a.orderNumber },
      warrantyMonths: { label: 'Warranty Months', get: (a) => a.warrantyMonths },
      expectedCheckin: { label: 'Expected Checkin', get: (a) => fmtDate(a.expectedCheckin) },
      nextAuditDate: { label: 'Next Audit Date', get: (a) => fmtDate(a.nextAuditDate) },
    };
    const requested = (req.nextUrl.searchParams.get('cols') ?? '').split(',').filter((c) => allCols[c]);
    const cols = module_ === 'custom' && requested.length ? requested : Object.keys(allCols);
    return csvResponse('assets.csv', [
      cols.map((c) => allCols[c].label),
      ...assets.map((a) => cols.map((c) => allCols[c].get(a))),
    ]);
  }

  if (module_ === 'custom-components' || module_ === 'custom-consumables') {
    const isComp = module_ === 'custom-components';
    const category = req.nextUrl.searchParams.get('category');
    const location = req.nextUrl.searchParams.get('location');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = { deletedAt: null };
    if (category) where.categoryId = parseInt(category, 10);
    if (location) where.locationId = parseInt(location, 10);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const items: any[] = isComp
      ? await prisma.component.findMany({ where, include: { category: true, location: true, company: true, assets: true }, orderBy: { id: 'asc' }, take: 5000 })
      : await prisma.consumable.findMany({ where, include: { category: true, location: true, company: true, supplier: true }, orderBy: { id: 'asc' }, take: 5000 });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const allCols: Record<string, { label: string; get: (x: any) => string | number | null }> = {
      name: { label: 'Name', get: (x) => x.name },
      serial: { label: 'Serial', get: (x) => x.serial ?? '' },
      itemNo: { label: 'Item No.', get: (x) => x.itemNo ?? '' },
      category: { label: 'Category', get: (x) => x.category?.name ?? '' },
      location: { label: 'Location', get: (x) => x.location?.name ?? '' },
      company: { label: 'Company', get: (x) => x.company?.name ?? '' },
      supplier: { label: 'Supplier', get: (x) => x.supplier?.name ?? '' },
      qty: { label: 'Qty Total', get: (x) => x.qty },
      remaining: { label: 'Remaining', get: (x) => (isComp ? x.qty - (x.assets ?? []).reduce((t: number, a: { qty: number }) => t + a.qty, 0) : x.qty) },
      minQty: { label: 'Min Qty', get: (x) => x.minQty },
      purchaseCost: { label: 'Purchase Cost', get: (x) => x.purchaseCost },
      purchaseDate: { label: 'Purchase Date', get: (x) => fmtDate(x.purchaseDate) },
      orderNumber: { label: 'Order Number', get: (x) => x.orderNumber ?? '' },
    };
    const requested = (req.nextUrl.searchParams.get('cols') ?? '').split(',').filter((c) => allCols[c]);
    const cols = requested.length ? requested : Object.keys(allCols);
    return csvResponse(isComp ? 'components.csv' : 'consumables.csv', [
      cols.map((c) => allCols[c].label),
      ...items.map((x) => cols.map((c) => allCols[c].get(x))),
    ]);
  }

  if (module_ === 'licenses') {
    const licenses = await prisma.license.findMany({ include: { manufacturer: true, category: true, licenseSeats: true }, orderBy: { id: 'asc' } });
    return csvResponse('licenses.csv', [
      ['Name', 'Product Key', 'Category', 'Manufacturer', 'Seats', 'Available', 'Purchase Date', 'Expiration'],
      ...licenses.map((l) => [l.name, l.productKey, l.category?.name ?? '', l.manufacturer?.name ?? '', l.seats, l.seats - l.licenseSeats.filter((s) => s.assetId || s.assignedToId).length, fmtDate(l.purchaseDate), fmtDate(l.expirationDate)]),
    ]);
  }

  if (module_ === 'accessories') {
    const items = await prisma.accessory.findMany({ include: { category: true, location: true, checkouts: true }, orderBy: { id: 'asc' } });
    return csvResponse('accessories.csv', [
      ['Name', 'Category', 'Model No.', 'Location', 'Qty', 'Remaining', 'Purchase Cost', 'Purchase Date'],
      ...items.map((a) => [a.name, a.category?.name ?? '', a.modelNumber, a.location?.name ?? '', a.qty, a.qty - a.checkouts.filter((c) => !c.checkedInAt).reduce((s, c) => s + c.qty, 0), a.purchaseCost, fmtDate(a.purchaseDate)]),
    ]);
  }

  if (module_ === 'components') {
    const items = await prisma.component.findMany({ include: { category: true, location: true, assets: true }, orderBy: { id: 'asc' } });
    return csvResponse('components.csv', [
      ['Name', 'Serial', 'Category', 'Location', 'Qty', 'Remaining', 'Purchase Cost'],
      ...items.map((c) => [c.name, c.serial, c.category?.name ?? '', c.location?.name ?? '', c.qty, c.qty - c.assets.reduce((s, a) => s + a.qty, 0), c.purchaseCost]),
    ]);
  }

  if (module_ === 'consumables') {
    const items = await prisma.consumable.findMany({ include: { category: true, location: true }, orderBy: { id: 'asc' } });
    return csvResponse('consumables.csv', [
      ['Name', 'Category', 'Model No.', 'Item No.', 'Location', 'Qty Remaining', 'Min QTY', 'Purchase Cost'],
      ...items.map((c) => [c.name, c.category?.name ?? '', c.modelNumber, c.itemNo, c.location?.name ?? '', c.qty, c.minQty, c.purchaseCost]),
    ]);
  }

  if (module_ === 'people') {
    const users = await prisma.user.findMany({ where: { deletedAt: null }, include: { department: true, location: true }, orderBy: { id: 'asc' } });
    return csvResponse('people.csv', [
      ['Name', 'Username', 'Email', 'Role', 'Job Title', 'Phone', 'Employee No.', 'Department', 'Location'],
      ...users.map((u) => [u.name, u.username, u.email, u.role, u.jobTitle, u.phone, u.employeeNum, u.department?.name ?? '', u.location?.name ?? '']),
    ]);
  }

  if (module_ === 'maintenances') {
    const items = await prisma.maintenance.findMany({ include: { asset: true, type: true }, orderBy: { id: 'asc' } });
    return csvResponse('maintenances.csv', [
      ['Asset Tag', 'Asset', 'Title', 'Type', 'Start', 'Completion', 'Cost'],
      ...items.map((m) => [m.asset.assetTag, m.asset.name, m.title, m.type?.name ?? '', fmtDate(m.startDate), fmtDate(m.completionDate), m.cost]),
    ]);
  }

  if (module_ === 'activity') {
    const logs = await prisma.actionLog.findMany({ include: { user: true }, orderBy: { createdAt: 'desc' }, take: 5000 });
    return csvResponse('activity.csv', [
      ['Date', 'User', 'Action', 'Item Type', 'Item', 'Target', 'Note'],
      ...logs.map((l) => [l.createdAt.toISOString(), l.user?.name ?? 'System', l.actionType, l.itemType, l.itemLabel, l.targetLabel, l.note]),
    ]);
  }

  if (module_ === 'login-attempts') {
    if (user!.role !== 'superadmin') return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    const attempts = await prisma.loginAttempt.findMany({ orderBy: { createdAt: 'desc' }, take: 5000 });
    return csvResponse('login-attempts.csv', [
      ['Date', 'Username', 'IP Address', 'User Agent', 'Successful'],
      ...attempts.map((a) => [a.createdAt.toISOString(), a.username, a.ipAddress, a.userAgent, a.successful ? 'Yes' : 'No']),
    ]);
  }

  if (module_ === 'depreciation') {
    const assets = await prisma.asset.findMany({ where: { deletedAt: null }, include: { model: { include: { depreciation: true } } }, orderBy: { id: 'asc' } });
    return csvResponse('depreciation.csv', [
      ['Asset Tag', 'Name', 'Model', 'Purchase Date', 'Purchase Cost', 'Current Value'],
      ...assets.map((a) => [a.assetTag, a.name, a.model.name, fmtDate(a.purchaseDate), a.purchaseCost, currentValue(a.purchaseCost, a.purchaseDate, a.model.depreciation?.months ?? null)]),
    ]);
  }

  if (module_ === 'license-report') {
    const licenses = await prisma.license.findMany({ include: { licenseSeats: true }, orderBy: { name: 'asc' } });
    return csvResponse('license-report.csv', [
      ['License', 'Total Seats', 'Used', 'Available', 'Expires'],
      ...licenses.map((l) => {
        const used = l.licenseSeats.filter((s) => s.assetId || s.assignedToId).length;
        return [l.name, l.seats, used, l.seats - used, fmtDate(l.expirationDate)];
      }),
    ]);
  }

  if (module_.startsWith('settings-')) {
    const slug = module_.slice('settings-'.length);
    const { getEntity } = await import('@/lib/entities');
    const def = getEntity(slug);
    if (!def) return NextResponse.json({ error: 'Unknown module' }, { status: 400 });
    if (!hasPermission(user, def.permission)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows: any[] = await (prisma as any)[def.model].findMany({ orderBy: { id: 'asc' }, take: 5000 });
    return csvResponse(`${slug}.csv`, [
      ['ID', ...def.columns.map((c) => c.label)],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ...rows.map((r: any) => [r.id, ...def.columns.map((c) => {
        const v = r[c.key];
        return v instanceof Date ? fmtDate(v) : typeof v === 'object' ? JSON.stringify(v) : v;
      })]),
    ]);
  }

  return NextResponse.json({ error: 'Unknown module' }, { status: 400 });
}
