import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { fmtDate } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';
import { requireAnyPermission, MODULE_VIEW_PERMISSIONS } from '@/lib/auth';

export const dynamic = 'force-dynamic';

interface CalEvent { date: Date; kind: string; label: React.ReactNode; color: string }

const KIND_FILTERS = [
  { key: 'checkin', label: 'Expected Checkins' },
  { key: 'checkedout', label: 'Checked Out' },
  { key: 'license-expiration', label: 'License Expirations' },
  { key: 'license-termination', label: 'License Terminations' },
  { key: 'warranty', label: 'Warranty Expirations' },
  { key: 'eol', label: 'Asset EOL' },
  { key: 'audit', label: 'Audits Due' },
  { key: 'maintenance', label: 'Maintenances' },
  { key: 'employment-start', label: 'Employment Starts' },
  { key: 'employment-end', label: 'Employment Ends' },
] as const;

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  await requireAnyPermission(MODULE_VIEW_PERMISSIONS);
  const { kind } = await searchParams;
  const show = (k: string) => !kind || kind === k;
  const [checkins, licenses, warranties, audits, maintenances, terminations, eols, checkouts, starts, ends] = await Promise.all([
    prisma.asset.findMany({ where: { deletedAt: null, expectedCheckin: { not: null } }, select: { id: true, name: true, assetTag: true, expectedCheckin: true } }),
    prisma.license.findMany({ where: { expirationDate: { not: null } }, select: { id: true, name: true, expirationDate: true } }),
    prisma.asset.findMany({ where: { deletedAt: null, purchaseDate: { not: null }, warrantyMonths: { not: null } }, select: { id: true, name: true, assetTag: true, purchaseDate: true, warrantyMonths: true } }),
    prisma.asset.findMany({ where: { deletedAt: null, nextAuditDate: { not: null } }, select: { id: true, name: true, assetTag: true, nextAuditDate: true } }),
    prisma.maintenance.findMany({ where: { completionDate: null, startDate: { not: null } }, select: { id: true, title: true, startDate: true, repeat: true, asset: { select: { id: true, assetTag: true } } } }),
    prisma.license.findMany({ where: { terminationDate: { not: null } }, select: { id: true, name: true, terminationDate: true } }),
    prisma.asset.findMany({ where: { deletedAt: null, purchaseDate: { not: null } }, include: { model: { select: { eolMonths: true } } } }),
    prisma.asset.findMany({ where: { deletedAt: null, lastCheckoutAt: { not: null } }, select: { id: true, name: true, assetTag: true, lastCheckoutAt: true, assignedTo: { select: { name: true } } } }),
    prisma.user.findMany({ where: { deletedAt: null, startDate: { not: null } }, select: { id: true, name: true, startDate: true } }),
    prisma.user.findMany({ where: { deletedAt: null, endDate: { not: null } }, select: { id: true, name: true, endDate: true } }),
  ]);
  const events: CalEvent[] = [];
  if (show('checkin')) for (const a of checkins) if (a.expectedCheckin) events.push({ date: a.expectedCheckin, kind: 'Expected Checkin', color: '#3c8dbc', label: <Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}</Link> });
  if (show('license-expiration')) for (const l of licenses) if (l.expirationDate) events.push({ date: l.expirationDate, kind: 'License Expiration', color: '#dd4b39', label: <Link className="link" href={`/licenses/${l.id}`}>{l.name}</Link> });
  if (show('license-termination')) for (const l of terminations) if (l.terminationDate) events.push({ date: l.terminationDate, kind: 'License Termination', color: '#922b21', label: <Link className="link" href={`/licenses/${l.id}`}>{l.name}</Link> });
  if (show('warranty')) for (const a of warranties) {
    if (!a.purchaseDate || !a.warrantyMonths) continue;
    const end = new Date(a.purchaseDate); end.setMonth(end.getMonth() + a.warrantyMonths);
    events.push({ date: end, kind: 'Warranty Expiration', color: '#f39c12', label: <Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}</Link> });
  }
  if (show('eol')) for (const a of eols) {
    if (!a.purchaseDate || !a.model.eolMonths) continue;
    const eol = new Date(a.purchaseDate); eol.setMonth(eol.getMonth() + a.model.eolMonths);
    events.push({ date: eol, kind: 'Asset EOL', color: '#7d3c98', label: <Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}</Link> });
  }
  if (show('audit')) for (const a of audits) if (a.nextAuditDate) events.push({ date: a.nextAuditDate, kind: 'Audit Due', color: '#605ca8', label: <Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}</Link> });
  if (show('maintenance')) for (const m of maintenances) if (m.startDate) events.push({ date: m.startDate, kind: m.repeat ? `Maintenance (${m.repeat})` : 'Maintenance', color: '#00a65a', label: <Link className="link" href={`/maintenances/${m.id}/edit`}>{m.asset.assetTag} — {m.title}</Link> });
  if (show('checkedout')) for (const a of checkouts) if (a.lastCheckoutAt) events.push({ date: a.lastCheckoutAt, kind: 'Checked Out', color: '#00c0ef', label: <Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}{a.assignedTo ? ` → ${a.assignedTo.name}` : ''}</Link> });
  if (show('employment-start')) for (const u of starts) if (u.startDate) events.push({ date: u.startDate, kind: 'Employment Start', color: '#39cccc', label: <Link className="link" href={`/people/${u.id}`}>{u.name}</Link> });
  if (show('employment-end')) for (const u of ends) if (u.endDate) events.push({ date: u.endDate, kind: 'Employment End', color: '#d81b60', label: <Link className="link" href={`/people/${u.id}`}>{u.name}</Link> });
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
      <div className="flex flex-wrap gap-2 mb-3">
        <Link href="/calendar" className={`btn btn-sm ${!kind ? 'btn-primary' : 'btn-default'}`}>All Events</Link>
        {KIND_FILTERS.map((f) => (
          <Link key={f.key} href={`/calendar?kind=${f.key}`} className={`btn btn-sm ${kind === f.key ? 'btn-primary' : 'btn-default'}`}>{f.label}</Link>
        ))}
      </div>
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
