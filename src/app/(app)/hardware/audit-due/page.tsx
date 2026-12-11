import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { fmtDate } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AuditDuePage() {
  await requirePermission('assets.view');
  const assets = await prisma.asset.findMany({
    where: { deletedAt: null, nextAuditDate: { not: null } },
    include: { model: true, status: true, location: true },
    orderBy: { nextAuditDate: 'asc' },
    take: 500,
  });
  const now = new Date();
  return (
    <div>
      <PageHeader title="Assets Due for Audit" />
      <div className="card">
        <table className="table">
          <thead><tr><th>Asset Tag</th><th>Name</th><th>Model</th><th>Location</th><th>Last Audit</th><th>Next Audit</th><th></th></tr></thead>
          <tbody>
            {assets.map((a) => (
              <tr key={a.id} className={a.nextAuditDate && a.nextAuditDate < now ? 'bg-red-50' : ''}>
                <td><Link className="link" href={`/hardware/${a.id}`}>{a.assetTag}</Link></td>
                <td>{a.name}</td>
                <td>{a.model.name}</td>
                <td>{a.location?.name ?? '—'}</td>
                <td>{fmtDate(a.lastAuditDate)}</td>
                <td>{fmtDate(a.nextAuditDate)}</td>
                <td>{a.nextAuditDate && a.nextAuditDate < now ? <span className="badge bg-red-500">Overdue</span> : <span className="badge bg-yellow-500">Upcoming</span>}</td>
              </tr>
            ))}
            {assets.length === 0 && <tr><td colSpan={7} className="text-center text-gray-500 py-6">No audit dates set.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
