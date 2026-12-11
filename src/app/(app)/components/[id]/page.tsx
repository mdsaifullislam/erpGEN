import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { fmtDate, fmtMoney } from '@/lib/utils';
import { deleteComponentAction, assignComponentAction, unassignComponentAction, cloneComponentAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ComponentDetail({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('components.view');
  const { id } = await params;
  const item = await prisma.component.findUnique({
    where: { id: parseInt(id, 10) },
    include: {
      category: true, location: true, company: true,
      assets: { include: { asset: true }, orderBy: { assignedAt: 'desc' } },
    },
  });
  if (!item) notFound();
  const assets = await prisma.asset.findMany({ where: { deletedAt: null }, orderBy: { assetTag: 'asc' }, take: 500 });
  const used = item.assets.reduce((s, a) => s + a.qty, 0);
  const remaining = item.qty - used;
  return (
    <div>
      <PageHeader title={item.name}>
        <Link href={`/components/${item.id}/edit`} className="btn btn-primary">Edit</Link>
        <form action={cloneComponentAction.bind(null, item.id)} className="inline"><button className="btn btn-default" type="submit">Clone</button></form>
        <form action={deleteComponentAction.bind(null, item.id)} className="inline"><DeleteButton /></form>
      </PageHeader>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card card-blue">
          <div className="card-header">Details</div>
          <div className="card-body text-sm space-y-2">
            <div className="flex justify-between"><span className="text-gray-500">Serial</span>{item.serial ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Category</span>{item.category?.name ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Location</span>{item.location?.name ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Total Qty</span>{item.qty}</div>
            <div className="flex justify-between"><span className="text-gray-500">Remaining</span><strong>{remaining}</strong></div>
            <div className="flex justify-between"><span className="text-gray-500">Purchase</span>{fmtDate(item.purchaseDate)} · {fmtMoney(item.purchaseCost)}</div>
            <div className="flex justify-between"><span className="text-gray-500">Order No.</span>{item.orderNumber ?? '—'}</div>
          </div>
        </div>
        <div className="xl:col-span-2 space-y-4">
          <div className="card">
            <div className="card-header">Assign to Asset</div>
            <div className="card-body">
              <form action={assignComponentAction.bind(null, item.id)} className="flex flex-wrap gap-2 items-end">
                <div><label className="label">Asset</label>
                  <select name="assetId" className="input w-64" required>
                    <option value="">— Select asset —</option>
                    {assets.map((a) => <option key={a.id} value={a.id}>{a.assetTag} — {a.name}</option>)}
                  </select></div>
                <div><label className="label">Qty</label><input name="qty" type="number" defaultValue={1} min={1} className="input w-20" /></div>
                <button className="btn btn-checkout" type="submit">Assign</button>
              </form>
            </div>
          </div>
          <div className="card">
            <div className="card-header">Assigned Assets</div>
            <table className="table">
              <thead><tr><th>Asset</th><th>Qty</th><th>Assigned</th><th></th></tr></thead>
              <tbody>
                {item.assets.map((a) => (
                  <tr key={a.id}>
                    <td><Link className="link" href={`/hardware/${a.asset.id}`}>{a.asset.assetTag} — {a.asset.name}</Link></td>
                    <td>{a.qty}</td>
                    <td>{fmtDate(a.assignedAt)}</td>
                    <td>
                      <form action={unassignComponentAction.bind(null, item.id, a.asset.id)}>
                        <button className="btn btn-success btn-sm" type="submit">Unassign</button>
                      </form>
                    </td>
                  </tr>
                ))}
                {item.assets.length === 0 && <tr><td colSpan={4} className="text-center text-gray-500 py-4">Not assigned to any assets.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
