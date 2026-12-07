import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { ADMIN_SECTIONS } from '@/lib/admin-sections';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function AdminHubPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requirePermission('settings.manage');
  const { saved } = await searchParams;
  const tiles = [
    ...ADMIN_SECTIONS.map((s) => ({ href: `/admin/${s.slug}`, icon: s.icon, title: s.title, description: s.description })),
    { href: '/admin/labels', icon: '🖨️', title: 'Labels', description: 'Label templates, sizes & preview' },
    { href: '/settings/groups', icon: '👥', title: 'Groups', description: 'Account permission groups' },
    { href: '/admin/backups', icon: '💾', title: 'Backups & Restore', description: 'Generate, download, upload & restore JSON backups' },
    { href: '/admin/login-attempts', icon: '🧾', title: 'Login Attempts', description: 'Successful & failed sign-ins' },
    { href: '/admin/purge', icon: '🗑️', title: 'Purge Deleted Records', description: 'Permanently remove soft-deleted records' },
    { href: '/admin/sync-adapters', icon: '🔄', title: 'Sync Adapters', description: 'MDM/RMM provider configuration' },
    { href: '/account/api-tokens', icon: '🔑', title: 'OAuth & API', description: 'Personal API tokens' },
    { href: '/reports/audit-log', icon: '🧾', title: 'Audit Log', description: 'Full activity log' },
    { href: '/admin/requests', icon: '📨', title: 'Pending Requests', description: 'User checkout requests' },
    { href: '/admin/alerts', icon: '⏰', title: 'Expiration Alerts', description: 'Expiring licenses/warranties, overdue checkins — email the summary' },
  ];
  return (
    <div>
      <PageHeader title="Admin Settings" />
      {saved && <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2 mb-3">Settings saved.</div>}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
        {tiles.map((t) => (
          <Link key={t.href + t.title} href={t.href} className="card hover:shadow-md transition p-4 flex gap-3 items-start">
            <span className="text-3xl">{t.icon}</span>
            <span>
              <span className="block font-semibold">{t.title}</span>
              <span className="block text-sm text-gray-500">{t.description}</span>
            </span>
          </Link>
        ))}
      </div>
      <div className="card mt-4">
        <div className="card-header">System Information</div>
        <div className="card-body text-sm grid grid-cols-2 md:grid-cols-4 gap-3">
          <div><div className="text-gray-500">App</div>erpGEN Asset Management</div>
          <div><div className="text-gray-500">Stack</div>Next.js 15 · TypeScript</div>
          <div><div className="text-gray-500">Database</div>PostgreSQL (Prisma)</div>
          <div><div className="text-gray-500">License</div>AGPLv3 (Snipe-IT inspired)</div>
        </div>
      </div>
    </div>
  );
}
