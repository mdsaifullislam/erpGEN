export function fmtDate(d?: Date | string | null): string {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toISOString().slice(0, 10);
}

export function fmtDateTime(d?: Date | string | null): string {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toISOString().slice(0, 16).replace('T', ' ');
}

export function fmtMoney(n?: number | null): string {
  if (n === null || n === undefined) return '—';
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function parseDate(v: FormDataEntryValue | null): Date | null {
  if (!v || typeof v !== 'string' || !v.trim()) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function parseFloatOrNull(v: FormDataEntryValue | null): number | null {
  if (!v || typeof v !== 'string' || !v.trim()) return null;
  const n = parseFloat(v);
  return Number.isNaN(n) ? null : n;
}

export function parseIntOrNull(v: FormDataEntryValue | null): number | null {
  if (!v || typeof v !== 'string' || !v.trim()) return null;
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? null : n;
}

export function str(v: FormDataEntryValue | null): string | null {
  if (!v || typeof v !== 'string') return null;
  const t = v.trim();
  return t === '' ? null : t;
}

export function csvEscape(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows.map((r) => r.map(csvEscape).join(',')).join('\n');
}

export function parseCsv(text: string): Record<string, string>[] {
  // small RFC4180-ish parser
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { cur.push(field); field = ''; }
    else if (c === '\n') { cur.push(field); rows.push(cur); cur = []; field = ''; }
    else if (c === '\r') { /* skip */ }
    else field += c;
  }
  if (field !== '' || cur.length) { cur.push(field); rows.push(cur); }
  const clean = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (clean.length < 2) return [];
  const headers = clean[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  return clean.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h] = (r[i] ?? '').trim(); });
    return obj;
  });
}

export function addMonths(d: Date, months: number): Date {
  const out = new Date(d);
  out.setMonth(out.getMonth() + months);
  return out;
}

/** Straight-line depreciated current value. */
export function currentValue(purchaseCost: number | null, purchaseDate: Date | null, depreciationMonths: number | null): number | null {
  if (purchaseCost === null || !purchaseDate || !depreciationMonths) return purchaseCost;
  const monthsElapsed = Math.max(0, (Date.now() - purchaseDate.getTime()) / (1000 * 60 * 60 * 24 * 30.4375));
  const ratio = Math.max(0, 1 - monthsElapsed / depreciationMonths);
  return Math.round(purchaseCost * ratio * 100) / 100;
}
