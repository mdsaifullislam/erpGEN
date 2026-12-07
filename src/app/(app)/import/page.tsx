import { requirePermission } from '@/lib/auth';
import { importAssetsAction, importUsersAction } from '@/lib/actions/import';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function ImportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePermission('import.run');
  const sp = await searchParams;
  const results = Object.entries(sp).filter(([k]) => k.includes('_created') || k.includes('_skipped'));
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
      </div>
    </div>
  );
}
