import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { fmtDate, relativeTime } from '@/lib/utils';
import { deleteUserAction, restoreUserAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function PersonDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  await requirePermission('users.view');
  const { id } = await params;
  const { tab: tabParam } = await searchParams;
  const tab = ['assets', 'licenses', 'accessories', 'consumables', 'eulas', 'managed', 'history'].includes(tabParam ?? '') ? (tabParam as string) : 'assets';
  const user = await prisma.user.findUnique({
    where: { id: parseInt(id, 10) },
    include: {
      department: true, location: true, company: true, manager: true,
      groups: { include: { group: true } },
      assetsAssigned: { include: { model: true, status: true } },
      seatsAssigned: { include: { license: true } },
      accessoryCheckouts: { include: { accessory: true }, where: { checkedInAt: null } },
      consumableAssignments: { include: { consumable: true } },
    },
  });
  if (!user) notFound();
  const eulas = tab === 'eulas'
    ? await prisma.checkoutAcceptance.findMany({ where: { assignedToId: user.id }, include: { asset: { include: { model: { include: { category: true } } } } }, orderBy: { createdAt: 'desc' }, take: 100 })
    : [];
  const managedUsers = tab === 'managed'
    ? await prisma.user.findMany({ where: { managerId: user.id, deletedAt: null }, orderBy: { name: 'asc' } })
    : [];
  const logs = tab === 'history'
    ? await prisma.actionLog.findMany({ where: { OR: [{ userId: user.id }, { targetType: 'User', targetId: user.id }] }, include: { user: true }, orderBy: { createdAt: 'desc' }, take: 50 })
    : [];
  return (
    <div>
      <PageHeader title={user.name}>
        <Link href={`/people/${user.id}/edit`} className="btn btn-primary">Edit</Link>
        {user.deletedAt ? (
          <form action={restoreUserAction.bind(null, user.id)} className="inline"><button className="btn btn-success" type="submit">Restore</button></form>
        ) : (
          <form action={deleteUserAction.bind(null, user.id)} className="inline"><DeleteButton label="Delete" confirmText="Soft-delete this user?" /></form>
        )}
      </PageHeader>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card card-blue">
          <div className="card-header">Profile</div>
          <div className="card-body text-sm space-y-2">
            {user.avatarUrl && <img src={user.avatarUrl} alt="" className="h-20 w-20 rounded-full object-cover" />}
            <div className="flex justify-between"><span className="text-gray-500">Username</span>{user.username}</div>
            <div className="flex justify-between"><span className="text-gray-500">Email</span>{user.email}</div>
            <div className="flex justify-between"><span className="text-gray-500">Role</span><span className="capitalize">{user.role}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Title</span>{user.jobTitle ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Phone</span>{user.phone ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Employee No.</span>{user.employeeNum ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Department</span>{user.department?.name ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Location</span>{user.location?.name ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Company</span>{user.company?.name ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Manager</span>{user.manager?.name ?? '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Groups</span>{user.groups.map((g) => g.group.name).join(', ') || '—'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Start Date</span>{fmtDate(user.startDate)}</div>
            <div className="flex justify-between"><span className="text-gray-500">End Date</span>{fmtDate(user.endDate)}</div>
            <div className="flex justify-between"><span className="text-gray-500">Last Login</span>{relativeTime(user.lastLoginAt)}</div>
            <div className="flex justify-between"><span className="text-gray-500">2FA Active</span>{user.twoFactorEnabled ? 'Yes' : 'No'}</div>
            <div className="flex justify-between"><span className="text-gray-500">VIP</span>{user.vip ? 'Yes' : 'No'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Remote</span>{user.remote ? 'Yes' : 'No'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Auto-Assign Licenses</span>{user.autoAssignLicenses ? 'Yes' : 'No'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Login Enabled</span>{user.activated ? 'Yes' : 'No'}</div>
            <div className="flex justify-between"><span className="text-gray-500">Created</span>{fmtDate(user.createdAt)}</div>
          </div>
        </div>
        <div className="xl:col-span-2">
          <nav className="tabs-nav">
            {[
              ['assets', 'Assets', user.assetsAssigned.length],
              ['licenses', 'Licenses', user.seatsAssigned.length],
              ['accessories', 'Accessories', user.accessoryCheckouts.length],
              ['consumables', 'Consumables', user.consumableAssignments.length],
              ['eulas', 'EULAs', 0],
              ['managed', 'Managed Users', 0],
              ['history', 'History', 0],
            ].map(([key, label, count]) => (
              <Link key={key as string} href={`/people/${user.id}?tab=${key}`} className={tab === key ? 'active' : ''}>
                {label as string}{(count as number) > 0 ? <span className="count">{count as number}</span> : null}
              </Link>
            ))}
          </nav>
          <div className="card !border-t-0 rounded-t-none">
            {tab === 'assets' && (
              <table className="table table-striped">
                <thead><tr><th>Tag</th><th>Name</th><th>Model</th><th>Status</th><th>Expected Checkin</th><th></th></tr></thead>
                <tbody>
                  {user.assetsAssigned.map((a) => (
                    <tr key={a.id}>
                      <td><Link className="link" href={`/hardware/${a.id}`}>{a.assetTag}</Link></td>
                      <td>{a.name}</td><td>{a.model.name}</td>
                      <td><span className="badge" style={{ background: a.status.color }}>{a.status.name}</span></td>
                      <td>{fmtDate(a.expectedCheckin)}</td>
                      <td><Link href={`/hardware/${a.id}/checkin`} className="btn btn-success btn-sm">Checkin</Link></td>
                    </tr>
                  ))}
                  {user.assetsAssigned.length === 0 && <tr><td colSpan={6} className="text-center text-gray-500 py-4">No assets checked out.</td></tr>}
                </tbody>
              </table>
            )}
            {tab === 'licenses' && (
              <table className="table table-striped">
                <thead><tr><th>License</th><th>Product Key</th><th>Expires</th></tr></thead>
                <tbody>
                  {user.seatsAssigned.map((s) => (
                    <tr key={s.id}>
                      <td><Link className="link" href={`/licenses/${s.licenseId}`}>{s.license.name}</Link></td>
                      <td className="font-mono text-xs">{s.license.productKey ?? '—'}</td>
                      <td>{fmtDate(s.license.expirationDate)}</td>
                    </tr>
                  ))}
                  {user.seatsAssigned.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">No licenses checked out.</td></tr>}
                </tbody>
              </table>
            )}
            {tab === 'accessories' && (
              <table className="table table-striped">
                <thead><tr><th>Accessory</th><th>Qty</th><th>Checked Out</th></tr></thead>
                <tbody>
                  {user.accessoryCheckouts.map((c) => (
                    <tr key={c.id}>
                      <td><Link className="link" href={`/accessories/${c.accessoryId}`}>{c.accessory.name}</Link></td>
                      <td>{c.qty}</td><td>{fmtDate(c.checkedOutAt)}</td>
                    </tr>
                  ))}
                  {user.accessoryCheckouts.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">No accessories checked out.</td></tr>}
                </tbody>
              </table>
            )}
            {tab === 'consumables' && (
              <table className="table table-striped">
                <thead><tr><th>Consumable</th><th>Qty</th><th>Date</th></tr></thead>
                <tbody>
                  {user.consumableAssignments.map((c) => (
                    <tr key={c.id}>
                      <td><Link className="link" href={`/consumables/${c.consumableId}`}>{c.consumable.name}</Link></td>
                      <td>{c.qty}</td><td>{fmtDate(c.createdAt)}</td>
                    </tr>
                  ))}
                  {user.consumableAssignments.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">No consumables assigned.</td></tr>}
                </tbody>
              </table>
            )}
            {tab === 'eulas' && (
              <table className="table table-striped">
                <thead><tr><th>Asset</th><th>Category</th><th>Status</th><th>Signature</th><th>Date</th></tr></thead>
                <tbody>
                  {eulas.map((a) => (
                    <tr key={a.id}>
                      <td><Link className="link" href={`/hardware/${a.assetId}`}>{a.asset.assetTag} — {a.asset.name}</Link></td>
                      <td>{a.asset.model.category?.name ?? '—'}</td>
                      <td>{a.acceptedAt ? '✅ Accepted' : a.declinedAt ? '❌ Declined' : '⏳ Pending'}</td>
                      <td className="italic">{a.signatureName ?? '—'}</td>
                      <td>{fmtDate(a.acceptedAt ?? a.declinedAt ?? a.createdAt)}</td>
                    </tr>
                  ))}
                  {eulas.length === 0 && <tr><td colSpan={5} className="text-center text-gray-500 py-4">No EULA acceptances for this user.</td></tr>}
                </tbody>
              </table>
            )}
            {tab === 'managed' && (
              <table className="table table-striped">
                <thead><tr><th>Name</th><th>Username</th><th>Title</th><th>Email</th></tr></thead>
                <tbody>
                  {managedUsers.map((u) => (
                    <tr key={u.id}>
                      <td><Link className="link" href={`/people/${u.id}`}>{u.name}</Link></td>
                      <td>{u.username}</td><td>{u.jobTitle ?? '—'}</td><td>{u.email}</td>
                    </tr>
                  ))}
                  {managedUsers.length === 0 && <tr><td colSpan={4} className="text-center text-gray-500 py-4">This user manages nobody.</td></tr>}
                </tbody>
              </table>
            )}
            {tab === 'history' && (
              <table className="table table-striped">
                <thead><tr><th>Date</th><th>Admin</th><th>Action</th><th>Item</th></tr></thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="whitespace-nowrap">{fmtDate(l.createdAt)}</td>
                      <td>{l.user?.name ?? 'System'}</td>
                      <td className="capitalize">{l.actionType}</td>
                      <td>{l.itemType}: {l.itemLabel ?? '—'}</td>
                    </tr>
                  ))}
                  {logs.length === 0 && <tr><td colSpan={4} className="text-center text-gray-500 py-4">No history.</td></tr>}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
