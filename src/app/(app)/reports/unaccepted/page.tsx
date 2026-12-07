import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { fmtDateTime } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function UnacceptedReportPage() {
  await requirePermission('reports.view');
  const pending = await prisma.checkoutAcceptance.findMany({
    where: { acceptedAt: null, declinedAt: null },
    include: { asset: true, assignedTo: true },
    orderBy: { createdAt: 'asc' },
  });
  return (
    <div>
      <PageHeader title="Unaccepted Assets Report" />
      <div className="card card-blue">
        <table className="table">
          <thead><tr><th>Asset</th><th>Checked Out To</th><th>Checkout Date</th><th>Days Waiting</th></tr></thead>
          <tbody>
            {pending.map((a) => (
              <tr key={a.id}>
                <td><Link className="link" href={`/hardware/${a.asset.id}`}>{a.asset.assetTag} — {a.asset.name}</Link></td>
                <td><Link className="link" href={`/people/${a.assignedTo.id}`}>{a.assignedTo.name}</Link></td>
                <td>{fmtDateTime(a.createdAt)}</td>
                <td>{Math.floor((Date.now() - a.createdAt.getTime()) / 86400000)}</td>
              </tr>
            ))}
            {pending.length === 0 && <tr><td colSpan={4} className="text-center text-gray-500 py-6">No unaccepted items — everything has been accepted.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
