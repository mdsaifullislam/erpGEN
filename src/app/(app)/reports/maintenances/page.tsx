import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { fmtDate, fmtMoney } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function MaintenanceReport() {
  await requirePermission('reports.view');
  const items = await prisma.maintenance.findMany({
    include: { asset: true, type: true },
    orderBy: { startDate: 'desc' },
    take: 1000,
  });
  const total = items.reduce((s, m) => s + (m.cost ?? 0), 0);
  return (
    <div>
      <PageHeader title="Asset Maintenance Report" />
      <div className="card">
        <table className="table">
          <thead><tr><th>Asset</th><th>Title</th><th>Type</th><th>Start</th><th>Completed</th><th>Cost</th></tr></thead>
          <tbody>
            {items.map((m) => (
              <tr key={m.id}>
                <td><Link className="link" href={`/hardware/${m.asset.id}`}>{m.asset.assetTag} — {m.asset.name}</Link></td>
                <td>{m.title}</td><td>{m.type?.name ?? '—'}</td><td>{fmtDate(m.startDate)}</td><td>{fmtDate(m.completionDate)}</td><td>{fmtMoney(m.cost)}</td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={6} className="text-center text-gray-500 py-6">No maintenances.</td></tr>}
          </tbody>
          <tfoot><tr className="font-semibold bg-gray-50"><td colSpan={5}>Total cost</td><td>{fmtMoney(total)}</td></tr></tfoot>
        </table>
      </div>
    </div>
  );
}
