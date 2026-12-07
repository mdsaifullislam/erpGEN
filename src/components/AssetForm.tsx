'use client';

import { useRouter } from 'next/navigation';
import { fmtDate } from '@/lib/utils';
import DuplicateHint from './DuplicateHint';

export interface Opt { value: string; label: string }
export interface CField {
  id: number;
  name: string;
  element: string;
  fieldValues: string | null;
  helpText: string | null;
  required: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function AssetForm({ asset, models, statuses, suppliers, companies, locations, customFields, selectedModelId, action, basePath, suggestedTag }: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  asset?: any;
  models: Opt[]; statuses: Opt[]; suppliers: Opt[]; companies: Opt[]; locations: Opt[];
  customFields: CField[];
  selectedModelId: string;
  action: (formData: FormData) => Promise<void>;
  suggestedTag?: string;
  basePath: string;
}) {
  const router = useRouter();
  const cfValues: Record<string, string> = (asset?.customFields as Record<string, string>) ?? {};
  return (
    <form action={action} className="card card-blue">
      <div className="card-body grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="label">Asset Name *</label>
          <input name="name" className="input" required defaultValue={asset?.name ?? ''} />
        </div>
        <div>
          <label className="label">Asset Tag {asset ? '*' : '(blank = auto-generate)'}</label>
          <input name="assetTag" className="input" defaultValue={asset?.assetTag ?? suggestedTag ?? ''} required={!!asset} />
          <DuplicateHint kind="assetTag" fieldName="assetTag" excludeId={asset?.id} label="This asset tag" level="error" />
        </div>
        <div>
          <label className="label">Serial</label>
          <input name="serial" className="input" defaultValue={asset?.serial ?? ''} />
          <DuplicateHint kind="serial" fieldName="serial" excludeId={asset?.id} label="This serial" level="warn" />
        </div>
        <div>
          <label className="label">Model *</label>
          <select
            name="modelId"
            className="input"
            required
            value={selectedModelId}
            onChange={(e) => router.replace(`${basePath}?modelId=${e.target.value}`)}
          >
            <option value="">— Select model —</option>
            {models.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Status *</label>
          <select name="statusId" className="input" required defaultValue={asset?.statusId ? String(asset.statusId) : ''}>
            <option value="">— Select status —</option>
            {statuses.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Supplier</label>
          <select name="supplierId" className="input" defaultValue={asset?.supplierId ? String(asset.supplierId) : ''}>
            <option value="">— None —</option>
            {suppliers.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Company</label>
          <select name="companyId" className="input" defaultValue={asset?.companyId ? String(asset.companyId) : ''}>
            <option value="">— None —</option>
            {companies.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Location</label>
          <select name="locationId" className="input" defaultValue={asset?.locationId ? String(asset.locationId) : ''}>
            <option value="">— None —</option>
            {locations.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Purchase Date</label>
          <input name="purchaseDate" type="date" className="input" defaultValue={fmtDate(asset?.purchaseDate) === '—' ? '' : fmtDate(asset?.purchaseDate)} />
        </div>
        <div>
          <label className="label">Purchase Cost</label>
          <input name="purchaseCost" type="number" step="any" className="input" defaultValue={asset?.purchaseCost ?? ''} />
        </div>
        <div>
          <label className="label">Order Number</label>
          <input name="orderNumber" className="input" defaultValue={asset?.orderNumber ?? ''} />
        </div>
        <div>
          <label className="label">Warranty (months)</label>
          <input name="warrantyMonths" type="number" className="input" defaultValue={asset?.warrantyMonths ?? ''} />
        </div>
        <div>
          <label className="label">Image URL</label>
          <input name="imageUrl" type="url" className="input" defaultValue={asset?.imageUrl ?? ''} />
        </div>
        <div>
          <label className="label">Upload Image (stored in database, overrides URL)</label>
          <input name="imageFile" type="file" accept="image/*" className="input" />
          {asset?.imageUrl && <p className="text-xs text-gray-400 mt-1">Current image: {asset.imageUrl}</p>}
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700 pt-6">
          <input type="checkbox" name="requestable" className="h-4 w-4" defaultChecked={!!asset?.requestable} /> Requestable
        </label>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
          <input type="checkbox" name="byod" className="h-4 w-4" defaultChecked={!!asset?.byod} /> BYOD (employee-owned device)
        </label>
        <div className="md:col-span-2">
          <label className="label">Notes</label>
          <textarea name="notes" className="input" rows={3} defaultValue={asset?.notes ?? ''} />
        </div>
        {customFields.length > 0 && (
          <div className="md:col-span-2 border-t pt-4">
            <h3 className="font-semibold mb-3">Custom Fields</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {customFields.map((f) => {
                const v = cfValues[f.name] ?? '';
                if (f.element === 'textarea') {
                  return (
                    <div key={f.id} className="md:col-span-2">
                      <label className="label">{f.name}{f.required ? ' *' : ''}</label>
                      <textarea name={`cf_${f.name}`} className="input" rows={2} defaultValue={v} required={f.required} />
                      {f.helpText && <p className="text-xs text-gray-400">{f.helpText}</p>}
                    </div>
                  );
                }
                if (f.element === 'select' || f.element === 'radio') {
                  const opts = (f.fieldValues ?? '').split('\n').map((s) => s.trim()).filter(Boolean);
                  return (
                    <div key={f.id}>
                      <label className="label">{f.name}{f.required ? ' *' : ''}</label>
                      <select name={`cf_${f.name}`} className="input" defaultValue={v} required={f.required}>
                        <option value="">— Select —</option>
                        {opts.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </div>
                  );
                }
                if (f.element === 'checkbox') {
                  return (
                    <label key={f.id} className="flex items-center gap-2 text-sm font-medium text-gray-700 pt-6">
                      <input type="checkbox" name={`cf_${f.name}`} className="h-4 w-4" defaultChecked={v === 'Yes' || v === 'on' || v === 'true'} value="Yes" />
                      {f.name}
                    </label>
                  );
                }
                return (
                  <div key={f.id}>
                    <label className="label">{f.name}{f.required ? ' *' : ''}</label>
                    <input name={`cf_${f.name}`} type={f.element === 'date' ? 'date' : 'text'} className="input" defaultValue={v} required={f.required} />
                    {f.helpText && <p className="text-xs text-gray-400">{f.helpText}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <div className="px-4 py-3 border-t flex gap-2">
        <button type="submit" className="btn btn-primary">Save Asset</button>
        <a href="/hardware" className="btn btn-default">Cancel</a>
      </div>
    </form>
  );
}
