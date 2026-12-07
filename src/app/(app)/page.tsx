import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { fmtDate, fmtDateTime, fmtMoney } from '@/lib/utils';

export const dynamic = 'force-dynamic';

function BarList({ title, rows, href }: { title: string; rows: { label: string; count: number }[]; href?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="card">
      <div className="card-header">{title}{href && <Link className="link text-sm font-normal" href={href}>View All</Link>}</div>
      <div className="card-body space-y-2">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center gap-2 text-sm">
            <span className="w-36 truncate">{r.label}</span>
            <div className="flex-1 bg-gray-100 rounded h-4">
              <div className="bg-[#3c8dbc] h-4 rounded" style={{ width: `${(r.count / max) * 100}%` }} />
            </div>
            <span className="w-10 text-right font-medium">{r.count}</span>
          </div>
        ))}
        {rows.length === 0 && <p className="text-sm text-gray-500">No data yet.</p>}
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const now = new Date();
  const [
    totalAssets, totalLicenses, totalAccessories, totalConsumables, totalComponents, totalUsers,
    recentLogs, recentAssets, recentLicenses, recentUsers,
    assetsByCategoryRaw, assetsByStatus, assetsByCompany, assetsByLocation, usersByDept,
    allAssetsForMonth, lowAccessories, lowConsumables, expiringLicenses, auditDue,
  ] = await Promise.all([
    prisma.asset.count({ where: { deletedAt: null } }),
    prisma.license.count(),
    prisma.accessory.count(),
    prisma.consumable.count(),
    prisma.component.count(),
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.actionLog.findMany({ include: { user: true }, orderBy: { createdAt: 'desc' }, take: 10 }),
    prisma.asset.findMany({ where: { deletedAt: null }, include: { model: { include: { category: true } }, status: true, assignedTo: true }, orderBy: { id: 'desc' }, take: 5 }),
    prisma.license.findMany({ include: { licenseSeats: true }, orderBy: { id: 'desc' }, take: 4 }),
    prisma.user.findMany({ where: { deletedAt: null }, orderBy: { id: 'desc' }, take: 5 }),
    prisma.asset.findMany({ where: { deletedAt: null }, select: { model: { select: { category: { select: { name: true } } } } } }),
    prisma.asset.groupBy({ by: ['statusId'], where: { deletedAt: null }, _count: true }),
    prisma.asset.groupBy({ by: ['companyId'], where: { deletedAt: null, companyId: { not: null } }, _count: true }),
    prisma.asset.groupBy({ by: ['locationId'], where: { deletedAt: null, locationId: { not: null } }, _count: true }),
    prisma.user.groupBy({ by: ['departmentId'], where: { deletedAt: null, departmentId: { not: null } }, _count: true }),
    prisma.asset.findMany({ where: { deletedAt: null, purchaseDate: { not: null } }, select: { purchaseDate: true, purchaseCost: true } }),
    prisma.accessory.findMany({ include: { checkouts: { where: { checkedInAt: null } } } }),
    prisma.consumable.findMany({ where: { OR: [{ qty: 0 }, { qty: { lte: 3 } }] }, take: 6 }),
    prisma.license.findMany({ where: { expirationDate: { not: null, lte: new Date(now.getTime() + 90 * 86400000) } }, orderBy: { expirationDate: 'asc' }, take: 5 }),
    prisma.asset.findMany({ where: { deletedAt: null, nextAuditDate: { not: null, lte: new Date(now.getTime() + 60 * 86400000) } }, orderBy: { nextAuditDate: 'asc' }, take: 5 }),
  ]);

  const statuses = await prisma.statusLabel.findMany();
  const statusName = (id: number) => statuses.find((s) => s.id === id)?.name ?? `#${id}`;
  const companies = await prisma.company.findMany();
  const companyName = (id: number | null) => companies.find((c) => c.id === id)?.name ?? '—';
  const locations = await prisma.location.findMany();
  const locationName = (id: number | null) => locations.find((l) => l.id === id)?.name ?? '—';
  const departments = await prisma.department.findMany();
  const deptName = (id: number | null) => departments.find((d) => d.id === id)?.name ?? '—';

  const catCounts = new Map<string, number>();
  for (const a of assetsByCategoryRaw) {
    const name = a.model.category?.name ?? 'Uncategorized';
    catCounts.set(name, (catCounts.get(name) ?? 0) + 1);
  }
  const monthCounts = new Map<string, { count: number; cost: number }>();
  for (const a of allAssetsForMonth) {
    if (!a.purchaseDate) continue;
    const key = a.purchaseDate.toISOString().slice(0, 7);
    const cur = monthCounts.get(key) ?? { count: 0, cost: 0 };
    cur.count += 1; cur.cost += a.purchaseCost ?? 0;
    monthCounts.set(key, cur);
  }
  const monthRows = [...monthCounts.entries()].sort().slice(-8).map(([label, v]) => ({ label: `${label} (${v.count} · ${fmtMoney(v.cost)})`, count: v.count }));

  const tiles = [
    { label: 'Total Assets', value: totalAssets, color: '#00c0ef', href: '/hardware' },
    { label: 'Total Licenses', value: totalLicenses, color: '#00a65a', href: '/licenses' },
    { label: 'Total Accessories', value: totalAccessories, color: '#f39c12', href: '/accessories' },
    { label: 'Total Consumables', value: totalConsumables, color: '#dd4b39', href: '/consumables' },
    { label: 'Total Components', value: totalComponents, color: '#605ca8', href: '/components' },
    { label: 'Total Users', value: totalUsers, color: '#39cccc', href: '/people' },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-gray-800">Dashboard</h1>
        <span className="text-sm text-gray-500">Home / Dashboard</span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="small-box" style={{ background: t.color }}>
            <h3>{t.value}</h3>
            <p>{t.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mb-4">
        <div className="card">
          <div className="card-header">Recent Activity <Link className="link text-sm font-normal" href="/reports/activity">View All</Link></div>
          <div className="card-body space-y-2 text-sm">
            {recentLogs.map((l) => (
              <div key={l.id} className="flex justify-between gap-3 border-b pb-1">
                <span><strong>{l.user?.name ?? 'System'}</strong> {l.actionType} {l.itemType} {l.itemLabel ?? ''}{l.targetLabel ? ` → ${l.targetLabel}` : ''}</span>
                <span className="text-gray-400 whitespace-nowrap">{fmtDateTime(l.createdAt)}</span>
              </div>
            ))}
            {recentLogs.length === 0 && <p className="text-gray-500">No activity yet.</p>}
          </div>
        </div>
        <div className="card">
          <div className="card-header">Recent Assets <Link className="link text-sm font-normal" href="/hardware">View All</Link></div>
          <table className="table">
            <thead><tr><th>Tag</th><th>Name</th><th>Category</th><th>Status</th><th>Cost</th><th>Checked Out To</th></tr></thead>
            <tbody>
              {recentAssets.map((a) => (
                <tr key={a.id}>
                  <td><Link className="link" href={`/hardware/${a.id}`}>{a.assetTag}</Link></td>
                  <td>{a.name}</td>
                  <td>{a.model.category?.name ?? '—'}</td>
                  <td><span className="badge" style={{ background: a.status.color }}>{a.status.name}</span></td>
                  <td>{fmtMoney(a.purchaseCost)}</td>
                  <td>{a.assignedTo?.name ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-4">
        <BarList title="Assets by Category" rows={[...catCounts.entries()].map(([label, count]) => ({ label, count }))} />
        <BarList title="Assets by Status" rows={assetsByStatus.map((g) => ({ label: statusName(g.statusId), count: g._count }))} />
        <BarList title="Assets by Company" rows={assetsByCompany.map((g) => ({ label: companyName(g.companyId), count: g._count }))} />
        <BarList title="Assets by Location" rows={assetsByLocation.map((g) => ({ label: locationName(g.locationId), count: g._count }))} />
        <BarList title="Users by Department" rows={usersByDept.map((g) => ({ label: deptName(g.departmentId), count: g._count }))} />
        <BarList title="Asset Acquisition by Month" rows={monthRows} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card">
          <div className="card-header">Expired / Low / Out of Stock</div>
          <div className="card-body text-sm space-y-2">
            {lowAccessories.map((a) => {
              const remaining = a.qty - a.checkouts.reduce((s, c) => s + c.qty, 0);
              if (remaining > (a.minQty ?? 3)) return null;
              return <div key={`a${a.id}`} className="flex justify-between"><span>🖱️ {a.name}</span><span className="badge bg-red-500">{remaining} left</span></div>;
            })}
            {lowConsumables.map((c) => (
              <div key={`c${c.id}`} className="flex justify-between"><span>🧴 {c.name}</span><span className="badge bg-red-500">{c.qty} left</span></div>
            ))}
            {expiringLicenses.map((l) => (
              <div key={`l${l.id}`} className="flex justify-between"><span>🔑 {l.name}</span><span className="badge bg-yellow-500">exp {fmtDate(l.expirationDate)}</span></div>
            ))}
            <Link href="/hardware/audit-due" className="link block pt-1">View audit report →</Link>
          </div>
        </div>
        <div className="card">
          <div className="card-header">Recent Licenses</div>
          <div className="card-body text-sm space-y-2">
            {recentLicenses.map((l) => {
              const avail = l.seats - l.licenseSeats.filter((s) => s.assetId || s.assignedToId).length;
              return (
                <div key={l.id} className="flex justify-between">
                  <Link className="link" href={`/licenses/${l.id}`}>{l.name}</Link>
                  <span className="text-gray-500">{avail}/{l.seats} avail{l.expirationDate ? ` · exp ${fmtDate(l.expirationDate)}` : ''}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="space-y-4">
          <div className="card">
            <div className="card-header">Upcoming Audit Due <Link className="link text-sm font-normal" href="/hardware/audit-due">View All</Link></div>
            <div className="card-body text-sm space-y-2">
              {auditDue.map((a) => (
                <div key={a.id} className="flex justify-between">
                  <Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}</Link>
                  <span className="text-gray-500">{fmtDate(a.nextAuditDate)}</span>
                </div>
              ))}
              {auditDue.length === 0 && <p className="text-gray-500">No audits due soon.</p>}
            </div>
          </div>
          <div className="card">
            <div className="card-header">Recent Users <Link className="link text-sm font-normal" href="/people">View All</Link></div>
            <div className="card-body text-sm space-y-2">
              {recentUsers.map((u) => (
                <div key={u.id} className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#3c8dbc] text-white text-xs font-semibold">{u.name.charAt(0)}</span>
                  <Link className="link" href={`/people/${u.id}`}>{u.name}</Link>
                  <span className="text-gray-400">({u.username})</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
