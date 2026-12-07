'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Scanner from '@/components/Scanner';
import { scanCheckoutAction, scanCheckinAction, scanAuditAction } from '@/lib/actions/assets';

interface ScanResult {
  found: boolean;
  id?: number;
  assetTag?: string;
  name?: string;
  serial?: string | null;
  model?: string;
  status?: string;
  statusType?: string;
  checkedOut?: boolean;
  assignedToName?: string | null;
  locationName?: string | null;
  expectedCheckin?: string | null;
  lastAuditDate?: string | null;
}

export default function ScanPanel({
  users,
  initialTag,
  message,
}: {
  users: { id: number; name: string }[];
  initialTag?: string;
  message?: string;
}) {
  const [tag, setTag] = useState(initialTag ?? '');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFoundTag, setNotFoundTag] = useState<string | null>(null);

  const lookup = useCallback(async (value: string) => {
    const t = value.trim();
    if (!t) return;
    setLoading(true);
    setNotFoundTag(null);
    try {
      const res = await fetch(`/api/scan?tag=${encodeURIComponent(t)}`);
      const data: ScanResult = await res.json();
      if (data.found) setResult(data);
      else { setResult(null); setNotFoundTag(t); }
    } catch {
      setResult(null);
      setNotFoundTag(t);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialTag) lookup(initialTag);
  }, [initialTag, lookup]);

  const onScan = useCallback((text: string) => {
    setTag(text);
    lookup(text);
  }, [lookup]);

  return (
    <div className="space-y-4">
      {message && (
        <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2">✅ {message}</div>
      )}
      <div className="card card-blue">
        <div className="card-header">Scan or enter an asset tag</div>
        <div className="card-body space-y-3">
          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-56">
              <label className="label">Asset Tag / Serial</label>
              <input
                className="input"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); lookup(tag); } }}
                placeholder="e.g. AST-1001"
                autoFocus
              />
            </div>
            <button type="button" className="btn btn-primary" onClick={() => lookup(tag)} disabled={loading}>
              {loading ? 'Looking up…' : 'Look up'}
            </button>
          </div>
          <Scanner onScan={onScan} />
          {notFoundTag && (
            <p className="text-sm text-red-600">❌ No asset found for “{notFoundTag}”. Check the tag and try again.</p>
          )}
        </div>
      </div>

      {result?.found && (
        <div className="card">
          <div className="card-header">
            <span>{result.assetTag} — {result.name}</span>
            <Link className="link text-sm" href={`/hardware/${result.id}`}>Open asset ➜</Link>
          </div>
          <div className="card-body">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm mb-4">
              <div><span className="text-gray-500 block">Model</span>{result.model}</div>
              <div><span className="text-gray-500 block">Serial</span>{result.serial ?? '—'}</div>
              <div><span className="text-gray-500 block">Status</span>{result.status}</div>
              <div><span className="text-gray-500 block">Location</span>{result.locationName ?? '—'}</div>
              <div><span className="text-gray-500 block">Checked out to</span>{result.checkedOut ? result.assignedToName ?? '—' : '— (available)'}</div>
              <div><span className="text-gray-500 block">Last audit</span>{result.lastAuditDate ? result.lastAuditDate.slice(0, 10) : 'Never'}</div>
            </div>

            <div className="flex flex-wrap gap-3">
              {result.checkedOut ? (
                <form action={scanCheckinAction.bind(null, result.id as number)}>
                  <button className="btn btn-success" type="submit">📥 Check In</button>
                </form>
              ) : result.statusType === 'deployable' ? (
                <form action={scanCheckoutAction.bind(null, result.id as number)} className="flex flex-wrap gap-2 items-end">
                  <div>
                    <label className="label">Check out to user</label>
                    <select name="assignedUserId" className="input w-56" required defaultValue="">
                      <option value="" disabled>— Select user —</option>
                      {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Expected checkin</label>
                    <input type="date" name="expectedCheckin" className="input w-44" />
                  </div>
                  <button className="btn btn-checkout" type="submit">📤 Check Out</button>
                </form>
              ) : (
                <p className="text-sm text-gray-500">This asset is not deployable (status: {result.status}).</p>
              )}
              <form action={scanAuditAction.bind(null, result.id as number)}>
                <button className="btn btn-primary" type="submit">🔍 Audit</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
