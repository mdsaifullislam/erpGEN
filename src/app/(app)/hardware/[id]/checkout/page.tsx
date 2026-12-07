import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { checkoutAssetAction } from '@/lib/actions/assets';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('assets.checkout');
  const { id } = await params;
  const asset = await prisma.asset.findUnique({ where: { id: parseInt(id, 10) }, include: { model: { include: { category: true } } } });
  if (!asset) notFound();
  if (asset.assignedToId || asset.assignedLocationId || asset.assignedAssetId) redirect(`/hardware/${asset.id}`);
  const [users, locations, assets] = await Promise.all([
    prisma.user.findMany({ where: { deletedAt: null, activated: true }, orderBy: { name: 'asc' } }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
    prisma.asset.findMany({ where: { deletedAt: null, id: { not: asset.id } }, orderBy: { assetTag: 'asc' }, take: 500 }),
  ]);
  return (
    <div>
      <PageHeader title={`Checkout — ${asset.name} (${asset.assetTag})`} />
      <form action={checkoutAssetAction.bind(null, asset.id)} className="card card-blue max-w-2xl">
        <div className="card-body space-y-4">
          {asset.model.category?.requireAcceptance && (
            <div className="bg-yellow-50 border border-yellow-300 text-yellow-800 text-sm rounded px-3 py-2">
              This category requires acceptance — the user will need to accept this item after checkout.
            </div>
          )}
          <div>
            <label className="label">Checkout To</label>
            <select name="checkoutToType" className="input" defaultValue="user">
              <option value="user">User</option>
              <option value="location">Location</option>
              <option value="asset">Asset</option>
            </select>
          </div>
          <div>
            <label className="label">User</label>
            <select name="assignedUserId" className="input">
              <option value="">— Select user —</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.username})</option>)}
            </select>
          </div>
          <div>
            <label className="label">Location</label>
            <select name="assignedLocationId" className="input">
              <option value="">— Select location —</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Asset</label>
            <select name="assignedAssetId" className="input">
              <option value="">— Select asset —</option>
              {assets.map((a) => <option key={a.id} value={a.id}>{a.assetTag} — {a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Expected Checkin</label>
            <input type="date" name="expectedCheckin" className="input" />
          </div>
          <div>
            <label className="label">Note</label>
            <textarea name="note" className="input" rows={2} />
          </div>
        </div>
        <div className="px-4 py-3 border-t flex gap-2">
          <button type="submit" className="btn btn-checkout">Checkout</button>
          <a href={`/hardware/${asset.id}`} className="btn btn-default">Cancel</a>
        </div>
      </form>
    </div>
  );
}
