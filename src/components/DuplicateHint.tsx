'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Live duplicate warning for a form field: on blur, asks /api/duplicates
 * whether the value is already taken and shows an inline message.
 * Attaches to the named input inside the enclosing form, so it works in
 * both client and server-rendered forms. Server actions still enforce
 * the guard on submit — this is the friendly early warning.
 */
export default function DuplicateHint({
  kind,
  fieldName,
  excludeId,
  level = 'error',
  label,
}: {
  kind: 'assetTag' | 'serial' | 'licenseKey' | 'username' | 'email';
  fieldName: string;
  excludeId?: number;
  level?: 'error' | 'warn';
  label: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const form = ref.current?.closest('form');
    const input = form?.querySelector(`input[name="${fieldName}"]`) as HTMLInputElement | null;
    if (!input) return;
    let alive = true;
    const check = async () => {
      const value = input.value.trim();
      if (!value) { if (alive) setMsg(null); return; }
      try {
        const params = new URLSearchParams({ kind, value });
        if (excludeId) params.set('excludeId', String(excludeId));
        const res = await fetch(`/api/duplicates?${params.toString()}`);
        const data = await res.json();
        if (!alive) return;
        setMsg(data.exists ? `${label} is already in use${data.label ? ` (${data.label})` : ''}.` : null);
      } catch {
        if (alive) setMsg(null);
      }
    };
    input.addEventListener('blur', check);
    return () => { alive = false; input.removeEventListener('blur', check); };
  }, [kind, fieldName, excludeId, label]);

  if (!msg) return <span ref={ref} className="hidden" />;
  return (
    <span ref={ref} className={`block text-xs mt-1 ${level === 'error' ? 'text-red-600 font-semibold' : 'text-amber-600'}`}>
      {level === 'error' ? '⛔' : '⚠️'} {msg}
      {level === 'warn' ? ' You can still save, but check it is not a duplicate.' : ' Saving will be blocked.'}
    </span>
  );
}
