import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { fmtDate, fmtMoney } from '@/lib/utils';
import { deleteMaintenanceAction, completeMaintenanceAction } from '@/lib/actions/modules';
import PageHeader, { CreateButton } from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';

export const dynamic = 'force-dynamic';

export default async function MaintenancesPage() {
  const items = await prisma.maintenance.findMany({
    include: { asset: true, type: true, supplier: true },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
  return (
    <div>
      <PageHeader title="Asset Maintenances">
        <a href="/api/export?module=maintenances" className="btn btn-default">Export</a>
        <CreateButton href="/maintenances/new" label="Create New" />
      </PageHeader>
      <div className="card">
        <div className="overflow-x-auto">
        <table className="table">
          <thead><tr><th>Asset</th><th>Title</th><th>Type</th><th>Supplier</th><th>Start</th><th>Completion</th><th>Repeats</th><th>Cost</th><th>Actions</th></tr></thead>
          <tbody>
            {items.map((m) => (
              <tr key={m.id}>
                <td><Link className="link" href={`/hardware/${m.asset.id}`}>{m.asset.assetTag} — {m.asset.name}</Link></td>
                <td>{m.title}</td>
                <td>{m.type?.name ?? '—'}</td>
                <td>{m.supplier?.name ?? '—'}</td>
                <td>{fmtDate(m.startDate)}</td>
                <td>{m.completionDate ? fmtDate(m.completionDate) : <span className="badge bg-amber-500">Open</span>}</td>
                <td>{m.repeat ? <span className="badge bg-[#605ca8]">🔁 {m.repeat}</span> : '—'}</td>
                <td>{fmtMoney(m.cost)}</td>
                <td className="whitespace-nowrap">
                  {!m.completionDate && (
                    <form action={completeMaintenanceAction.bind(null, m.id)} className="inline">
                      <button className="btn btn-success btn-sm mr-1" type="submit" title={m.repeat ? 'Complete (schedules the next occurrence)' : 'Mark complete'}>✓ Complete</button>
                    </form>
                  )}
                  <Link href={`/maintenances/${m.id}/edit`} className="btn btn-default btn-sm mr-1">Edit</Link>
                  <form action={deleteMaintenanceAction.bind(null, m.id)} className="inline"><DeleteButton /></form>
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={9} className="text-center text-gray-500 py-6">No maintenances yet.</td></tr>}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}
