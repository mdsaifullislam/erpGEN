import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { fmtDateTime } from '@/lib/utils';
import { cancelRequestAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function MyRequestsPage() {
  const me = await getCurrentUser();
  if (!me) return null;
  const requests = await prisma.assetRequest.findMany({ where: { requestedById: me.id }, orderBy: { createdAt: 'desc' }, take: 100 });
  const badgeFor = (s: string) => s === 'pending' ? 'bg-yellow-500' : s === 'fulfilled' ? 'bg-green-600' : 'bg-gray-500';
  return (
    <div>
      <PageHeader title="My Requests" />
      <div className="card">
        <table className="table">
          <thead><tr><th>Item</th><th>Qty</th><th>Note</th><th>Status</th><th>Requested</th><th></th></tr></thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id}>
                <td>{r.itemName}</td><td>{r.qty}</td><td>{r.note ?? '—'}</td>
                <td><span className={`badge ${badgeFor(r.status)}`}>{r.status}</span></td>
                <td>{fmtDateTime(r.createdAt)}</td>
                <td>{r.status === 'pending' && (
                  <form action={cancelRequestAction.bind(null, r.id)}><button className="btn btn-danger btn-sm" type="submit">Cancel</button></form>)}
                </td>
              </tr>
            ))}
            {requests.length === 0 && <tr><td colSpan={6} className="text-center text-gray-500 py-6">No requests yet. Browse Requestable Items to make one.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
