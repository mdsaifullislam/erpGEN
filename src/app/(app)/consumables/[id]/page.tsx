import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { fmtDate, fmtDateTime, fmtMoney } from '@/lib/utils';
import { deleteConsumableAction, checkoutConsumableAction, cloneConsumableAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ConsumableDetail({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('consumables.view');
  const { id } = await params;
  const item = await prisma.consumable.findUnique({
    where: { id: parseInt(id, 10) },
    include: {
      category: true, manufacturer: true, supplier: true, location: true, company: true,
      assignments: { include: { assignedTo: true }, orderBy: { createdAt: 'desc' } },
    },
  });
  if (!item) notFound();
  const users = await prisma.user.findMany({ where: { deletedAt: null, activated: true }, orderBy: { name: 'asc' } });
  return (
    <div>
      <PageHeader title={item.name}>
        <Link href={`/consumables/${item.id}/edit`} className="btn btn-primary">Edit</Link>
        <form action={cloneConsumableAction.bind(null, item.id)} className="inline"><button className="btn btn-default" type="submit">Clone</button></form>
        <form action={deleteConsumableAction.bind(null, item.id)} className="inline"><DeleteButton /></form>
      </PageHeader>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card card-blue">
          <div className="card-header">Details</div>
          <div className="card-body text-sm space-y-2">
            <div className="flex justify-between"><span className="text-gray-500">Category</span>{item.category?.name ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Manufacturer</span>{item.manufacturer?.name ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Model No.</span>{item.modelNumber ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Item No.</span>{item.itemNo ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Location</span>{item.location?.name ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Remaining Qty</span><strong>{item.qty}</strong></div>
            <div className="flex justify-between"><span className="text-gray-500">Min QTY</span>{item.minQty ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Purchase</span>{fmtDate(item.purchaseDate)} · {fmtMoney(item.purchaseCost)}</div>
          </div>
        </div>
        <div className="xl:col-span-2 space-y-4">
          <div className="card">
            <div className="card-header">Checkout Consumable</div>
            <div className="card-body">
              <form action={checkoutConsumableAction.bind(null, item.id)} className="flex flex-wrap gap-2 items-end">
                <div><label className="label">User</label>
                  <select name="userId" className="input w-56" required>
                    <option value="">— Select user —</option>
                    {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select></div>
                <div><label className="label">Qty</label><input name="qty" type="number" defaultValue={1} min={1} max={item.qty} className="input w-20" /></div>
                <div><label className="label">Note</label><input name="note" className="input w-48" /></div>
                <button className="btn btn-checkout" type="submit" disabled={item.qty <= 0}>Checkout</button>
              </form>
            </div>
          </div>
          <div className="card">
            <div className="card-header">Assignments</div>
            <table className="table">
              <thead><tr><th>User</th><th>Qty</th><th>Date</th><th>Note</th></tr></thead>
              <tbody>
                {item.assignments.map((a) => (
                  <tr key={a.id}><td>{a.assignedTo.name}</td><td>{a.qty}</td><td>{fmtDateTime(a.createdAt)}</td><td>{a.note ?? '—'}</td></tr>
                ))}
                {item.assignments.length === 0 && <tr><td colSpan={4} className="text-center text-gray-500 py-4">No assignments yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
