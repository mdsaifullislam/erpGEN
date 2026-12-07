import type { EntityDef } from '@/lib/entities';
import { PERMISSIONS } from '@/lib/permissions';
import { fmtDate } from '@/lib/utils';

export default function EntityForm({
  def,
  row,
  options,
  action,
}: {
  def: EntityDef;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  row?: Record<string, any> | null;
  options: Record<string, { value: string; label: string }[]>;
  action: (formData: FormData) => Promise<void>;
}) {
  return (
    <form action={action} className="card card-blue">
      <div className="card-body grid grid-cols-1 md:grid-cols-2 gap-4">
        {def.fields.map((f) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const raw: any = row ? row[f.name] : undefined;
          const value = raw instanceof Date ? fmtDate(raw) : raw ?? '';
          if (f.type === 'checkbox') {
            return (
              <label key={f.name} className="flex items-center gap-2 text-sm font-medium text-gray-700 pt-6">
                <input type="checkbox" name={f.name} defaultChecked={!!raw} className="h-4 w-4" />
                {f.label}
              </label>
            );
          }
          if (f.type === 'permissions') {
            const selected: string[] = Array.isArray(raw) ? raw : [];
            return (
              <div key={f.name} className="md:col-span-2">
                <span className="label">{f.label}</span>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-1 max-h-64 overflow-auto border rounded p-3">
                  {PERMISSIONS.map((p) => (
                    <label key={p.key} className="flex items-center gap-2 text-[13px]">
                      <input type="checkbox" name="permissions" value={p.key} defaultChecked={selected.includes(p.key)} className="h-4 w-4" />
                      {p.label}
                    </label>
                  ))}
                </div>
              </div>
            );
          }
          if (f.type === 'textarea') {
            return (
              <div key={f.name} className="md:col-span-2">
                <label className="label" htmlFor={f.name}>{f.label}{f.required ? ' *' : ''}</label>
                <textarea id={f.name} name={f.name} className="input" rows={3} defaultValue={String(value)} placeholder={f.placeholder} />
              </div>
            );
          }
          if (f.type === 'select') {
            const opts = f.options ?? options[f.name] ?? [];
            return (
              <div key={f.name}>
                <label className="label" htmlFor={f.name}>{f.label}{f.required ? ' *' : ''}</label>
                <select id={f.name} name={f.name} className="input" defaultValue={value === '' || value === null ? '' : String(value)} required={f.required}>
                  <option value="">— Select —</option>
                  {opts.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            );
          }
          return (
            <div key={f.name}>
              <label className="label" htmlFor={f.name}>{f.label}{f.required ? ' *' : ''}</label>
              <input
                id={f.name}
                name={f.name}
                type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'color' ? 'color' : f.type === 'email' ? 'email' : f.type === 'url' ? 'url' : 'text'}
                className={f.type === 'color' ? 'h-10 w-24 border rounded' : 'input'}
                defaultValue={f.type === 'color' ? String(value || '#3c8dbc') : String(value)}
                required={f.required}
                placeholder={f.placeholder}
                step={f.type === 'number' ? 'any' : undefined}
              />
            </div>
          );
        })}
      </div>
      <div className="px-4 py-3 border-t flex gap-2">
        <button type="submit" className="btn btn-primary">Save</button>
        <a href={`/settings/${def.slug}`} className="btn btn-default">Cancel</a>
      </div>
    </form>
  );
}
