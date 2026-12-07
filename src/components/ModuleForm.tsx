import type { FieldDef } from '@/lib/entities';
import { fmtDate } from '@/lib/utils';
import DuplicateHint from './DuplicateHint';

export default function ModuleForm({
  fields,
  row,
  options,
  action,
  cancelHref,
  submitLabel = 'Save',
}: {
  fields: FieldDef[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  row?: Record<string, any> | null;
  options: Record<string, { value: string; label: string }[]>;
  action: (formData: FormData) => Promise<void>;
  cancelHref: string;
  submitLabel?: string;
}) {
  return (
    <form action={action} className="card card-blue">
      <div className="card-body grid grid-cols-1 md:grid-cols-2 gap-4">
        {fields.map((f) => {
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
          if (f.type === 'textarea') {
            return (
              <div key={f.name} className="md:col-span-2">
                <label className="label">{f.label}{f.required ? ' *' : ''}</label>
                <textarea name={f.name} className="input" rows={3} defaultValue={String(value)} />
              </div>
            );
          }
          if (f.type === 'select') {
            const opts = f.options ?? options[f.name] ?? [];
            return (
              <div key={f.name}>
                <label className="label">{f.label}{f.required ? ' *' : ''}</label>
                <select name={f.name} className="input" defaultValue={value === '' || value === null ? '' : String(value)} required={f.required}>
                  <option value="">— Select —</option>
                  {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            );
          }
          return (
            <div key={f.name}>
              <label className="label">{f.label}{f.required ? ' *' : ''}</label>
              <input
                name={f.name}
                type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : f.type === 'url' ? 'url' : 'text'}
                className="input"
                defaultValue={String(value)}
                required={f.required}
                step={f.type === 'number' ? 'any' : undefined}
              />
              {f.duplicate && (
                <DuplicateHint
                  kind={f.duplicate.kind}
                  fieldName={f.name}
                  excludeId={typeof row?.id === 'number' ? row.id : undefined}
                  level={f.duplicate.level ?? 'error'}
                  label={f.duplicate.label}
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="px-4 py-3 border-t flex gap-2">
        <button type="submit" className="btn btn-primary">{submitLabel}</button>
        <a href={cancelHref} className="btn btn-default">Cancel</a>
      </div>
    </form>
  );
}

export const toOpts = (rows: { id: number; name: string }[]) => rows.map((r) => ({ value: String(r.id), label: r.name }));
