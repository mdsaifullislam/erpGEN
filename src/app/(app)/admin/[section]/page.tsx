import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { getAdminSection } from '@/lib/admin-sections';
import { saveSettingsAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function AdminSectionPage({ params }: { params: Promise<{ section: string }> }) {
  await requirePermission('settings.manage');
  const { section } = await params;
  const def = getAdminSection(section);
  if (!def) notFound();
  const settings = await getSettings();
  const keys = def.fields.map((f) => f.key);
  return (
    <div>
      <PageHeader title={def.title} />
      <form action={saveSettingsAction.bind(null, keys)} className="card card-blue max-w-2xl">
        <div className="card-body space-y-4">
          {def.fields.map((f) => {
            const value = settings[f.key] ?? '';
            if (f.type === 'checkbox') {
              return (
                <label key={f.key} className="flex items-center gap-2 text-sm font-medium text-gray-700">
                  <input type="hidden" name={`__present_${f.key}`} value="1" />
                  <input type="checkbox" name={f.key} value="1" defaultChecked={value === '1'} className="h-4 w-4" />
                  {f.label}
                </label>
              );
            }
            if (f.type === 'textarea') {
              return (
                <div key={f.key}>
                  <label className="label">{f.label}</label>
                  <textarea name={f.key} className="input" rows={3} defaultValue={value} />
                </div>
              );
            }
            if (f.type === 'select') {
              return (
                <div key={f.key}>
                  <label className="label">{f.label}</label>
                  <select name={f.key} className="input" defaultValue={value}>
                    {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              );
            }
            return (
              <div key={f.key}>
                <label className="label">{f.label}</label>
                <input name={f.key} type={f.type === 'number' ? 'number' : f.type === 'password' ? 'password' : 'text'} className="input" defaultValue={value} autoComplete="off" />
              </div>
            );
          })}
        </div>
        <div className="px-4 py-3 border-t flex gap-2">
          <button type="submit" className="btn btn-primary">Save Settings</button>
          <a href="/admin" className="btn btn-default">Back to Admin</a>
        </div>
      </form>
    </div>
  );
}
