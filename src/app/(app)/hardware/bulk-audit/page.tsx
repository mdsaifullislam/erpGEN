import { requirePermission } from '@/lib/auth';
import PageHeader from '@/components/PageHeader';
import BulkAuditForm from './BulkAuditForm';

export const dynamic = 'force-dynamic';

export default async function BulkAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ audited?: string; missing?: string }>;
}) {
  await requirePermission('assets.edit');
  const sp = await searchParams;
  const audited = sp.audited ? sp.audited.split(',').filter(Boolean) : [];
  const missing = sp.missing ? sp.missing.split(',').filter(Boolean) : [];
  const showResult = sp.audited !== undefined || sp.missing !== undefined;

  return (
    <div>
      <PageHeader title="Bulk Audit" breadcrumb="Assets / Bulk Audit" />
      <p className="text-sm text-gray-500 mb-3">
        Paste or scan a list of asset tags and mark them all audited in one action. Each audit is written to the activity log.
      </p>

      {showResult && (
        <div className="space-y-2 mb-4">
          {audited.length > 0 && (
            <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2">
              ✅ {audited.length} asset(s) marked as audited: {audited.join(', ')}
            </div>
          )}
          {missing.length > 0 && (
            <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2">
              ❌ {missing.length} tag(s) not found: {missing.join(', ')}
            </div>
          )}
          {audited.length === 0 && missing.length === 0 && (
            <div className="bg-yellow-50 border border-yellow-300 text-yellow-800 text-sm rounded px-3 py-2">No tags were processed.</div>
          )}
        </div>
      )}

      <BulkAuditForm />
    </div>
  );
}
