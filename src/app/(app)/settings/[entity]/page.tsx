import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getEntity } from '@/lib/entities';
import { requirePermission } from '@/lib/auth';
import { deleteEntityAction } from '@/lib/actions/entity';
import PageHeader, { CreateButton } from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';

export const dynamic = 'force-dynamic';

export default async function EntityListPage({
  params,
  searchParams,
}: {
  params: Promise<{ entity: string }>;
  searchParams: Promise<{ q?: string; error?: string }>;
}) {
  const { entity } = await params;
  const { q, error } = await searchParams;
  const def = getEntity(entity);
  if (!def) notFound();
  await requirePermission(def.permission);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const delegate = (prisma as any)[def.model];
  const where = q ? { name: { contains: q, mode: 'insensitive' } } : {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows: any[] = await delegate.findMany({ where, orderBy: { id: 'asc' }, take: 500 }).catch(() => delegate.findMany({ orderBy: { id: 'asc' }, take: 500 }));

  return (
    <div>
      <PageHeader title={def.plural}>
        <a href={`/api/export?module=settings-${entity}`} className="btn btn-default">Export</a>
        <CreateButton href={`/settings/${entity}/new`} label={`Create ${def.singular}`} />
      </PageHeader>
      {error && <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2 mb-3">{error}</div>}
      <form method="get" className="mb-3 flex gap-2">
        <input name="q" defaultValue={q ?? ''} placeholder="Search…" className="input max-w-xs" />
        <button className="btn btn-default" type="submit">Search</button>
      </form>
      <div className="card">
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                {def.columns.map((c) => <th key={c.key}>{c.label}</th>)}
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  {def.columns.map((c) => {
                    const v = r[c.key];
                    return (
                      <td key={c.key}>
                        {typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v instanceof Date ? v.toISOString().slice(0, 10) : v == null ? '—' : String(v)}
                      </td>
                    );
                  })}
                  <td className="text-right whitespace-nowrap">
                    <Link href={`/settings/${entity}/${r.id}/edit`} className="btn btn-default btn-sm mr-1">Edit</Link>
                    <form action={deleteEntityAction.bind(null, entity, r.id)} className="inline">
                      <DeleteButton />
                    </form>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={def.columns.length + 2} className="text-center text-gray-500 py-6">No {def.plural.toLowerCase()} found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
