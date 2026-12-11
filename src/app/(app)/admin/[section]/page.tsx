import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { getSettings, isSecretSettingKey } from '@/lib/settings';
import { getAdminSection } from '@/lib/admin-sections';
import { saveSettingsAction } from '@/lib/actions/modules';
import { testLdapAction } from '@/lib/actions/twofactor';
import { uploadBrandingFileAction } from '@/lib/actions/admin';
import { updateExistingAuditDatesAction } from '@/lib/actions/admin';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function AdminSectionPage({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<{ test?: string; auditUpdated?: string }> }) {
  const me = await requirePermission('settings.manage');
  const isSuperadmin = me.role === 'superadmin';
  const { section } = await params;
  const sp = await searchParams;
  const def = getAdminSection(section);
  if (!def) notFound();
  const settings = await getSettings();
  const keys = def.fields.map((f) => f.key);
  return (
    <div>
      <PageHeader title={def.title} />
      {(section === 'saml' || section === 'google') && (
        <div className="bg-yellow-50 border border-yellow-300 text-yellow-800 text-sm rounded px-3 py-2 mb-3 max-w-2xl">
          Settings are stored here, but this sign-in method stays <strong>disabled until an IdP/OAuth integration is
          configured</strong> for your deployment — enabling the checkbox alone does not activate it.
        </div>
      )}
      {section === 'adapters' && (
        <div className="bg-blue-50 border border-blue-300 text-blue-800 text-sm rounded px-3 py-2 mb-3 max-w-2xl">
          Sync adapter configuration is stored for the providers listed on the Sync Adapters page — no sync runs from
          these settings yet.
        </div>
      )}
      {section === 'ldap' && sp.test && (
        <div className="bg-blue-50 border border-blue-300 text-blue-800 text-sm rounded px-3 py-2 mb-3 max-w-2xl">LDAP test — {sp.test}</div>
      )}
      {section === 'notifications' && sp.auditUpdated && (
        <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2 mb-3 max-w-2xl">Existing assets&apos; next audit dates were recalculated from the audit interval.</div>
      )}
      {section === 'branding' && (
        <div className="card max-w-2xl mb-4">
          <div className="card-header">Logo & Favicon Uploads</div>
          <div className="card-body space-y-4 text-sm">
            <div className="flex items-center gap-3 flex-wrap">
              {settings.site_logo_file_id
                ? <img src="/site-logo" alt="Site logo" className="h-10 object-contain border rounded px-2 py-1 bg-white" />
                : <span className="text-gray-500">No logo uploaded — the site name text is shown.</span>}
              <form action={uploadBrandingFileAction.bind(null, 'logo')} className="flex gap-2 items-center">
                <input type="file" name="file" accept="image/*" required className="input !w-56" />
                <button className="btn btn-default btn-sm" type="submit">Upload Logo</button>
              </form>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              {settings.favicon_file_id
                ? <img src="/favicon-file" alt="Favicon" className="h-8 w-8 object-contain border rounded" />
                : <span className="text-gray-500">No favicon uploaded.</span>}
              <form action={uploadBrandingFileAction.bind(null, 'favicon')} className="flex gap-2 items-center">
                <input type="file" name="file" accept="image/*,.ico" required className="input !w-56" />
                <button className="btn btn-default btn-sm" type="submit">Upload Favicon</button>
              </form>
            </div>
          </div>
        </div>
      )}
      <form action={saveSettingsAction.bind(null, keys)} className="card card-blue max-w-2xl">
        <div className="card-body space-y-4">
          {def.fields.map((f) => {
            // Secret values are never sent to non-superadmins: render blank,
            // blank submission = unchanged (enforced in saveSettingsAction).
            const masked = !isSuperadmin && isSecretSettingKey(f.key);
            const value = masked ? '' : (settings[f.key] ?? '');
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
                  <textarea name={f.key} className="input" rows={3} defaultValue={value} placeholder={masked ? '•••••• (unchanged if left blank)' : undefined} />
                  {masked && <p className="text-xs text-gray-400 mt-1">Hidden — only a superadmin can view or change this.</p>}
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
                <input name={f.key} type={f.type === 'number' ? 'number' : f.type === 'password' ? 'password' : 'text'} className="input" defaultValue={value} autoComplete="off" placeholder={masked ? '•••••• (unchanged if left blank)' : undefined} />
                {masked && <p className="text-xs text-gray-400 mt-1">Hidden — only a superadmin can view or change this.</p>}
              </div>
            );
          })}
        </div>
        <div className="px-4 py-3 border-t flex gap-2">
          <button type="submit" className="btn btn-primary">Save Settings</button>
          <a href="/admin" className="btn btn-default">Back to Admin</a>
        </div>
      </form>
      {section === 'ldap' && (
        <form action={testLdapAction} className="card max-w-2xl mt-4">
          <div className="card-header">Test LDAP Connection</div>
          <div className="card-body flex gap-2 items-end">
            <div className="flex-1">
              <label className="label">Username to search for</label>
              <input name="username" className="input" defaultValue="admin" />
            </div>
            <button className="btn btn-default" type="submit">Test LDAP Search</button>
          </div>
          <p className="px-4 pb-3 text-xs text-gray-400">Save the LDAP settings above first — the test uses the saved values. A full user sync is not performed; LDAP users are created on first successful LDAP login.</p>
        </form>
      )}
      {section === 'notifications' && (
        <form action={updateExistingAuditDatesAction} className="card max-w-2xl mt-4">
          <div className="card-header">Audit Interval</div>
          <div className="card-body flex gap-2 items-center">
            <p className="text-sm text-gray-600 flex-1">Recalculate every asset&apos;s Next Audit Date as Last Audit + the audit interval from General Settings.</p>
            <button className="btn btn-default" type="submit">Update Existing Asset Next Audit Dates</button>
          </div>
        </form>
      )}
    </div>
  );
}
