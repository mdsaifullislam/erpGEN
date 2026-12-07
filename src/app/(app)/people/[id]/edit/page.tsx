import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { saveUserAction } from '@/lib/actions/modules';
import UserForm from '@/components/UserForm';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function EditPersonPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('users.edit');
  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id: parseInt(id, 10) }, include: { groups: true } });
  if (!user) notFound();
  const [departments, locations, companies, managers, groups] = await Promise.all([
    prisma.department.findMany({ orderBy: { name: 'asc' } }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
    prisma.company.findMany({ orderBy: { name: 'asc' } }),
    prisma.user.findMany({ where: { deletedAt: null, id: { not: user.id } }, orderBy: { name: 'asc' } }),
    prisma.group.findMany({ orderBy: { name: 'asc' } }),
  ]);
  const toOpts = (rows: { id: number; name: string }[]) => rows.map((r) => ({ value: String(r.id), label: r.name }));
  return (
    <div>
      <PageHeader title={`Edit User — ${user.name}`} />
      <UserForm
        user={user}
        departments={toOpts(departments)} locations={toOpts(locations)} companies={toOpts(companies)}
        managers={toOpts(managers)} groups={groups}
        action={saveUserAction.bind(null, user.id)} cancelHref={`/people/${user.id}`}
      />
    </div>
  );
}
