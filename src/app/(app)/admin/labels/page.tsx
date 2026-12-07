import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import { getActiveLabelTemplate, LABEL_FIELD_KEYS } from '@/lib/labels';
import { saveLabelTemplateAction, activateLabelTemplateAction, cloneLabelTemplateAction, deleteLabelTemplateAction } from '@/lib/actions/labels';
import LabelSheet from '@/components/LabelSheet';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';

export const dynamic = 'force-dynamic';

const FIELD_LABELS: Record<string, string> = {
  name: 'Asset Name', model: 'Model', serial: 'Serial', tag: 'Asset Tag', company: 'Company', location: 'Location',
};

// Common physical label stocks (name only — dimensions are what matter).
const PRESETS = [
  { name: 'Brother DK-11201 (29×90mm)', w: 90, h: 29 },
  { name: 'Brother DK-1201 (29×90mm)', w: 90, h: 29 },
  { name: 'Avery 5160 (66×25mm)', w: 66, h: 25 },
  { name: 'Avery 5163 (102×51mm)', w: 102, h: 51 },
  { name: 'Asset tag standard (89×57mm)', w: 89, h: 57 },
  { name: 'Small asset tag (57×32mm)', w: 57, h: 32 },
];

export default async function LabelsAdminPage({ searchParams }: { searchParams: Promise<{ edit?: string; saved?: string; new?: string }> }) {
  await requirePermission('settings.manage');
  const sp = await searchParams;
  const settings = await getSettings();
  const templates = await prisma.labelTemplate.findMany({ orderBy: { id: 'asc' } });
  const active = await getActiveLabelTemplate(settings);
  const editing = sp.new ? null : templates.find((t) => t.id === parseInt(sp.edit ?? '', 10)) ?? null;
  const showForm = !!sp.new || !!editing;
  const editFields: string[] = editing && Array.isArray(editing.fields) ? (editing.fields as string[]) : ['name', 'model', 'serial', 'tag'];

  const sampleAsset = await prisma.asset.findFirst({ include: { model: true, company: true, location: true }, orderBy: { id: 'asc' } });

  return (
    <div>
      <PageHeader title="Labels" breadcrumb="Admin / Labels">
        <Link href="/admin/labels?new=1" className="btn btn-primary">New Template</Link>
      </PageHeader>
      {sp.saved && <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2 mb-3">Label template saved.</div>}
      <p className="text-sm text-gray-600 mb-3">
        Currently printing with: <strong>{active.name}</strong> ({active.w}x{active.h}mm, from {active.source === 'template' ? 'active template' : 'legacy label settings'}).
        The 1D barcode is Code128; the 2D code is a QR of the asset tag.
      </p>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <div className="card">
          <table className="table">
            <thead><tr><th>Name</th><th>Size (mm)</th><th>Active</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {templates.map((t) => (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  <td>{t.widthMm}×{t.heightMm}</td>
                  <td>{t.isActive ? <span className="badge bg-green-600 text-white">Active</span> : ''}</td>
                  <td className="text-right whitespace-nowrap">
                    <Link className="btn btn-default btn-sm mr-1" href={`/admin/labels?edit=${t.id}`}>Edit</Link>
                    {!t.isActive && (
                      <form action={activateLabelTemplateAction.bind(null, t.id)} className="inline mr-1">
                        <button className="btn btn-default btn-sm" type="submit">Make Active</button>
                      </form>
                    )}
                    <form action={cloneLabelTemplateAction.bind(null, t.id)} className="inline mr-1">
                      <button className="btn btn-default btn-sm" type="submit">Clone</button>
                    </form>
                    <form action={deleteLabelTemplateAction.bind(null, t.id)} className="inline">
                      <DeleteButton />
                    </form>
                  </td>
                </tr>
              ))}
              {templates.length === 0 && <tr><td colSpan={4} className="text-center text-gray-500 py-6">No templates yet — labels use the legacy size settings. Create one to take control.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="card-header">Preview (active layout{sampleAsset ? `, asset ${sampleAsset.assetTag}` : ''})</div>
          <div className="card-body flex justify-center bg-[#ecf0f5]">
            {sampleAsset
              ? <LabelSheet asset={sampleAsset} template={active} settings={settings} />
              : <p className="text-sm text-gray-500">No assets to preview with yet.</p>}
          </div>
        </div>
      </div>

      {showForm && (
        <form action={saveLabelTemplateAction.bind(null, editing?.id ?? null)} className="card card-blue mt-4 max-w-3xl">
          <div className="card-header">{editing ? `Edit Template — ${editing.name}` : 'New Label Template'}</div>
          <div className="card-body grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="label">Template Name *</label><input name="name" className="input" required defaultValue={editing?.name ?? ''} /></div>
            <div><label className="label">Start from a stock preset</label>
              <select className="input" defaultValue="" onChange={undefined} disabled>
                <option value="">Custom size below</option>
                {PRESETS.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
              </select>
              <p className="text-xs text-gray-400 mt-1">Presets are a sizing guide — enter the dimensions below.</p>
            </div>
            <div><label className="label">Width (mm)</label><input name="widthMm" type="number" step="0.1" className="input" defaultValue={editing?.widthMm ?? 89} /></div>
            <div><label className="label">Height (mm)</label><input name="heightMm" type="number" step="0.1" className="input" defaultValue={editing?.heightMm ?? 57} /></div>
            <div className="md:col-span-2">
              <label className="label">Title Template</label>
              <input name="titleTemplate" className="input" defaultValue={editing?.titleTemplate ?? '{COMPANY}'} />
              <p className="text-xs text-gray-400 mt-1">Placeholders: {'{COMPANY}'} {'{NAME}'} {'{SERIAL}'} {'{MODEL}'} {'{TAG}'} — wrap text in **double asterisks** for bold.</p>
            </div>
            <div>
              <span className="label">Visible Fields (printed in this order)</span>
              <div className="space-y-1 border rounded p-3">
                {LABEL_FIELD_KEYS.map((k) => (
                  <label key={k} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name={`field_${k}`} className="h-4 w-4" defaultChecked={editFields.includes(k)} /> {FIELD_LABELS[k]}
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-2 pt-6">
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700"><input type="checkbox" name="showQr" className="h-4 w-4" defaultChecked={editing ? editing.showQr : true} /> Show QR code (2D)</label>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700"><input type="checkbox" name="showBarcode" className="h-4 w-4" defaultChecked={editing ? editing.showBarcode : true} /> Show Code128 barcode (1D)</label>
              <div>
                <label className="label">Logo</label>
                <select name="logoChoice" className="input" defaultValue={editing?.logoChoice ?? 'none'}>
                  <option value="none">No logo text</option>
                  <option value="company">Company name as logo text</option>
                  <option value="site">Site logo text</option>
                </select>
              </div>
            </div>
          </div>
          <div className="px-4 py-3 border-t flex gap-2">
            <button className="btn btn-primary" type="submit">Save Template</button>
            <Link href="/admin/labels" className="btn btn-default">Cancel</Link>
          </div>
        </form>
      )}
    </div>
  );
}
