import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { purgeDeletedAction } from '@/lib/actions/admin';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function PurgePage({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  const user = await requirePermission('admin');
  const sp = await searchParams;
  const [assets, users, accessories, components, consumables] = await Promise.all([
    prisma.asset.count({ where: { deletedAt: { not: null } } }),
    prisma.user.count({ where: { deletedAt: { not: null } } }),
    prisma.accessory.count({ where: { deletedAt: { not: null } } }),
    prisma.component.count({ where: { deletedAt: { not: null } } }),
    prisma.consumable.count({ where: { deletedAt: { not: null } } }),
  ]);
  const total = assets + users + accessories + components + consumables;
  return (
    <div>
      <PageHeader title="Purge Deleted Records" breadcrumb="Admin / Purge Deleted Records" />
      {sp.done && <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2 mb-3">Purged — {sp.done}.</div>}
      {sp.error && <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2 mb-3">Type PURGE in the box to confirm.</div>}
      <div className="card card-blue max-w-2xl">
        <div className="card-body space-y-3">
          <p className="text-sm text-gray-700">
            Soft-deleted records waiting to be purged: <strong>{total}</strong>
            {' '}(assets {assets}, people {users}, accessories {accessories}, components {components}, consumables {consumables}).
          </p>
          <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2">
            ⚠️ Purging is <strong>permanent</strong> — purged records cannot be restored. Related records
            (checkouts, assignments, files) are removed with them.
          </div>
          {user.role === 'superadmin' ? (
            <form action={purgeDeletedAction} className="space-y-3">
              <div>
                <label className="label" htmlFor="confirm">Type PURGE to confirm</label>
                <input id="confirm" name="confirm" className="input max-w-xs" autoComplete="off" />
              </div>
              <button className="btn btn-danger" type="submit" disabled={total === 0}>Purge {total} Deleted Record(s)</button>
            </form>
          ) : (
            <p className="text-sm text-gray-500">Only a superadmin can purge deleted records.</p>
          )}
        </div>
      </div>
    </div>
  );
}
