import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import { displayName, relativeTime, fmtDate } from '@/lib/utils';
import PageHeader, { CreateButton } from '@/components/PageHeader';
import ColumnChooser from '@/components/ColumnChooser';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string }> }) {
  await requirePermission('users.view');
  const { q, filter } = await searchParams;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = filter === 'deleted' ? { deletedAt: { not: null } } : { deletedAt: null };
  if (filter === 'superusers') where.role = 'superadmin';
  if (filter === 'admins') where.role = 'admin';
  if (filter === 'disabled') where.activated = false;
  if (filter === 'enabled') where.activated = true;
  if (filter === 'offboarding') {
    where.endDate = { not: null, gte: new Date(Date.now() - 30 * 86400000), lte: new Date(Date.now() + 90 * 86400000) };
  }
  if (q) where.OR = [
    { name: { contains: q, mode: 'insensitive' } },
    { username: { contains: q, mode: 'insensitive' } },
    { email: { contains: q, mode: 'insensitive' } },
  ];
  const settings = await getSettings();
  const users = await prisma.user.findMany({
    where,
    include: {
      department: true, location: true,
      _count: { select: { assetsAssigned: true, seatsAssigned: true, accessoryCheckouts: true, consumableAssignments: true } },
    },
    orderBy: { id: 'asc' },
    take: 500,
  });
  return (
    <div>
      <PageHeader title="People">
        <a href="/api/export?module=people" className="btn btn-default">Export</a>
        <CreateButton href="/people/new" label="Create New" />
      </PageHeader>
      <div className="flex justify-end mb-2 print-hide">
        <ColumnChooser storageKey="cols-people" columns={[
          { key: 'title', label: 'Title' }, { key: 'email', label: 'Email' }, { key: 'department', label: 'Department' },
          { key: 'location', label: 'Location' }, { key: 'assets', label: 'Assets' }, { key: 'licenses', label: 'Licenses' },
          { key: 'accessories', label: 'Accessories' }, { key: 'consumables', label: 'Consumables' }, { key: 'lastlogin', label: 'Last Login' },
        ]} />
      </div>
      <div className="flex gap-2 mb-3 flex-wrap">
        <Link href="/people" className="btn btn-default btn-sm">All</Link>
        <Link href="/people?filter=superusers" className="btn btn-default btn-sm">Superusers</Link>
        <Link href="/people?filter=admins" className="btn btn-default btn-sm">Admins</Link>
        <Link href="/people?filter=enabled" className="btn btn-default btn-sm">Login Enabled</Link>
        <Link href="/people?filter=disabled" className="btn btn-default btn-sm">Login Disabled</Link>
        <Link href="/people?filter=offboarding" className="btn btn-default btn-sm">Offboarding Soon</Link>
        <Link href="/people?filter=deleted" className="btn btn-default btn-sm">Deleted</Link>
        <form method="get" className="flex gap-2 ml-auto">
          <input name="q" defaultValue={q ?? ''} placeholder="Search people…" className="input !w-56" />
          <button className="btn btn-default btn-sm" type="submit">Search</button>
        </form>
      </div>
      <div className="card">
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Name</th><th>Username</th><th data-col="title">Title</th><th data-col="email">Email</th><th data-col="department">Department</th><th data-col="location">Location</th><th data-col="assets">Assets</th><th data-col="licenses">Licenses</th><th data-col="accessories">Accessories</th><th data-col="consumables">Consumables</th><th data-col="lastlogin">Last Login</th><th>Login</th><th className="print-hide">Actions</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><Link className="link font-medium" href={`/people/${u.id}`}>{u.avatarUrl ? <img src={u.avatarUrl} alt="" className="inline h-7 w-7 rounded-full object-cover mr-2" /> : null}{displayName(u.name, settings.name_display_format)}</Link>{u.vip ? <span className="badge bg-[#605ca8] ml-1">VIP</span> : null}{u.endDate && u.endDate >= new Date(Date.now() - 30 * 86400000) && u.endDate <= new Date(Date.now() + 90 * 86400000) ? <span className="badge bg-amber-500 ml-1" title={`End date ${fmtDate(u.endDate)}`}>Offboarding</span> : null}</td>
                  <td>{u.username}</td>
                  <td data-col="title">{u.jobTitle ?? '—'}</td>
                  <td data-col="email">{u.email}</td>
                  <td data-col="department">{u.department?.name ?? '—'}</td>
                  <td data-col="location">{u.location?.name ?? '—'}</td>
                  <td data-col="assets">{u._count.assetsAssigned}</td>
                  <td data-col="licenses">{u._count.seatsAssigned}</td>
                  <td data-col="accessories">{u._count.accessoryCheckouts}</td>
                  <td data-col="consumables">{u._count.consumableAssignments}</td>
                  <td data-col="lastlogin" className="whitespace-nowrap" title={u.lastLoginAt ? fmtDate(u.lastLoginAt) : undefined}>{relativeTime(u.lastLoginAt)}</td>
                  <td>{u.activated ? <span className="badge bg-green-600">Enabled</span> : <span className="badge bg-gray-500">Disabled</span>}</td>
                  <td className="print-hide"><Link href={`/people/${u.id}/edit`} className="btn btn-default btn-sm">Edit</Link></td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={13} className="text-center text-gray-500 py-6">No people found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
