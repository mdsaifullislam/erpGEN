import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { fmtDate } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function LicenseReport() {
  await requirePermission('reports.view');
  const licenses = await prisma.license.findMany({ include: { licenseSeats: true }, orderBy: { name: 'asc' } });
  return (
    <div>
      <PageHeader title="License Report">
        <a href="/api/export?module=license-report" className="btn btn-default">Export CSV</a>
      </PageHeader>
      <div className="card">
        <table className="table">
          <thead><tr><th>License</th><th>Total Seats</th><th>Used</th><th>Available</th><th>Expires</th></tr></thead>
          <tbody>
            {licenses.map((l) => {
              const used = l.licenseSeats.filter((s) => s.assetId || s.assignedToId).length;
              return (
                <tr key={l.id}>
                  <td><Link className="link" href={`/licenses/${l.id}`}>{l.name}</Link></td>
                  <td>{l.seats}</td><td>{used}</td><td>{l.seats - used}</td><td>{fmtDate(l.expirationDate)}</td>
                </tr>
              );
            })}
            {licenses.length === 0 && <tr><td colSpan={5} className="text-center text-gray-500 py-6">No licenses.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
