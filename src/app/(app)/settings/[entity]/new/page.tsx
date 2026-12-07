import { notFound } from 'next/navigation';
import { getEntity } from '@/lib/entities';
import { requirePermission } from '@/lib/auth';
import { createEntityAction, loadSelectOptions } from '@/lib/actions/entity';
import EntityForm from '@/components/EntityForm';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function EntityNewPage({ params }: { params: Promise<{ entity: string }> }) {
  const { entity } = await params;
  const def = getEntity(entity);
  if (!def) notFound();
  await requirePermission(def.permission);
  const options: Record<string, { value: string; label: string }[]> = {};
  for (const f of def.fields) if (f.optionsFrom) options[f.name] = await loadSelectOptions(f.optionsFrom);
  return (
    <div>
      <PageHeader title={`Create ${def.singular}`} />
      <EntityForm def={def} options={options} action={createEntityAction.bind(null, entity)} />
    </div>
  );
}
