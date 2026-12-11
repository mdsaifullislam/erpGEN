import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import { fmtDate, fmtDateTime } from '@/lib/utils';
import { PieChart, DonutChart, CHART_PALETTE, type Slice } from '@/components/Chart';
import PageHeader from '@/components/PageHeader';
import { quickCheckinAssetAction } from '@/lib/actions/assets';
import { adjustQtyAction } from '@/lib/actions/modules';
import { requireAnyPermission, MODULE_VIEW_PERMISSIONS } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const DAY = 86400000;

export default async function DashboardPage() {
  await requireAnyPermission(MODULE_VIEW_PERMISSIONS);
  const now = new Date();
  const settings = await getSettings();
  const threshold = parseInt(settings.low_stock_threshold || '3', 10);

  const [
    totalAssets, totalLicenses, totalAccessories, totalConsumables, totalComponents, totalUsers,
    recentLogs, assetsByStatusRaw, statusLabels,
    assetsAll, locationsAll, categoriesAll,
    accessoriesAll, consumablesAll, componentsAll,
    pendingAcceptances, pendingRequests, overdueAudits, overdueMaintenances,
    licensesExpiringSoon, upcomingCheckins, upcomingLicenses, upcomingAudits,
    overdueAssets, licensesWithSeats, upcomingMaintenances,
  ] = await Promise.all([
    prisma.asset.count({ where: { deletedAt: null } }),
    prisma.license.count(),
    prisma.accessory.count(),
    prisma.consumable.count(),
    prisma.component.count(),
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.actionLog.findMany({ include: { user: true }, orderBy: { createdAt: 'desc' }, take: 10 }),
    prisma.asset.groupBy({ by: ['statusId'], where: { deletedAt: null }, _count: true }),
    prisma.statusLabel.findMany(),
    prisma.asset.findMany({
      where: { deletedAt: null },
      select: {
        id: true, name: true, assetTag: true, purchaseDate: true, warrantyMonths: true,
        model: { select: { categoryId: true, category: { select: { name: true } }, eolMonths: true } },
        companyId: true, company: { select: { name: true } },
        locationId: true, location: { select: { name: true } },
      },
    }),
    prisma.location.findMany({
      include: {
        _count: { select: { assets: true, assetsAssigned: true, accessories: true, consumables: true, components: true, users: true } },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.category.findMany({
      include: {
        _count: { select: { licenses: true, accessories: true, consumables: true, components: true } },
        models: { select: { _count: { select: { assets: true } } } },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.accessory.findMany({ include: { checkouts: { where: { checkedInAt: null }, select: { qty: true } } } }),
    prisma.consumable.findMany(),
    prisma.component.findMany({ include: { assets: { select: { qty: true } } } }),
    prisma.checkoutAcceptance.count({ where: { acceptedAt: null, declinedAt: null } }),
    prisma.assetRequest.count({ where: { status: 'pending' } }),
    prisma.asset.count({ where: { deletedAt: null, nextAuditDate: { not: null, lt: now } } }),
    prisma.maintenance.count({ where: { completionDate: null, startDate: { not: null, lt: now } } }),
    prisma.license.count({ where: { expirationDate: { not: null, gte: now, lte: new Date(now.getTime() + 30 * DAY) } } }),
    prisma.asset.findMany({
      where: { deletedAt: null, expectedCheckin: { not: null, gte: new Date(now.getTime() - DAY), lte: new Date(now.getTime() + 7 * DAY) }, assignedToId: { not: null } },
      include: { assignedTo: true }, orderBy: { expectedCheckin: 'asc' }, take: 6,
    }),
    prisma.license.findMany({
      where: { expirationDate: { not: null, gte: new Date(now.getTime() - DAY), lte: new Date(now.getTime() + 7 * DAY) } },
      orderBy: { expirationDate: 'asc' }, take: 4,
    }),
    prisma.asset.findMany({
      where: { deletedAt: null, nextAuditDate: { not: null, gte: new Date(now.getTime() - DAY), lte: new Date(now.getTime() + 7 * DAY) } },
      orderBy: { nextAuditDate: 'asc' }, take: 4,
    }),
    prisma.asset.findMany({
      where: { deletedAt: null, expectedCheckin: { not: null, lt: now }, assignedToId: { not: null } },
      include: { assignedTo: true, model: true },
      orderBy: { expectedCheckin: 'asc' },
      take: 10,
    }),
    prisma.license.findMany({
      include: { licenseSeats: { select: { assetId: true, assignedToId: true } } },
      orderBy: { name: 'asc' },
    }),
    prisma.maintenance.findMany({
      where: { completionDate: null, startDate: { not: null, lte: new Date(now.getTime() + 7 * DAY) } },
      include: { asset: true },
      orderBy: { startDate: 'asc' },
      take: 5,
    }),
  ]);

  const tiles = [
    { label: 'Assets', value: totalAssets, color: '#39cccc', icon: '💻', href: '/hardware' },
    { label: 'Licenses', value: totalLicenses, color: '#d81b60', icon: '🔑', href: '/licenses' },
    { label: 'Accessories', value: totalAccessories, color: '#ff851b', icon: '🖱️', href: '/accessories' },
    { label: 'Consumables', value: totalConsumables, color: '#605ca8', icon: '🧴', href: '/consumables' },
    { label: 'Components', value: totalComponents, color: '#f39c12', icon: '🧩', href: '/components' },
    { label: 'People', value: totalUsers, color: '#3c8dbc', icon: '👥', href: '/people' },
  ];

  const statusSlices: Slice[] = assetsByStatusRaw.map((g) => {
    const s = statusLabels.find((x) => x.id === g.statusId);
    return { label: s?.name ?? `#${g.statusId}`, value: g._count, color: s?.color ?? '#999' };
  }).sort((a, b) => b.value - a.value);

  const byCategory = new Map<string, number>();
  const byCompany = new Map<string, number>();
  const byLocation = new Map<string, number>();
  let pastEol = 0;
  const warrantyEnds: { id: number; assetTag: string; name: string; end: Date }[] = [];
  for (const a of assetsAll) {
    const cat = a.model.category?.name ?? 'Uncategorized';
    byCategory.set(cat, (byCategory.get(cat) ?? 0) + 1);
    const comp = a.company?.name ?? 'No Company';
    byCompany.set(comp, (byCompany.get(comp) ?? 0) + 1);
    const loc = a.location?.name ?? 'No Location';
    byLocation.set(loc, (byLocation.get(loc) ?? 0) + 1);
    if (a.purchaseDate && a.model.eolMonths) {
      const eol = new Date(a.purchaseDate);
      eol.setMonth(eol.getMonth() + a.model.eolMonths);
      if (eol < now) pastEol++;
    }
    if (a.purchaseDate && a.warrantyMonths) {
      const end = new Date(a.purchaseDate);
      end.setMonth(end.getMonth() + a.warrantyMonths);
      warrantyEnds.push({ id: a.id, assetTag: a.assetTag, name: a.name, end });
    }
  }
  const toSlices = (m: Map<string, number>): Slice[] =>
    [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value], i) => ({ label, value, color: CHART_PALETTE[i % CHART_PALETTE.length] }));

  const warrantyBuckets = [30, 60, 90].map((days) => ({
    days,
    count: warrantyEnds.filter((w) => w.end <= new Date(now.getTime() + days * DAY)).length,
  }));
  const warrantiesSoon = warrantyEnds
    .filter((w) => w.end <= new Date(now.getTime() + 90 * DAY))
    .sort((a, b) => a.end.getTime() - b.end.getTime())
    .slice(0, 5);

  const invPct = parseInt(settings.inventory_alert_threshold || '0', 10);
  const lowLimit = (total: number, minQty: number | null) => Math.max(minQty ?? threshold, invPct > 0 ? Math.ceil((invPct / 100) * total) : 0);
  const lowItems: { kind: string; id: number; name: string; remaining: number; total: number; min: number; href: string; adjustModule: string }[] = [];
  for (const a of accessoriesAll) {
    const remaining = a.qty - a.checkouts.reduce((s, c) => s + c.qty, 0);
    if (remaining <= lowLimit(a.qty, a.minQty)) lowItems.push({ kind: 'Accessory', id: a.id, name: a.name, remaining, total: a.qty, min: a.minQty ?? threshold, href: `/accessories/${a.id}`, adjustModule: 'accessories' });
  }
  for (const c of consumablesAll) {
    if (c.qty <= lowLimit(c.qty, c.minQty)) lowItems.push({ kind: 'Consumable', id: c.id, name: c.name, remaining: c.qty, total: c.qty, min: c.minQty ?? threshold, href: `/consumables/${c.id}`, adjustModule: 'consumables' });
  }
  for (const c of componentsAll) {
    const remaining = c.qty - c.assets.reduce((s, x) => s + x.qty, 0);
    if (remaining <= lowLimit(c.qty, c.minQty)) lowItems.push({ kind: 'Component', id: c.id, name: c.name, remaining, total: c.qty, min: c.minQty ?? threshold, href: `/components/${c.id}`, adjustModule: 'components' });
  }

  const nearlyFullLicenses = licensesWithSeats
    .map((l) => {
      const used = l.licenseSeats.filter((s) => s.assetId || s.assignedToId).length;
      const total = l.licenseSeats.length || l.seats;
      const free = total - used;
      return { id: l.id, name: l.name, used, total, free, freePct: total > 0 ? free / total : 1 };
    })
    .filter((l) => l.total > 0 && l.freePct <= 0.1)
    .sort((a, b) => a.freePct - b.freePct);

  const attention: { label: string; count: number; href: string }[] = [
    { label: 'Overdue Audits', count: overdueAudits, href: '/hardware/audit-due' },
    { label: 'Overdue Maintenances', count: overdueMaintenances, href: '/maintenances' },
    { label: 'Pending Acceptances', count: pendingAcceptances, href: '/reports/unaccepted' },
    { label: 'Pending Requests', count: pendingRequests, href: '/admin/requests' },
    { label: 'Licenses Expiring Soon', count: licensesExpiringSoon, href: '/reports/expiring' },
    { label: 'Assets Past EOL', count: pastEol, href: '/hardware?filter=past-eol' },
  ];

  const todayEvents: { date: Date; icon: string; text: string; href: string }[] = [
    ...upcomingCheckins.map((a) => ({ date: a.expectedCheckin as Date, icon: '📥', text: `Checkin due: ${a.assetTag} — ${a.name} (${a.assignedTo?.name ?? ''})`, href: `/hardware/${a.id}` })),
    ...upcomingLicenses.map((l) => ({ date: l.expirationDate as Date, icon: '🔑', text: `License expires: ${l.name}`, href: `/licenses/${l.id}` })),
    ...upcomingAudits.map((a) => ({ date: a.nextAuditDate as Date, icon: '🔍', text: `Audit due: ${a.assetTag} — ${a.name}`, href: `/hardware/${a.id}` })),
    ...upcomingMaintenances.map((m) => ({ date: m.startDate as Date, icon: '🛠️', text: `Maintenance: ${m.title} (${m.asset.assetTag})${m.repeat ? ` · repeats ${m.repeat}` : ''}`, href: `/maintenances/${m.id}/edit` })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, 10);

  const daysOverdue = (d: Date) => Math.max(1, Math.ceil((now.getTime() - d.getTime()) / DAY));

  return (
    <div>
      <PageHeader title="Dashboard" />

      {/* Top boxes — same order/colours as Snipe-IT */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-x-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="small-box" style={{ background: t.color }}>
            <div className="inner">
              <h3>{t.value.toLocaleString()}</h3>
              <p>{t.label}</p>
            </div>
            <div className="icon" aria-hidden="true">{t.icon}</div>
            <span className="small-box-footer">View All ➜</span>
          </Link>
        ))}
      </div>

      {/* ---------- Action Center ---------- */}
      <div className="card card-blue">
        <div className="card-header">
          <span>🎯 Action Center</span>
          <Link className="link text-sm" href="/admin/alerts">Expiration Alerts</Link>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-6 gap-y-6">
            {/* Overdue checkins with one-click checkin */}
            <div>
              <h3 className="font-semibold text-gray-700 mb-2">⏰ Overdue Checkins <span className="badge bg-red-500">{overdueAssets.length}</span></h3>
              {overdueAssets.length === 0 ? (
                <p className="text-sm text-gray-500">Nothing overdue — every checked-out asset is within its expected return date.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table table-striped">
                    <thead><tr><th>Asset</th><th>Checked Out To</th><th>Due</th><th>Overdue</th><th></th></tr></thead>
                    <tbody>
                      {overdueAssets.map((a) => (
                        <tr key={a.id}>
                          <td><Link className="link font-medium" href={`/hardware/${a.id}`}>{a.assetTag}</Link><div className="text-xs text-gray-500">{a.name}</div></td>
                          <td>{a.assignedTo?.name ?? '—'}</td>
                          <td className="whitespace-nowrap">{fmtDate(a.expectedCheckin)}</td>
                          <td><span className="badge bg-red-500">{daysOverdue(a.expectedCheckin as Date)}d</span></td>
                          <td>
                            <form action={quickCheckinAssetAction.bind(null, a.id)}>
                              <button className="btn btn-success btn-sm" type="submit">Checkin</button>
                            </form>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Warranties expiring */}
            <div>
              <h3 className="font-semibold text-gray-700 mb-2">🛡️ Warranties Expiring</h3>
              <div className="flex gap-2 mb-3">
                {warrantyBuckets.map((b) => (
                  <div key={b.days} className="flex-1 text-center border rounded py-2 bg-gray-50">
                    <div className="text-xl font-bold text-gray-800">{b.count}</div>
                    <div className="text-xs text-gray-500">within {b.days} days</div>
                  </div>
                ))}
              </div>
              {warrantiesSoon.length === 0 ? (
                <p className="text-sm text-gray-500">No warranties end in the next 90 days.</p>
              ) : (
                <ul className="text-sm space-y-1">
                  {warrantiesSoon.map((w) => (
                    <li key={w.id} className="flex justify-between border-b last:border-0 pb-1">
                      <Link className="link" href={`/hardware/${w.id}`}>{w.assetTag} — {w.name}</Link>
                      <span className={w.end < now ? 'text-red-600 font-semibold' : 'text-gray-500'}>{fmtDate(w.end)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Licenses nearly out of seats */}
            <div>
              <h3 className="font-semibold text-gray-700 mb-2">🔑 Licenses Nearly Full <span className="badge bg-amber-500">{nearlyFullLicenses.length}</span></h3>
              {nearlyFullLicenses.length === 0 ? (
                <p className="text-sm text-gray-500">Every license has more than 10% of its seats free.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table table-striped">
                    <thead><tr><th>License</th><th>Used</th><th>Total</th><th>Free</th></tr></thead>
                    <tbody>
                      {nearlyFullLicenses.map((l) => (
                        <tr key={l.id}>
                          <td><Link className="link" href={`/licenses/${l.id}`}>{l.name}</Link></td>
                          <td>{l.used}</td>
                          <td>{l.total}</td>
                          <td><span className={`badge ${l.free === 0 ? 'bg-red-500' : 'bg-amber-500'}`}>{l.free}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Below-minimum stock + reorder */}
            <div>
              <h3 className="font-semibold text-gray-700 mb-2">
                📦 Below-Minimum Stock <span className="badge bg-amber-500">{lowItems.length}</span>
                <Link href="/reports/reorder" className="btn btn-default btn-sm float-right">🖨️ Print Reorder List</Link>
              </h3>
              {lowItems.length === 0 ? (
                <p className="text-sm text-gray-500">Nothing is at or below its minimum quantity.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table table-striped">
                    <thead><tr><th>Item</th><th>Type</th><th>Remaining</th><th>Min</th><th>Adjust Qty</th></tr></thead>
                    <tbody>
                      {lowItems.slice(0, 8).map((i) => {
                        const pct = i.total > 0 ? Math.round((i.remaining / i.total) * 1000) / 10 : 0;
                        return (
                        <tr key={`${i.kind}-${i.id}`}>
                          <td><Link className="link" href={i.href}>{i.name}</Link></td>
                          <td>{i.kind}</td>
                          <td>
                            <span className={`badge ${i.remaining === 0 ? 'bg-red-500' : 'bg-amber-500'}`}>{i.remaining}</span>
                            <div className="w-24 bg-gray-200 rounded h-2 mt-1"><div className={`h-2 rounded ${pct <= 10 ? 'bg-red-500' : 'bg-amber-500'}`} style={{ width: `${Math.max(2, pct)}%` }} /></div>
                            <span className="text-xs text-gray-500">{pct}% of {i.total}</span>
                          </td>
                          <td>{i.min}</td>
                          <td>
                            <form action={adjustQtyAction} className="flex gap-1">
                              <input type="hidden" name="module" value={i.adjustModule} />
                              <input type="hidden" name="id" value={i.id} />
                              <input type="number" name="delta" className="input !w-20 !py-1" placeholder="+/-" required />
                              <button className="btn btn-default btn-sm" type="submit">Adjust</button>
                            </form>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {lowItems.length > 8 && <p className="text-xs text-gray-400 mt-1">…and {lowItems.length - 8} more in the reorder list.</p>}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-x-4">
        {/* Recent Activity */}
        <div className="card xl:col-span-2">
          <div className="card-header">Recent Activity <Link className="link text-sm" href="/reports/activity">View All</Link></div>
          <div className="overflow-x-auto">
            <table className="table table-striped">
              <thead><tr><th>Date</th><th>User</th><th>Action</th><th>Item</th><th>Target</th></tr></thead>
              <tbody>
                {recentLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</td>
                    <td>{l.user?.name ?? 'System'}</td>
                    <td className="capitalize">{l.actionType}</td>
                    <td>{l.itemType}: {l.itemLabel ?? '—'}</td>
                    <td>{l.targetLabel ?? '—'}</td>
                  </tr>
                ))}
                {recentLogs.length === 0 && <tr><td colSpan={5} className="text-center text-gray-500 py-4">No activity yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          {/* Needs Attention summary */}
          <div className="card">
            <div className="card-header">Needs Attention</div>
            <div className="card-body text-sm space-y-2">
              {attention.map((a) => (
                <div key={a.label} className="flex justify-between items-center border-b last:border-0 pb-1">
                  <Link className="link" href={a.href}>{a.label}</Link>
                  <span className={`badge ${a.count > 0 ? 'bg-red-500' : 'bg-gray-400'}`}>{a.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Today / upcoming agenda */}
          <div className="card">
            <div className="card-header">Today <Link className="link text-sm" href="/calendar">Calendar</Link></div>
            <div className="card-body text-sm space-y-2">
              {todayEvents.map((e, i) => (
                <div key={i} className="flex justify-between gap-2 border-b last:border-0 pb-1">
                  <Link className="link" href={e.href}>{e.icon} {e.text}</Link>
                  <span className="text-gray-400 whitespace-nowrap">{fmtDate(e.date)}</span>
                </div>
              ))}
              {todayEvents.length === 0 && <p className="text-gray-500">Nothing due in the next 7 days.</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Chart row */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-x-4">
        <div className="card">
          <div className="card-header">Assets by Status</div>
          <div className="card-body"><PieChart slices={statusSlices} /></div>
        </div>
        <div className="card">
          <div className="card-header">Assets by Category</div>
          <div className="card-body"><DonutChart slices={toSlices(byCategory)} /></div>
        </div>
        <div className="card">
          <div className="card-header">Assets by Company</div>
          <div className="card-body"><DonutChart slices={toSlices(byCompany)} /></div>
        </div>
        <div className="card">
          <div className="card-header">Assets by Location</div>
          <div className="card-body"><DonutChart slices={toSlices(byLocation)} /></div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-4">
        {/* Locations summary */}
        <div className="card">
          <div className="card-header">Locations</div>
          <div className="overflow-x-auto">
            <table className="table table-striped">
              <thead><tr><th>Location</th><th>Assets</th><th>Assigned</th><th>Accessories</th><th>Consumables</th><th>Components</th><th>Users</th></tr></thead>
              <tbody>
                {locationsAll.map((l) => (
                  <tr key={l.id}>
                    <td><Link className="link" href={`/hardware?location=${l.id}`}>{l.name}</Link></td>
                    <td>{l._count.assets}</td><td>{l._count.assetsAssigned}</td><td>{l._count.accessories}</td>
                    <td>{l._count.consumables}</td><td>{l._count.components}</td><td>{l._count.users}</td>
                  </tr>
                ))}
                {locationsAll.length === 0 && <tr><td colSpan={7} className="text-center text-gray-500 py-4">No locations yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        {/* Categories summary */}
        <div className="card">
          <div className="card-header">Categories</div>
          <div className="overflow-x-auto">
            <table className="table table-striped">
              <thead><tr><th>Category</th><th>Type</th><th>Assets</th><th>Accessories</th><th>Consumables</th><th>Components</th><th>Licenses</th></tr></thead>
              <tbody>
                {categoriesAll.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td className="capitalize">{c.type}</td>
                    <td>{c.models.reduce((s, m) => s + m._count.assets, 0)}</td>
                    <td>{c._count.accessories}</td><td>{c._count.consumables}</td><td>{c._count.components}</td><td>{c._count.licenses}</td>
                  </tr>
                ))}
                {categoriesAll.length === 0 && <tr><td colSpan={7} className="text-center text-gray-500 py-4">No categories yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
