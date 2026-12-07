import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { fmtMoney, fmtDate } from '@/lib/utils';
import { bulkCheckoutAction, bulkEditAction, bulkDeleteAction } from '@/lib/actions/assets';
import PageHeader, { CreateButton } from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function HardwareListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tag?: string; filter?: string; status?: string; category?: string; model?: string; location?: string }>;
}) {
  const sp = await searchParams;
  if (sp.tag) {
    const found = await prisma.asset.findUnique({ where: { assetTag: sp.tag.trim() } });
    if (found) redirect(`/hardware/${found.id}`);
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};
  if (sp.filter === 'deleted') where.deletedAt = { not: null };
  else where.deletedAt = null;
  if (sp.filter === 'deployed') where.assignedToId = { not: null };
  if (sp.filter === 'ready') { where.assignedToId = null; where.status = { type: 'deployable' }; }
  if (sp.filter === 'pending') where.status = { type: 'pending' };
  if (sp.filter === 'archived') where.status = { type: 'archived' };
  if (sp.status) where.statusId = parseInt(sp.status, 10);
  if (sp.model) where.modelId = parseInt(sp.model, 10);
  if (sp.location) where.locationId = parseInt(sp.location, 10);
  if (sp.category) where.model = { categoryId: parseInt(sp.category, 10) };
  if (sp.q) {
    where.OR = [
      { name: { contains: sp.q, mode: 'insensitive' } },
      { assetTag: { contains: sp.q, mode: 'insensitive' } },
      { serial: { contains: sp.q, mode: 'insensitive' } },
    ];
  }
  const [assets, statuses, categories, models, locations, users] = await Promise.all([
    prisma.asset.findMany({
      where,
      include: { model: { include: { category: true, manufacturer: true } }, status: true, location: true, assignedTo: true },
      orderBy: { id: 'desc' },
      take: 500,
    }),
    prisma.statusLabel.findMany({ orderBy: { id: 'asc' } }),
    prisma.category.findMany({ where: { type: { in: ['asset', 'model'] } }, orderBy: { name: 'asc' } }),
    prisma.assetModel.findMany({ orderBy: { name: 'asc' } }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
    prisma.user.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' } }),
  ]);

  const titles: Record<string, string> = {
    deployed: 'Deployed Assets', ready: 'Ready to Deploy', pending: 'Pending Assets',
    archived: 'Archived Assets', deleted: 'Deleted Assets',
  };

  return (
    <div>
      <PageHeader title={sp.filter ? titles[sp.filter] ?? 'Assets' : 'All Assets'}>
        <a href="/api/export?module=assets" className="btn btn-default">Export</a>
        <Link href="/import" className="btn btn-default">Import Assets</Link>
        <CreateButton href="/hardware/new" label="Create New" />
      </PageHeader>

      <form method="get" className="card mb-3">
        <div className="card-body flex flex-wrap gap-2 items-end">
          <div><label className="label">Search</label><input name="q" defaultValue={sp.q ?? ''} className="input w-48" placeholder="Name, tag, serial" /></div>
          <div><label className="label">Status</label>
            <select name="status" className="input w-40" defaultValue={sp.status ?? ''}>
              <option value="">All</option>
              {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select></div>
          <div><label className="label">Category</label>
            <select name="category" className="input w-40" defaultValue={sp.category ?? ''}>
              <option value="">All</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label className="label">Model</label>
            <select name="model" className="input w-44" defaultValue={sp.model ?? ''}>
              <option value="">All</option>
              {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select></div>
          <div><label className="label">Location</label>
            <select name="location" className="input w-40" defaultValue={sp.location ?? ''}>
              <option value="">All</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select></div>
          <button className="btn btn-primary" type="submit">Filter</button>
          <Link href="/hardware" className="btn btn-default">Reset</Link>
        </div>
      </form>

      <form>
        <div className="card mb-3">
          <div className="card-body flex flex-wrap gap-2 items-end">
            <div><label className="label">Bulk checkout to user</label>
              <select name="assignedUserId" className="input w-52">
                <option value="">— Select user —</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select></div>
            <button className="btn btn-checkout" formAction={bulkCheckoutAction}>Bulk Checkout</button>
            <div><label className="label">Bulk edit status</label>
              <select name="statusId" className="input w-40">
                <option value="">— Keep —</option>
                {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select></div>
            <div><label className="label">Bulk edit location</label>
              <select name="locationId" className="input w-40">
                <option value="">— Keep —</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select></div>
            <button className="btn btn-primary" formAction={bulkEditAction}>Bulk Edit</button>
            <button className="btn btn-danger" formAction={bulkDeleteAction}>Bulk Delete</button>
          </div>
        </div>

        <div className="card">
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th></th><th>Asset Tag</th><th>Asset Name</th><th>Serial</th><th>Model</th><th>Category</th>
                  <th>Status</th><th>Checked Out To</th><th>Location</th><th>Purchase Cost</th><th>Checkin/Checkout</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((a) => (
                  <tr key={a.id}>
                    <td><input type="checkbox" name="ids" value={a.id} className="h-4 w-4" /></td>
                    <td><Link className="link font-medium" href={`/hardware/${a.id}`}>{a.assetTag}</Link></td>
                    <td>{a.imageUrl ? <img src={a.imageUrl} alt="" className="inline h-8 w-8 object-cover rounded mr-2" /> : null}{a.name}</td>
                    <td>{a.serial ?? '—'}</td>
                    <td>{a.model.name}</td>
                    <td>{a.model.category?.name ?? '—'}</td>
                    <td><span className="badge" style={{ background: a.status.color }}>{a.status.name}</span></td>
                    <td>{a.assignedTo ? a.assignedTo.name : a.assignedLocationId ? '📍 Location' : a.assignedAssetId ? '💻 Asset' : '—'}</td>
                    <td>{a.location?.name ?? '—'}</td>
                    <td>{fmtMoney(a.purchaseCost)}</td>
                    <td>
                      {a.assignedToId || a.assignedLocationId || a.assignedAssetId ? (
                        <Link href={`/hardware/${a.id}/checkin`} className="btn btn-success btn-sm">Checkin</Link>
                      ) : a.status.type === 'deployable' ? (
                        <Link href={`/hardware/${a.id}/checkout`} className="btn btn-checkout btn-sm">Checkout</Link>
                      ) : <span className="text-gray-400 text-xs">—</span>}
                    </td>
                    <td className="whitespace-nowrap">
                      <Link href={`/hardware/${a.id}`} className="btn btn-default btn-sm mr-1">View</Link>
                      <Link href={`/hardware/${a.id}/edit`} className="btn btn-default btn-sm">Edit</Link>
                    </td>
                  </tr>
                ))}
                {assets.length === 0 && (
                  <tr><td colSpan={12} className="text-center text-gray-500 py-6">No assets found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 text-sm text-gray-500 border-t">{assets.length} row(s) · Purchase dates from {fmtDate(assets[assets.length - 1]?.purchaseDate)}</div>
        </div>
      </form>
    </div>
  );
}
