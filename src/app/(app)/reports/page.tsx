import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

const REPORTS = [
  { href: '/reports/activity', icon: '📋', title: 'Activity Report', desc: 'All creates, checkouts, checkins and changes' },
  { href: '/reports/custom', icon: '🧩', title: 'Custom Asset Report', desc: 'Pick columns and filters, download CSV' },
  { href: '/reports/depreciation', icon: '📉', title: 'Depreciation Report', desc: 'Purchase cost vs straight-line current value' },
  { href: '/reports/licenses', icon: '🔑', title: 'License Report', desc: 'Seats total / available per license' },
  { href: '/reports/accessories', icon: '🖱️', title: 'Accessory Report', desc: 'Checkouts per accessory' },
  { href: '/reports/maintenances', icon: '🛠️', title: 'Asset Maintenance Report', desc: 'Maintenance history and costs' },
  { href: '/reports/audit-log', icon: '🧾', title: 'Audit Log', desc: 'Audit actions and upcoming audit dates' },
  { href: '/reports/expiring', icon: '⏰', title: 'Expiring Assets & Licenses', desc: 'Licenses and warranties expiring within 90 days' },
  { href: '/reports/unaccepted', icon: '✍️', title: 'Unaccepted Assets', desc: 'Checkouts still waiting for user acceptance' },
  { href: '/reports/reorder', icon: '📦', title: 'Reorder List', desc: 'Items at/below minimum quantity with suggested reorder amounts — printable' },
];

export default async function ReportsIndex() {
  await requirePermission('reports.view');
  return (
    <div>
      <PageHeader title="Reports" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {REPORTS.map((r) => (
          <Link key={r.href} href={r.href} className="card hover:shadow-md transition p-4 flex gap-3">
            <span className="text-3xl">{r.icon}</span>
            <span><span className="block font-semibold">{r.title}</span><span className="block text-sm text-gray-500">{r.desc}</span></span>
          </Link>
        ))}
      </div>
    </div>
  );
}
