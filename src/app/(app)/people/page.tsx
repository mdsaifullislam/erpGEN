import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import PageHeader, { CreateButton } from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string }> }) {
  const { q, filter } = await searchParams;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = filter === 'deleted' ? { deletedAt: { not: null } } : { deletedAt: null };
  if (filter === 'superusers') where.role = 'superadmin';
  if (filter === 'admins') where.role = 'admin';
  if (filter === 'disabled') where.activated = false;
  if (filter === 'enabled') where.activated = true;
  if (q) where.OR = [
    { name: { contains: q, mode: 'insensitive' } },
    { username: { contains: q, mode: 'insensitive' } },
    { email: { contains: q, mode: 'insensitive' } },
  ];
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
      <div className="flex gap-2 mb-3 flex-wrap">
        <Link href="/people" className="btn btn-default btn-sm">All</Link>
        <Link href="/people?filter=superusers" className="btn btn-default btn-sm">Superusers</Link>
        <Link href="/people?filter=admins" className="btn btn-default btn-sm">Admins</Link>
        <Link href="/people?filter=disabled" className="btn btn-default btn-sm">Login Disabled</Link>
        <Link href="/people?filter=deleted" className="btn btn-default btn-sm">Deleted</Link>
        <form method="get" className="flex gap-2 ml-auto">
          <input name="q" defaultValue={q ?? ''} placeholder="Search people…" className="input !w-56" />
          <button className="btn btn-default btn-sm" type="submit">Search</button>
        </form>
      </div>
      <div className="card">
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Name</th><th>Username</th><th>Title</th><th>Email</th><th>Department</th><th>Location</th><th>Assets</th><th>Licenses</th><th>Accessories</th><th>Consumables</th><th>Login</th><th>Actions</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><Link className="link font-medium" href={`/people/${u.id}`}>{u.avatarUrl ? <img src={u.avatarUrl} alt="" className="inline h-7 w-7 rounded-full object-cover mr-2" /> : null}{u.name}</Link></td>
                  <td>{u.username}</td>
                  <td>{u.jobTitle ?? '—'}</td>
                  <td>{u.email}</td>
                  <td>{u.department?.name ?? '—'}</td>
                  <td>{u.location?.name ?? '—'}</td>
                  <td>{u._count.assetsAssigned}</td>
                  <td>{u._count.seatsAssigned}</td>
                  <td>{u._count.accessoryCheckouts}</td>
                  <td>{u._count.consumableAssignments}</td>
                  <td>{u.activated ? <span className="badge bg-green-600">Enabled</span> : <span className="badge bg-gray-500">Disabled</span>}</td>
                  <td><Link href={`/people/${u.id}/edit`} className="btn btn-default btn-sm">Edit</Link></td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={12} className="text-center text-gray-500 py-6">No people found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
