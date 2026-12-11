import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { fmtDate, fmtDateTime, fmtMoney } from '@/lib/utils';
import { deleteAccessoryAction, checkoutAccessoryAction, checkinAccessoryAction, cloneAccessoryAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AccessoryDetail({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('accessories.view');
  const { id } = await params;
  const item = await prisma.accessory.findUnique({
    where: { id: parseInt(id, 10) },
    include: {
      category: true, manufacturer: true, supplier: true, location: true, company: true,
      checkouts: { include: { assignedTo: true }, orderBy: { checkedOutAt: 'desc' } },
    },
  });
  if (!item) notFound();
  const users = await prisma.user.findMany({ where: { deletedAt: null, activated: true }, orderBy: { name: 'asc' } });
  const used = item.checkouts.filter((c) => !c.checkedInAt).reduce((s, c) => s + c.qty, 0);
  const remaining = item.qty - used;
  return (
    <div>
      <PageHeader title={item.name}>
        <Link href={`/accessories/${item.id}/edit`} className="btn btn-primary">Edit</Link>
        <form action={cloneAccessoryAction.bind(null, item.id)} className="inline"><button className="btn btn-default" type="submit">Clone</button></form>
        <form action={deleteAccessoryAction.bind(null, item.id)} className="inline"><DeleteButton /></form>
      </PageHeader>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card card-blue">
          <div className="card-header">Details</div>
          <div className="card-body text-sm space-y-2">
            {item.imageUrl && <img src={item.imageUrl} alt="" className="h-28 object-contain" />}
            <div className="flex justify-between"><span className="text-gray-500">Category</span>{item.category?.name ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Manufacturer</span>{item.manufacturer?.name ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Model No.</span>{item.modelNumber ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Location</span>{item.location?.name ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Total Qty</span>{item.qty}</div>
            <div className="flex justify-between"><span className="text-gray-500">Remaining</span><strong>{remaining}</strong></div>
            <div className="flex justify-between"><span className="text-gray-500">Min QTY</span>{item.minQty ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Purchase</span>{fmtDate(item.purchaseDate)} · {fmtMoney(item.purchaseCost)}</div>
          </div>
        </div>
        <div className="xl:col-span-2 space-y-4">
          <div className="card">
            <div className="card-header">Checkout Accessory</div>
            <div className="card-body">
              <form action={checkoutAccessoryAction.bind(null, item.id)} className="flex flex-wrap gap-2 items-end">
                <div><label className="label">User</label>
                  <select name="userId" className="input w-56" required>
                    <option value="">— Select user —</option>
                    {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select></div>
                <div><label className="label">Qty</label><input name="qty" type="number" defaultValue={1} min={1} max={remaining} className="input w-20" /></div>
                <div><label className="label">Note</label><input name="note" className="input w-48" /></div>
                <button className="btn btn-checkout" type="submit" disabled={remaining <= 0}>Checkout</button>
              </form>
            </div>
          </div>
          <div className="card">
            <div className="card-header">Checkout History</div>
            <table className="table">
              <thead><tr><th>User</th><th>Qty</th><th>Checked Out</th><th>Checked In</th><th></th></tr></thead>
              <tbody>
                {item.checkouts.map((c) => (
                  <tr key={c.id}>
                    <td>{c.assignedTo.name}</td>
                    <td>{c.qty}</td>
                    <td>{fmtDateTime(c.checkedOutAt)}</td>
                    <td>{c.checkedInAt ? fmtDateTime(c.checkedInAt) : <span className="badge bg-[#3c8dbc]">Out</span>}</td>
                    <td>{!c.checkedInAt && (
                      <form action={checkinAccessoryAction.bind(null, c.id, item.id)}>
                        <button className="btn btn-success btn-sm" type="submit">Checkin</button>
                      </form>)}
                    </td>
                  </tr>
                ))}
                {item.checkouts.length === 0 && <tr><td colSpan={5} className="text-center text-gray-500 py-4">No checkouts yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
