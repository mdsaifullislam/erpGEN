import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { fmtDate } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

interface CalEvent { date: Date; kind: string; label: React.ReactNode; color: string }

export default async function CalendarPage() {
  const [checkins, licenses, warranties, audits, maintenances] = await Promise.all([
    prisma.asset.findMany({ where: { deletedAt: null, expectedCheckin: { not: null } }, select: { id: true, name: true, assetTag: true, expectedCheckin: true } }),
    prisma.license.findMany({ where: { expirationDate: { not: null } }, select: { id: true, name: true, expirationDate: true } }),
    prisma.asset.findMany({ where: { deletedAt: null, purchaseDate: { not: null }, warrantyMonths: { not: null } }, select: { id: true, name: true, assetTag: true, purchaseDate: true, warrantyMonths: true } }),
    prisma.asset.findMany({ where: { deletedAt: null, nextAuditDate: { not: null } }, select: { id: true, name: true, assetTag: true, nextAuditDate: true } }),
    prisma.maintenance.findMany({ where: { completionDate: null, startDate: { not: null } }, select: { id: true, title: true, startDate: true, repeat: true, asset: { select: { id: true, assetTag: true } } } }),
  ]);
  const events: CalEvent[] = [];
  for (const a of checkins) if (a.expectedCheckin) events.push({ date: a.expectedCheckin, kind: 'Expected Checkin', color: '#3c8dbc', label: <Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}</Link> });
  for (const l of licenses) if (l.expirationDate) events.push({ date: l.expirationDate, kind: 'License Expiration', color: '#dd4b39', label: <Link className="link" href={`/licenses/${l.id}`}>{l.name}</Link> });
  for (const a of warranties) {
    if (!a.purchaseDate || !a.warrantyMonths) continue;
    const end = new Date(a.purchaseDate); end.setMonth(end.getMonth() + a.warrantyMonths);
    events.push({ date: end, kind: 'Warranty Expiration', color: '#f39c12', label: <Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}</Link> });
  }
  for (const a of audits) if (a.nextAuditDate) events.push({ date: a.nextAuditDate, kind: 'Audit Due', color: '#605ca8', label: <Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}</Link> });
  for (const m of maintenances) if (m.startDate) events.push({ date: m.startDate, kind: m.repeat ? `Maintenance (${m.repeat})` : 'Maintenance', color: '#00a65a', label: <Link className="link" href={`/maintenances/${m.id}/edit`}>{m.asset.assetTag} — {m.title}</Link> });
  events.sort((x, y) => x.date.getTime() - y.date.getTime());
  const groups = new Map<string, CalEvent[]>();
  for (const e of events) {
    const key = e.date.toISOString().slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  const monthName = (key: string) => new Date(`${key}-02T00:00:00`).toLocaleString('en-US', { month: 'long', year: 'numeric' });
  return (
    <div>
      <PageHeader title="Calendar" />
      <div className="space-y-4">
        {[...groups.entries()].map(([key, evts]) => (
          <div key={key} className="card">
            <div className="card-header">{monthName(key)}</div>
            <table className="table">
              <tbody>
                {evts.map((e, i) => (
                  <tr key={i}>
                    <td className="w-32">{fmtDate(e.date)}</td>
                    <td className="w-44"><span className="badge" style={{ background: e.color }}>{e.kind}</span></td>
                    <td>{e.label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        {events.length === 0 && <div className="card"><div className="card-body text-gray-500">No scheduled events.</div></div>}
      </div>
    </div>
  );
}
