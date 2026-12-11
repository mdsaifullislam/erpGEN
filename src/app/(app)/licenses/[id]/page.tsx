import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { fmtDate, fmtMoney } from '@/lib/utils';
import { deleteLicenseAction, checkoutSeatAction, checkinSeatAction, cloneLicenseAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function LicenseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('licenses.view');
  const { id } = await params;
  const license = await prisma.license.findUnique({
    where: { id: parseInt(id, 10) },
    include: {
      category: true, manufacturer: true, supplier: true, company: true,
      licenseSeats: { include: { asset: true, assignedTo: true }, orderBy: { id: 'asc' } },
    },
  });
  if (!license) notFound();
  const [users, assets] = await Promise.all([
    prisma.user.findMany({ where: { deletedAt: null, activated: true }, orderBy: { name: 'asc' } }),
    prisma.asset.findMany({ where: { deletedAt: null }, orderBy: { assetTag: 'asc' }, take: 500 }),
  ]);
  const used = license.licenseSeats.filter((s) => s.assetId || s.assignedToId).length;
  return (
    <div>
      <PageHeader title={license.name}>
        <Link href={`/licenses/${license.id}/edit`} className="btn btn-primary">Edit</Link>
        <form action={cloneLicenseAction.bind(null, license.id)} className="inline"><button className="btn btn-default" type="submit">Clone</button></form>
        <form action={deleteLicenseAction.bind(null, license.id)} className="inline">
          <DeleteButton />
        </form>
      </PageHeader>
      <div className="card card-blue mb-4">
        <div className="card-body grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <div><div className="text-gray-500">Product Key</div><div className="font-mono text-xs">{license.productKey ?? '—'}</div></div>
          <div><div className="text-gray-500">Category</div>{license.category?.name ?? '—'}</div>
          <div><div className="text-gray-500">Manufacturer</div>{license.manufacturer?.name ?? '—'}</div>
          <div><div className="text-gray-500">Supplier</div>{license.supplier?.name ?? '—'}</div>
          <div><div className="text-gray-500">Seats</div>{license.seats} total · {license.seats - used} available</div>
          <div><div className="text-gray-500">Purchase</div>{fmtDate(license.purchaseDate)} · {fmtMoney(license.purchaseCost)}</div>
          <div><div className="text-gray-500">Expires</div>{fmtDate(license.expirationDate)}</div>
          <div><div className="text-gray-500">Licensed To</div>{license.licensedToName ?? '—'} {license.licensedToEmail ? `<${license.licensedToEmail}>` : ''}</div>
        </div>
      </div>
      <div className="card">
        <div className="card-header">License Seats</div>
        <table className="table">
          <thead><tr><th>Seat</th><th>Checked Out To</th><th>Checkout</th><th></th></tr></thead>
          <tbody>
            {license.licenseSeats.map((s, i) => (
              <tr key={s.id}>
                <td>Seat {i + 1}</td>
                <td>{s.assignedTo ? `👤 ${s.assignedTo.name}` : s.asset ? `💻 ${s.asset.name} (${s.asset.assetTag})` : <span className="text-gray-400">Available</span>}</td>
                <td>
                  {s.assignedToId || s.assetId ? (
                    <form action={checkinSeatAction.bind(null, s.id)}>
                      <button className="btn btn-success btn-sm" type="submit">Checkin</button>
                    </form>
                  ) : (
                    <form action={checkoutSeatAction.bind(null, s.id)} className="flex gap-1 flex-wrap">
                      <select name="toType" className="input !w-24 !py-1">
                        <option value="user">User</option>
                        <option value="asset">Asset</option>
                      </select>
                      <select name="userId" className="input !w-44 !py-1">
                        <option value="">— User —</option>
                        {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                      </select>
                      <select name="assetId" className="input !w-44 !py-1">
                        <option value="">— Asset —</option>
                        {assets.map((a) => <option key={a.id} value={a.id}>{a.assetTag} — {a.name}</option>)}
                      </select>
                      <button className="btn btn-checkout btn-sm" type="submit">Checkout</button>
                    </form>
                  )}
                </td>
                <td></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
