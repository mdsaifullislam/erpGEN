'use client';

import { useEffect, useState } from 'react';

export interface ChooserColumn { key: string; label: string }

/**
 * Table columns chooser (Snipe-IT "Columns" dropdown): hides/shows columns
 * marked with data-col="<key>" on the page; preference persists in localStorage.
 */
export default function ColumnChooser({ storageKey, columns }: { storageKey: string; columns: ChooserColumn[] }) {
  const [hidden, setHidden] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as string[];
      setHidden(saved);
    } catch { /* ignore */ }
  }, [storageKey]);

  useEffect(() => {
    const id = `colhide-${storageKey}`;
    let style = document.getElementById(id) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement('style');
      style.id = id;
      document.head.appendChild(style);
    }
    style.textContent = hidden.map((k) => `[data-col="${k}"]{display:none !important}`).join('\n');
    try { localStorage.setItem(storageKey, JSON.stringify(hidden)); } catch { /* ignore */ }
  }, [hidden, storageKey]);

  function toggle(key: string) {
    setHidden((h) => (h.includes(key) ? h.filter((k) => k !== key) : [...h, key]));
  }

  return (
    <div className="relative inline-block">
      <button type="button" className="btn btn-default btn-sm" onClick={() => setOpen((o) => !o)}>Columns ▾</button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-56 bg-white border rounded shadow-lg p-2 text-sm max-h-72 overflow-y-auto" onMouseLeave={() => setOpen(false)}>
          {columns.map((c) => (
            <label key={c.key} className="flex items-center gap-2 py-1 cursor-pointer">
              <input type="checkbox" checked={!hidden.includes(c.key)} onChange={() => toggle(c.key)} className="h-4 w-4" />
              {c.label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
