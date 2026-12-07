import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { saveUserAction } from '@/lib/actions/modules';
import UserForm from '@/components/UserForm';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function NewPersonPage() {
  await requirePermission('users.create');
  const [departments, locations, companies, managers, groups] = await Promise.all([
    prisma.department.findMany({ orderBy: { name: 'asc' } }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
    prisma.company.findMany({ orderBy: { name: 'asc' } }),
    prisma.user.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' } }),
    prisma.group.findMany({ orderBy: { name: 'asc' } }),
  ]);
  const toOpts = (rows: { id: number; name: string }[]) => rows.map((r) => ({ value: String(r.id), label: r.name }));
  return (
    <div>
      <PageHeader title="Create User" />
      <UserForm
        departments={toOpts(departments)} locations={toOpts(locations)} companies={toOpts(companies)}
        managers={toOpts(managers)} groups={groups}
        action={saveUserAction.bind(null, null)} cancelHref="/people"
      />
    </div>
  );
}
