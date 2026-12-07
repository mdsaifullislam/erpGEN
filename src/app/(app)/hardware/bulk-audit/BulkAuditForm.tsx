'use client';

import { useState } from 'react';
import Scanner from '@/components/Scanner';
import { bulkAuditAction } from '@/lib/actions/assets';

export default function BulkAuditForm() {
  const [tags, setTags] = useState('');

  const addTag = (text: string) => {
    const t = text.trim();
    if (!t) return;
    setTags((prev) => {
      const lines = prev.split('\n').map((x) => x.trim()).filter(Boolean);
      if (!lines.includes(t)) lines.push(t);
      return lines.join('\n');
    });
  };

  const count = tags.split(/[\s,;]+/).filter(Boolean).length;

  return (
    <form action={bulkAuditAction} className="card card-blue">
      <div className="card-body space-y-4">
        <div>
          <label className="label">Asset tags — one per line (commas also work)</label>
          <textarea
            name="tags"
            className="input font-mono"
            rows={10}
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder={'AST-1001\nAST-1002\nAST-1003'}
          />
          <p className="text-xs text-gray-500 mt-1">{count} tag(s) entered. Duplicates are ignored.</p>
        </div>
        <div className="flex flex-wrap gap-4 items-start">
          <Scanner onScan={addTag} buttonLabel="📷 Scan tag to add" />
          <div>
            <label className="label">Next audit date (optional)</label>
            <input type="date" name="nextAuditDate" className="input w-48" />
            <p className="text-xs text-gray-500 mt-1">Blank = use the audit interval from settings.</p>
          </div>
          <div className="flex-1 min-w-56">
            <label className="label">Note (optional)</label>
            <input name="note" className="input" placeholder="e.g. Annual stocktake — Dhaka HQ" />
          </div>
        </div>
        <div>
          <button className="btn btn-primary" type="submit" disabled={count === 0}>
            🔍 Mark {count || ''} asset(s) as audited
          </button>
        </div>
      </div>
    </form>
  );
}
