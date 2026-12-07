import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { importAssetsAction, importUsersAction, importItemsAction, importStoredFileAction, deleteImportFileAction } from '@/lib/actions/import';
import { fmtDateTime } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';

const ITEM_TYPES = [
  { key: 'accessories', label: 'Accessories', columns: 'name, category, manufacturer, supplier, location, company, qty, min_qty, model_number, purchase_date, purchase_cost, order_number, notes' },
  { key: 'components', label: 'Components', columns: 'name, serial, category, manufacturer, supplier, location, company, qty, min_qty, purchase_date, purchase_cost, order_number, notes' },
  { key: 'consumables', label: 'Consumables', columns: 'name, category, manufacturer, supplier, location, company, qty, min_qty, item_no, model_number, purchase_date, purchase_cost, order_number, notes' },
  { key: 'licenses', label: 'Licenses', columns: 'name, product_key, category, manufacturer, supplier, company, seats, purchase_date, purchase_cost, expiration_date, termination_date, notes' },
];

export const dynamic = 'force-dynamic';

export default async function ImportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePermission('import.run');
  const sp = await searchParams;
  const results = Object.entries(sp).filter(([k]) => k.includes('_created') || k.includes('_skipped'));
  const library = await prisma.importFile.findMany({ include: { uploadedBy: true }, orderBy: { createdAt: 'desc' }, take: 100 });
  return (
    <div>
      <PageHeader title="Import" />
      {results.length > 0 && (
        <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2 mb-3">
          Import finished: {results.map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`).join(' · ')}
        </div>
      )}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="card card-blue">
          <div className="card-header">Import Assets (CSV)</div>
          <div className="card-body space-y-3">
            <p className="text-sm text-gray-600">
              Columns: asset_tag, name, serial, model, model_number, category, manufacturer, status, supplier, location, company,
              purchase_date, purchase_cost, order_number, warranty_months, notes. Missing models/categories/statuses are created automatically.
            </p>
            <a className="link text-sm" href="/api/import/sample?type=assets">Download sample CSV</a>
            <form action={importAssetsAction} className="flex gap-2 items-center">
              <input type="file" name="file" accept=".csv" required className="input" />
              <button className="btn btn-primary" type="submit">Import Assets</button>
            </form>
          </div>
        </div>
        <div className="card card-blue">
          <div className="card-header">Import Users (CSV)</div>
          <div className="card-body space-y-3">
            <p className="text-sm text-gray-600">
              Columns: name, username, email, password (default &quot;password&quot;), role, job_title, phone, employee_num, department, location.
            </p>
            <a className="link text-sm" href="/api/import/sample?type=users">Download sample CSV</a>
            <form action={importUsersAction} className="flex gap-2 items-center">
              <input type="file" name="file" accept=".csv" required className="input" />
              <button className="btn btn-primary" type="submit">Import Users</button>
            </form>
          </div>
        </div>
        {ITEM_TYPES.map((t) => (
          <div key={t.key} className="card card-blue">
            <div className="card-header">Import {t.label} (CSV)</div>
            <div className="card-body space-y-3">
              <p className="text-sm text-gray-600">Columns: {t.columns}. Missing categories/manufacturers/suppliers/locations/companies are created automatically.</p>
              <a className="link text-sm" href={`/api/import/sample?type=${t.key}`}>Download sample CSV</a>
              <form action={importItemsAction.bind(null, t.key)} className="flex gap-2 items-center">
                <input type="file" name="file" accept=".csv" required className="input" />
                <button className="btn btn-primary" type="submit">Import {t.label}</button>
              </form>
            </div>
          </div>
        ))}
      </div>

      <div className="card mt-4">
        <div className="card-header">Import Library — previously uploaded files</div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Filename</th><th>Type</th><th>Uploaded By</th><th>Date</th><th>Size</th><th>Actions</th></tr></thead>
            <tbody>
              {library.map((f) => (
                <tr key={f.id}>
                  <td>{f.name}</td>
                  <td className="capitalize">{f.kind}</td>
                  <td>{f.uploadedBy?.name ?? '—'}</td>
                  <td>{fmtDateTime(f.createdAt)}</td>
                  <td>{f.size} bytes</td>
                  <td className="whitespace-nowrap">
                    {f.kind !== 'assets' && f.kind !== 'users' && (
                      <form action={importStoredFileAction.bind(null, f.id)} className="inline mr-1">
                        <button className="btn btn-default btn-sm" type="submit">Re-run Import</button>
                      </form>
                    )}
                    <form action={deleteImportFileAction.bind(null, f.id)} className="inline">
                      <DeleteButton label="Delete" confirmText="Delete this stored import file?" />
                    </form>
                  </td>
                </tr>
              ))}
              {library.length === 0 && <tr><td colSpan={6} className="text-center text-gray-500 py-6">No imports yet — uploaded CSVs are stored here.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
