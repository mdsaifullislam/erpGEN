import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { fmtDateTime } from '@/lib/utils';
import { fulfilRequestAction, cancelRequestAdminAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function PendingRequestsPage() {
  await requirePermission('assets.checkout');
  const requests = await prisma.assetRequest.findMany({
    where: { status: 'pending' },
    include: { requestedBy: true },
    orderBy: { createdAt: 'asc' },
    take: 200,
  });
  return (
    <div>
      <PageHeader title="Pending Requests" />
      <div className="card">
        <table className="table">
          <thead><tr><th>Item</th><th>Qty</th><th>Requested By</th><th>Note</th><th>Requested</th><th>Actions</th></tr></thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id}>
                <td>{r.itemName}</td><td>{r.qty}</td><td>{r.requestedBy.name}</td><td>{r.note ?? '—'}</td><td>{fmtDateTime(r.createdAt)}</td>
                <td className="whitespace-nowrap">
                  <form action={fulfilRequestAction.bind(null, r.id)} className="inline mr-1"><button className="btn btn-success btn-sm" type="submit">Fulfil</button></form>
                  <form action={cancelRequestAdminAction.bind(null, r.id)} className="inline"><button className="btn btn-danger btn-sm" type="submit">Cancel</button></form>
                </td>
              </tr>
            ))}
            {requests.length === 0 && <tr><td colSpan={6} className="text-center text-gray-500 py-6">No pending requests.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
