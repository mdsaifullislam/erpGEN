import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { getExpiringItems } from '@/lib/alerts';
import { isMailConfigured } from '@/lib/mail';
import { sendExpirationAlertsAction } from '@/lib/actions/modules';
import { fmtDate } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function AdminAlertsPage({ searchParams }: { searchParams: Promise<{ sent?: string; total?: string }> }) {
  await requirePermission('settings.manage');
  const sp = await searchParams;
  const settings = await getSettings();
  const mailReady = await isMailConfigured();
  const data = await getExpiringItems(parseInt(settings.expiring_alert_days || '30', 10));
  const total = data.expiringLicenses.length + data.warrantyAssets.length + data.overdueAssets.length;
  return (
    <div>
      <PageHeader title="Expiration & Overdue Alerts" />
      {sp.sent !== undefined && (
        <div className={`${sp.sent === '1' ? 'bg-green-50 border-green-300 text-green-800' : 'bg-yellow-50 border-yellow-300 text-yellow-800'} border text-sm rounded px-3 py-2 mb-3`}>
          {sp.sent === '1'
            ? `Alerts email sent to ${settings.alert_email} (${sp.total} item(s)).`
            : `Email was NOT sent (${sp.total} item(s) found). ${mailReady ? 'Check the alert email address / SMTP settings.' : 'SMTP is not configured — the summary was written to the server log instead.'}`}
        </div>
      )}
      <div className="card mb-4">
        <div className="card-body flex flex-wrap gap-3 items-center">
          <div className="text-sm">
            <strong>{total}</strong> item(s) need attention in the next 30 days.
            Alerts go to <strong>{settings.alert_email || '— (set Alert Email in Notifications settings)'}</strong>.
            {!mailReady && <span className="text-yellow-700"> SMTP is not configured (set SMTP_* env vars or Admin → Notifications), so sending is log-only.</span>}
          </div>
          <form action={sendExpirationAlertsAction}>
            <button className="btn btn-primary" type="submit">✉️ Send Expiration Alerts</button>
          </form>
          <Link href="/reports/expiring" className="btn btn-default">Full Expiring Report (90 days)</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card">
          <div className="card-header">Licenses Expiring ({data.expiringLicenses.length})</div>
          <table className="table">
            <thead><tr><th>License</th><th>Expires</th><th>Days</th></tr></thead>
            <tbody>
              {data.expiringLicenses.map((l) => (
                <tr key={l.id}>
                  <td><Link className="link" href={`/licenses/${l.id}`}>{l.name}</Link></td>
                  <td>{fmtDate(l.expirationDate)}</td>
                  <td className={l.daysLeft < 0 ? 'text-red-600 font-semibold' : ''}>{l.daysLeft < 0 ? `${-l.daysLeft} ago` : l.daysLeft}</td>
                </tr>
              ))}
              {data.expiringLicenses.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">None.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="card-header">Warranties Expiring ({data.warrantyAssets.length})</div>
          <table className="table">
            <thead><tr><th>Asset</th><th>Ends</th><th>Days</th></tr></thead>
            <tbody>
              {data.warrantyAssets.map((a) => (
                <tr key={a.id}>
                  <td><Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}</Link></td>
                  <td>{fmtDate(a.warrantyEnd)}</td>
                  <td className={a.daysLeft < 0 ? 'text-red-600 font-semibold' : ''}>{a.daysLeft < 0 ? `${-a.daysLeft} ago` : a.daysLeft}</td>
                </tr>
              ))}
              {data.warrantyAssets.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">None.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="card-header">Overdue Checkins ({data.overdueAssets.length})</div>
          <table className="table">
            <thead><tr><th>Asset</th><th>Expected</th><th>To</th></tr></thead>
            <tbody>
              {data.overdueAssets.map((a) => (
                <tr key={a.id}>
                  <td><Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}</Link></td>
                  <td className="text-red-600 font-semibold">{fmtDate(a.expectedCheckin)}</td>
                  <td>{a.assignedToName ?? '—'}</td>
                </tr>
              ))}
              {data.overdueAssets.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">None.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
