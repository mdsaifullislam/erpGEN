import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { fmtDate } from '@/lib/utils';
import { deleteUserAction, restoreUserAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';

export const dynamic = 'force-dynamic';

export default async function PersonDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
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
            <div className="flex justify-between"><span className="text-gray-500">Created</span>{fmtDate(user.createdAt)}</div>
          </div>
        </div>
        <div className="xl:col-span-2 space-y-4">
          <div className="card">
            <div className="card-header">Checked Out Assets ({user.assetsAssigned.length})</div>
            <table className="table">
              <thead><tr><th>Tag</th><th>Name</th><th>Model</th><th>Status</th><th>Expected Checkin</th></tr></thead>
              <tbody>
                {user.assetsAssigned.map((a) => (
                  <tr key={a.id}>
                    <td><Link className="link" href={`/hardware/${a.id}`}>{a.assetTag}</Link></td>
                    <td>{a.name}</td><td>{a.model.name}</td>
                    <td><span className="badge" style={{ background: a.status.color }}>{a.status.name}</span></td>
                    <td>{fmtDate(a.expectedCheckin)}</td>
                  </tr>
                ))}
                {user.assetsAssigned.length === 0 && <tr><td colSpan={5} className="text-center text-gray-500 py-4">No assets checked out.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="card">
              <div className="card-header">Licenses ({user.seatsAssigned.length})</div>
              <div className="card-body text-sm space-y-1">
                {user.seatsAssigned.map((s) => <div key={s.id}>{s.license.name}</div>)}
                {user.seatsAssigned.length === 0 && <p className="text-gray-500">None</p>}
              </div>
            </div>
            <div className="card">
              <div className="card-header">Accessories ({user.accessoryCheckouts.length})</div>
              <div className="card-body text-sm space-y-1">
                {user.accessoryCheckouts.map((c) => <div key={c.id}>{c.accessory.name} × {c.qty}</div>)}
                {user.accessoryCheckouts.length === 0 && <p className="text-gray-500">None</p>}
              </div>
            </div>
            <div className="card">
              <div className="card-header">Consumables ({user.consumableAssignments.length})</div>
              <div className="card-body text-sm space-y-1">
                {user.consumableAssignments.map((c) => <div key={c.id}>{c.consumable.name} × {c.qty}</div>)}
                {user.consumableAssignments.length === 0 && <p className="text-gray-500">None</p>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
