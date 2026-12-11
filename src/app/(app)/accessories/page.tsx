import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { fmtDate, fmtMoney } from '@/lib/utils';
import PageHeader, { CreateButton } from '@/components/PageHeader';
import { restoreAccessoryAction } from '@/lib/actions/modules';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ListPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; error?: string }> }) {
  await requirePermission('accessories.view');
  const { q, filter, error } = await searchParams;
  const showDeleted = filter === 'deleted';
  const items = await prisma.accessory.findMany({
    where: { deletedAt: showDeleted ? { not: null } : null, ...(q ? { name: { contains: q, mode: 'insensitive' as const } } : {}) },
    include: { category: true, checkouts: true, location: true },
    orderBy: { id: 'desc' },
    take: 500,
  });
  return (
    <div>
      <PageHeader title="Accessories">
        <a href="/api/export?module=accessories" className="btn btn-default">Export</a>
        <CreateButton href="/accessories/new" label="Create New" />
      </PageHeader>
      {error && <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2 mb-3">{error}</div>}
      {showDeleted && <div className="bg-yellow-50 border border-yellow-300 text-yellow-800 text-sm rounded px-3 py-2 mb-3">Showing deleted items — restore them here, or purge them permanently under Admin → Purge Deleted Records.</div>}
      <div className="mb-3 flex gap-2 text-sm">
        <a className={`btn btn-sm ${!showDeleted ? 'btn-primary' : 'btn-default'}`} href="?">All</a>
        <a className={`btn btn-sm ${showDeleted ? 'btn-primary' : 'btn-default'}`} href="?filter=deleted">Deleted</a>
      </div>
      <form method="get" className="mb-3 flex gap-2">
        {showDeleted && <input type="hidden" name="filter" value="deleted" />}
        <input name="q" defaultValue={q ?? ''} placeholder="Search…" className="input max-w-xs" />
        <button className="btn btn-default" type="submit">Search</button>
      </form>
      <div className="card">
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Name</th><th>Category</th><th>Model No.</th><th>Location</th><th>Purchase Date</th><th>Qty</th><th>Remaining</th><th>Purchase Cost</th><th className="print-hide">Actions</th></tr></thead>
            <tbody>
              {items.map((i) => {
                const remaining = i.qty - (i.checkouts?.filter((c) => !c.checkedInAt).reduce((s, c) => s + c.qty, 0) ?? 0);
                return (
                  <tr key={i.id}>
                    <td><Link className="link font-medium" href={`/accessories/${i.id}`}>{i.imageUrl ? <img src={i.imageUrl} alt="" className="inline h-8 w-8 object-cover rounded mr-2" /> : null}{i.name}</Link></td>
                    <td>{i.category?.name ?? '—'}</td>
                    <td>{(i as { modelNumber?: string | null }).modelNumber ?? '—'}</td>
                    <td>{i.location?.name ?? '—'}</td>
                    <td>{fmtDate(i.purchaseDate)}</td>
                    <td>{i.qty}</td>
                    <td>{remaining}</td>
                    <td>{fmtMoney(i.purchaseCost)}</td>
                    <td className="whitespace-nowrap print-hide">
                      {showDeleted ? (
                        <form action={restoreAccessoryAction.bind(null, i.id)} className="inline"><button className="btn btn-success btn-sm" type="submit">Restore</button></form>
                      ) : (<>
                      <Link href={`/accessories/${i.id}`} className="btn btn-default btn-sm mr-1">View</Link>
                      <Link href={`/accessories/${i.id}/edit`} className="btn btn-default btn-sm">Edit</Link>
                      </>)}
                    </td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={9} className="text-center text-gray-500 py-6">No items found.</td></tr>}
            </tbody>
            <tfoot>
              <tr className="font-semibold bg-gray-50">
                <td colSpan={5}>Totals ({items.length} items)</td>
                <td>{items.reduce((s, i) => s + i.qty, 0)}</td>
                <td>{items.reduce((s, i) => s + (i.qty - (i.checkouts?.filter((c) => !c.checkedInAt).reduce((x, c) => x + c.qty, 0) ?? 0)), 0)}</td>
                <td>{fmtMoney(items.reduce((s, i) => s + (i.purchaseCost ?? 0) * i.qty, 0))}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
