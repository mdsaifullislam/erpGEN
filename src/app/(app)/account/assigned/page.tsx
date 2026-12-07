import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { fmtDate } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';
import PrintButton from '@/components/PrintButton';

export const dynamic = 'force-dynamic';

/** Printable list of everything currently assigned to the signed-in user. */
export default async function AssignedPrintPage() {
  const me = await getCurrentUser();
  if (!me) return null;
  const [assets, seats, accessories, consumables] = await Promise.all([
    prisma.asset.findMany({ where: { assignedToId: me.id, deletedAt: null }, include: { model: true, status: true }, orderBy: { assetTag: 'asc' } }),
    prisma.licenseSeat.findMany({ where: { assignedToId: me.id }, include: { license: true } }),
    prisma.accessoryCheckout.findMany({ where: { assignedToId: me.id, checkedInAt: null }, include: { accessory: true } }),
    prisma.consumableAssignment.findMany({ where: { assignedToId: me.id }, include: { consumable: true } }),
  ]);
  return (
    <div>
      <PageHeader title={`Items Assigned to ${me.name}`}>
        <PrintButton />
      </PageHeader>
      <div className="card">
        <div className="card-body space-y-6 text-sm">
          <section>
            <h3 className="font-semibold mb-2">Assets ({assets.length})</h3>
            <table className="table table-striped">
              <thead><tr><th>Asset Tag</th><th>Name</th><th>Model</th><th>Status</th><th>Expected Checkin</th></tr></thead>
              <tbody>
                {assets.map((a) => (
                  <tr key={a.id}><td>{a.assetTag}</td><td>{a.name}</td><td>{a.model.name}</td><td>{a.status.name}</td><td>{fmtDate(a.expectedCheckin)}</td></tr>
                ))}
                {assets.length === 0 && <tr><td colSpan={5} className="text-gray-500">None</td></tr>}
              </tbody>
            </table>
          </section>
          <section>
            <h3 className="font-semibold mb-2">Licenses ({seats.length})</h3>
            <table className="table table-striped">
              <thead><tr><th>License</th><th>Product Key</th><th>Expires</th></tr></thead>
              <tbody>
                {seats.map((s) => (
                  <tr key={s.id}><td>{s.license.name}</td><td className="font-mono text-xs">{s.license.productKey ?? '—'}</td><td>{fmtDate(s.license.expirationDate)}</td></tr>
                ))}
                {seats.length === 0 && <tr><td colSpan={3} className="text-gray-500">None</td></tr>}
              </tbody>
            </table>
          </section>
          <section>
            <h3 className="font-semibold mb-2">Accessories ({accessories.length})</h3>
            <table className="table table-striped">
              <thead><tr><th>Accessory</th><th>Qty</th><th>Checked Out</th></tr></thead>
              <tbody>
                {accessories.map((c) => (
                  <tr key={c.id}><td>{c.accessory.name}</td><td>{c.qty}</td><td>{fmtDate(c.checkedOutAt)}</td></tr>
                ))}
                {accessories.length === 0 && <tr><td colSpan={3} className="text-gray-500">None</td></tr>}
              </tbody>
            </table>
          </section>
          <section>
            <h3 className="font-semibold mb-2">Consumables ({consumables.length})</h3>
            <table className="table table-striped">
              <thead><tr><th>Consumable</th><th>Qty</th><th>Date</th></tr></thead>
              <tbody>
                {consumables.map((c) => (
                  <tr key={c.id}><td>{c.consumable.name}</td><td>{c.qty}</td><td>{fmtDate(c.createdAt)}</td></tr>
                ))}
                {consumables.length === 0 && <tr><td colSpan={3} className="text-gray-500">None</td></tr>}
              </tbody>
            </table>
          </section>
          <p className="text-gray-400 text-xs">Generated {new Date().toLocaleString()} for {me.name} ({me.email}).</p>
        </div>
      </div>
    </div>
  );
}
