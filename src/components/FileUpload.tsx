'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

export interface FileRow { id: number; filename: string; sizeLabel: string; uploadedByName: string | null; createdAtLabel: string }

export default function FileUpload({ assetId, maintenanceId, files }: { assetId?: number; maintenanceId?: number; files: FileRow[] }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload() {
    const file = inputRef.current?.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      if (assetId) form.append('assetId', String(assetId));
      if (maintenanceId) form.append('maintenanceId', String(maintenanceId));
      const res = await fetch('/api/files', { method: 'POST', body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.messages ?? `Upload failed (${res.status})`);
      if (inputRef.current) inputRef.current.value = '';
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!confirm('Delete this file?')) return;
    setBusy(true);
    try {
      await fetch(`/api/files/${id}`, { method: 'DELETE' });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="space-y-1 text-sm mb-3">
        {files.map((f) => (
          <div key={f.id} className="flex items-center justify-between gap-2 border-b last:border-0 py-1">
            <span className="truncate">
              <a className="link" href={`/api/files/${f.id}`} target="_blank" rel="noreferrer">{f.filename}</a>
              <span className="text-gray-400"> · {f.sizeLabel}{f.uploadedByName ? ` · ${f.uploadedByName}` : ''} · {f.createdAtLabel}</span>
            </span>
            <button type="button" className="btn btn-danger btn-sm shrink-0" disabled={busy} onClick={() => remove(f.id)}>Delete</button>
          </div>
        ))}
        {files.length === 0 && <p className="text-gray-500">No files uploaded yet.</p>}
      </div>
      <div className="flex gap-2 items-center flex-wrap">
        <input ref={inputRef} type="file" className="input !w-auto" />
        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={upload}>{busy ? 'Uploading…' : 'Upload File'}</button>
      </div>
      {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
      <p className="text-xs text-gray-400 mt-1">Max 10 MB. Files are stored in the database, so they survive redeploys.</p>
    </div>
  );
}
