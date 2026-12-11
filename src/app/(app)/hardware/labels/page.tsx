import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import PageHeader from '@/components/PageHeader';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function BulkLabelsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; location?: string; status?: string; q?: string }>;
}) {
  await requirePermission('assets.view');
  const sp = await searchParams;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = { deletedAt: null };
  if (sp.status) where.statusId = parseInt(sp.status, 10);
  if (sp.location) where.locationId = parseInt(sp.location, 10);
  if (sp.category) where.model = { categoryId: parseInt(sp.category, 10) };
  if (sp.q) {
    where.OR = [
      { name: { contains: sp.q, mode: 'insensitive' } },
      { assetTag: { contains: sp.q, mode: 'insensitive' } },
      { serial: { contains: sp.q, mode: 'insensitive' } },
    ];
  }
  const [assets, statuses, categories, locations] = await Promise.all([
    prisma.asset.findMany({
      where,
      include: { model: true, status: true, location: true },
      orderBy: { assetTag: 'asc' },
      take: 500,
    }),
    prisma.statusLabel.findMany({ orderBy: { id: 'asc' } }),
    prisma.category.findMany({ where: { type: { in: ['asset', 'model'] } }, orderBy: { name: 'asc' } }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
  ]);

  return (
    <div>
      <PageHeader title="Print Labels" breadcrumb="Assets / Print Labels" />

      <form method="get" className="card mb-3">
        <div className="card-body flex flex-wrap gap-2 items-end">
          <div><label className="label">Search</label><input name="q" defaultValue={sp.q ?? ''} className="input w-48" placeholder="Name, tag, serial" /></div>
          <div><label className="label">Category</label>
            <select name="category" className="input w-40" defaultValue={sp.category ?? ''}>
              <option value="">All</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label className="label">Location</label>
            <select name="location" className="input w-40" defaultValue={sp.location ?? ''}>
              <option value="">All</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select></div>
          <div><label className="label">Status</label>
            <select name="status" className="input w-40" defaultValue={sp.status ?? ''}>
              <option value="">All</option>
              {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select></div>
          <button className="btn btn-primary" type="submit">Filter</button>
          <Link href="/hardware/labels" className="btn btn-default">Reset</Link>
        </div>
      </form>

      <form method="get" action="/hardware/labels/print">
        <div className="card">
          <div className="card-header">
            <span>Select assets to print ({assets.length} shown)</span>
            <button className="btn btn-primary btn-sm" type="submit">🏷️ Print Selected Labels</button>
          </div>
          <div className="overflow-x-auto">
            <table className="table table-striped">
              <thead><tr><th></th><th>Asset Tag</th><th>Name</th><th>Serial</th><th>Model</th><th>Status</th><th>Location</th></tr></thead>
              <tbody>
                {assets.map((a) => (
                  <tr key={a.id}>
                    <td><input type="checkbox" name="ids" value={a.id} className="h-4 w-4" defaultChecked /></td>
                    <td><Link className="link font-medium" href={`/hardware/${a.id}`}>{a.assetTag}</Link></td>
                    <td>{a.name}</td>
                    <td>{a.serial ?? '—'}</td>
                    <td>{a.model.name}</td>
                    <td><span className="badge" style={{ background: a.status.color }}>{a.status.name}</span></td>
                    <td>{a.location?.name ?? '—'}</td>
                  </tr>
                ))}
                {assets.length === 0 && <tr><td colSpan={7} className="text-center text-gray-500 py-6">No assets match the filters.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="card-body border-t">
            <button className="btn btn-primary" type="submit">🏷️ Print Selected Labels</button>
            <span className="text-sm text-gray-500 ml-3">Each label prints on its own page at the configured label size.</span>
          </div>
        </div>
      </form>
    </div>
  );
}
