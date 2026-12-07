import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getEntity } from '@/lib/entities';
import { requirePermission } from '@/lib/auth';
import { updateEntityAction, loadSelectOptions } from '@/lib/actions/entity';
import Link from 'next/link';
import EntityForm from '@/components/EntityForm';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function EntityEditPage({ params }: { params: Promise<{ entity: string; id: string }> }) {
  const { entity, id } = await params;
  const def = getEntity(entity);
  if (!def) notFound();
  await requirePermission(def.permission);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const row = await (prisma as any)[def.model].findUnique({ where: { id: parseInt(id, 10) } });
  if (!row) notFound();
  if (entity === 'groups') {
    const members = await prisma.groupUser.findMany({ where: { groupId: row.id }, select: { userId: true } });
    row.memberIds = members.map((m) => m.userId);
  }
  const childLocations = entity === 'locations'
    ? await prisma.location.findMany({ where: { parentId: row.id }, orderBy: { name: 'asc' } })
    : [];
  const options: Record<string, { value: string; label: string }[]> = {};
  for (const f of def.fields) if (f.optionsFrom) options[f.name] = await loadSelectOptions(f.optionsFrom);
  return (
    <div>
      <PageHeader title={`Edit ${def.singular}`} />
      <EntityForm def={def} row={row} options={options} action={updateEntityAction.bind(null, entity, row.id)} />
      {entity === 'locations' && (
        <div className="card mt-4 max-w-3xl">
          <div className="card-header">Child Locations</div>
          <div className="card-body text-sm space-y-1">
            {childLocations.map((c) => (
              <div key={c.id} className="flex justify-between border-b last:border-0 py-1">
                <span>{c.name}</span>
                <Link className="link" href={`/settings/locations/${c.id}/edit`}>Edit</Link>
              </div>
            ))}
            {childLocations.length === 0 && <p className="text-gray-500">No child locations.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
