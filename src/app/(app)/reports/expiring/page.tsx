import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { getExpiringItems } from '@/lib/alerts';
import { fmtDate } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function ExpiringReportPage() {
  await requirePermission('reports.view');
  const data = await getExpiringItems(90);
  return (
    <div>
      <PageHeader title="Expiring Assets & Licenses (90 days)">
        <a className="btn btn-default" href="/api/export?module=licenses">Export Licenses CSV</a>
      </PageHeader>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="card card-blue">
          <div className="card-header">Licenses Expiring</div>
          <table className="table">
            <thead><tr><th>License</th><th>Expiration</th><th>Days Left</th></tr></thead>
            <tbody>
              {data.expiringLicenses.map((l) => (
                <tr key={l.id}>
                  <td><Link className="link" href={`/licenses/${l.id}`}>{l.name}</Link></td>
                  <td>{fmtDate(l.expirationDate)}</td>
                  <td className={l.daysLeft < 0 ? 'text-red-600 font-semibold' : ''}>{l.daysLeft}</td>
                </tr>
              ))}
              {data.expiringLicenses.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">No licenses expiring within 90 days.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card card-blue">
          <div className="card-header">Asset Warranties Expiring</div>
          <table className="table">
            <thead><tr><th>Asset</th><th>Warranty Ends</th><th>Days Left</th></tr></thead>
            <tbody>
              {data.warrantyAssets.map((a) => (
                <tr key={a.id}>
                  <td><Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}</Link></td>
                  <td>{fmtDate(a.warrantyEnd)}</td>
                  <td className={a.daysLeft < 0 ? 'text-red-600 font-semibold' : ''}>{a.daysLeft}</td>
                </tr>
              ))}
              {data.warrantyAssets.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">No warranties expiring within 90 days.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
