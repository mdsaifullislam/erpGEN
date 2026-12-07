import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function AccessoryReport() {
  await requirePermission('reports.view');
  const accessories = await prisma.accessory.findMany({
    include: { checkouts: true },
    orderBy: { name: 'asc' },
  });
  return (
    <div>
      <PageHeader title="Accessory Report" />
      <div className="card">
        <table className="table">
          <thead><tr><th>Accessory</th><th>Total Qty</th><th>Checked Out</th><th>Remaining</th><th>Total Checkouts</th></tr></thead>
          <tbody>
            {accessories.map((a) => {
              const out = a.checkouts.filter((c) => !c.checkedInAt).reduce((s, c) => s + c.qty, 0);
              return (
                <tr key={a.id}>
                  <td><Link className="link" href={`/accessories/${a.id}`}>{a.name}</Link></td>
                  <td>{a.qty}</td><td>{out}</td><td>{a.qty - out}</td><td>{a.checkouts.length}</td>
                </tr>
              );
            })}
            {accessories.length === 0 && <tr><td colSpan={5} className="text-center text-gray-500 py-6">No accessories.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
