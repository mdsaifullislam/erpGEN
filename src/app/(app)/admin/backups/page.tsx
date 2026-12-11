import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { fmtDateTime } from '@/lib/utils';
import { createStoredBackupAction, deleteStoredBackupAction, restoreStoredBackupAction, restoreUploadedBackupAction } from '@/lib/actions/admin';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';

export const dynamic = 'force-dynamic';

function fmtSize(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export default async function BackupsPage({ searchParams }: { searchParams: Promise<{ created?: string; error?: string }> }) {
  const user = await requirePermission('admin');
  const sp = await searchParams;
  const backups = await prisma.backupRecord.findMany({
    include: { createdBy: true },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return (
    <div>
      <PageHeader title="Backups & Restore" breadcrumb="Admin / Backups">
        <a href="/api/admin/backup" className="btn btn-default">⬇ Download Backup (JSON)</a>
        <form action={createStoredBackupAction} className="inline">
          <button className="btn btn-primary" type="submit">Generate Backup</button>
        </form>
      </PageHeader>
      {sp.created && <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2 mb-3">Backup generated and stored.</div>}
      {sp.error && <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2 mb-3">{sp.error === 'missing' ? 'Please choose a backup file to upload.' : sp.error === 'toobig' ? 'That backup file is too large to restore (25 MB limit).' : 'That file is not a valid erpGEN backup.'}</div>}
      <div className="bg-yellow-50 border border-yellow-300 text-yellow-800 text-sm rounded px-3 py-2 mb-3">
        ⚠️ <strong>Restoring a backup replaces the entire database</strong> (all users, assets and settings) with the
        backup&apos;s contents and logs out every user, including you. Uploaded files and API tokens are not part of
        a backup and are cleared on restore. Backups contain password hashes — store them like secrets.
      </div>
      <div className="card mb-4">
        <table className="table">
          <thead><tr><th>File</th><th>Created</th><th>Size</th><th>Created By</th><th className="text-right">Actions</th></tr></thead>
          <tbody>
            {backups.map((b) => (
              <tr key={b.id}>
                <td className="font-mono text-xs">{b.name}</td>
                <td>{fmtDateTime(b.createdAt)}</td>
                <td>{fmtSize(b.size)}</td>
                <td>{b.createdBy?.name ?? '—'}</td>
                <td className="text-right whitespace-nowrap">
                  <a className="btn btn-default btn-sm mr-1" href={`/api/admin/backup/${b.id}`}>Download</a>
                  {user.role === 'superadmin' && (
                    <form action={restoreStoredBackupAction.bind(null, b.id)} className="inline mr-1">
                      <button className="btn btn-warning btn-sm" type="submit" title="Replace the whole database with this backup">Restore</button>
                    </form>
                  )}
                  <form action={deleteStoredBackupAction.bind(null, b.id)} className="inline">
                    <DeleteButton label="Delete" confirmText="Delete this stored backup?" />
                  </form>
                </td>
              </tr>
            ))}
            {backups.length === 0 && <tr><td colSpan={5} className="text-center text-gray-500 py-6">No stored backups yet. Use “Generate Backup”.</td></tr>}
          </tbody>
        </table>
      </div>
      {user.role === 'superadmin' && (
        <form action={restoreUploadedBackupAction} className="card card-blue max-w-xl">
          <div className="card-header">Upload & Restore a Backup</div>
          <div className="card-body space-y-3">
            <input type="file" name="backupFile" accept="application/json,.json" className="input" required />
            <button className="btn btn-warning" type="submit">Upload & Restore (replaces all data)</button>
          </div>
        </form>
      )}
    </div>
  );
}
