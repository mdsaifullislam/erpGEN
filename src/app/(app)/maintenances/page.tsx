import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { fmtDate, fmtMoney } from '@/lib/utils';
import { deleteMaintenanceAction, completeMaintenanceAction, bulkCompleteMaintenancesAction } from '@/lib/actions/modules';
import PageHeader, { CreateButton } from '@/components/PageHeader';
import Pagination from '@/components/Pagination';
import { parsePagination, paginate } from '@/lib/pagination';

export const dynamic = 'force-dynamic';

export default async function MaintenancesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; pageSize?: string }>;
}) {
  const sp = await searchParams;
  const meta = paginate(await prisma.maintenance.count(), parsePagination(sp));
  const items = await prisma.maintenance.findMany({
    include: { asset: true, type: true, supplier: true, responsible: true },
    orderBy: { createdAt: 'desc' },
    skip: meta.skip,
    take: meta.take,
  });
  return (
    <div>
      <PageHeader title="Asset Maintenances">
        <a href="/api/export?module=maintenances" className="btn btn-default">Export</a>
        <CreateButton href="/maintenances/new" label="Create New" />
      </PageHeader>
      <form action={bulkCompleteMaintenancesAction}>
        <div className="mb-3">
          <button className="btn btn-success btn-sm" type="submit">✓ Mark Selected Complete</button>
          <span className="text-xs text-gray-400 ml-2">Tick open maintenances below, then mark them complete in bulk (recurring ones schedule their next occurrence).</span>
        </div>
        <div className="card">
          <div className="overflow-x-auto">
            <table className="table">
            <caption className="sr-only">Asset maintenances</caption>
              <thead><tr><th scope="col"><span className="sr-only">Select for bulk complete</span></th><th scope="col">Asset</th><th scope="col">Title</th><th scope="col">Type</th><th scope="col">Responsible</th><th scope="col">Supplier</th><th scope="col">Start</th><th scope="col">Expected</th><th scope="col">Completion</th><th scope="col">Repeats</th><th scope="col">Cost</th><th scope="col" className="print-hide">Actions</th></tr></thead>
              <tbody>
                {items.map((m) => (
                  <tr key={m.id}>
                    <td>{!m.completionDate && <input type="checkbox" name="ids" value={m.id} className="h-4 w-4" aria-label={`Select maintenance ${m.title} for bulk complete`} />}</td>
                    <td><Link className="link" href={`/hardware/${m.asset.id}`}>{m.asset.assetTag} — {m.asset.name}</Link></td>
                    <td>{m.title}{m.warrantyImprovement ? <span className="badge bg-[#00a65a] ml-1" title="Warranty improvement">Warranty +</span> : null}{m.url ? <> <a className="link" href={m.url} target="_blank" rel="noreferrer" aria-label={`Open external link for ${m.title} (opens in a new tab)`}><span aria-hidden="true">🔗</span></a></> : null}</td>
                    <td>{m.type?.name ?? '—'}</td>
                    <td>{m.responsible?.name ?? '—'}</td>
                    <td>{m.supplier?.name ?? '—'}</td>
                    <td>{fmtDate(m.startDate)}</td>
                    <td>{fmtDate(m.expectedCompletion)}</td>
                    <td>{m.completionDate ? fmtDate(m.completionDate) : <span className="badge bg-amber-500">Open</span>}</td>
                    <td>{m.repeat ? <span className="badge bg-[#605ca8]">🔁 {m.repeat}</span> : '—'}</td>
                    <td>{fmtMoney(m.cost)}</td>
                    <td className="whitespace-nowrap print-hide">
                      {!m.completionDate && (
                        <button className="btn btn-success btn-sm mr-1" type="submit" formAction={completeMaintenanceAction.bind(null, m.id)} title={m.repeat ? 'Complete (schedules the next occurrence)' : 'Mark complete'}>✓ Complete</button>
                      )}
                      <Link href={`/maintenances/${m.id}/edit`} className="btn btn-default btn-sm mr-1">Edit</Link>
                      <button className="btn btn-danger btn-sm" type="submit" formAction={deleteMaintenanceAction.bind(null, m.id)}>Delete</button>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && <tr><td colSpan={12} className="text-center text-gray-500 py-6">No maintenances yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pagination basePath="/maintenances" label="Maintenances" meta={meta} params={{}} />
        </div>
      </form>
    </div>
  );
}
