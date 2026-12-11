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
  let s = String(v);
  // Formula injection: a string cell starting (after optional whitespace)
  // with =, +, -, @, tab or CR is executed as a formula by spreadsheet apps.
  // Prefix with a single quote to neutralise. Numeric cells are untouched,
  // so negative amounts still export as numbers.
  if (typeof v === 'string' && /^[\s]*[=+\-@\t\r]/.test(s)) s = `'${s}`;
  // Separator injection: semicolon-locale Excel / TSV import splits on ';'
  // or tab, so a formula after either separator lands in its own cell and
  // executes. Neutralise it there too, and quote such cells.
  if (typeof v === 'string') s = s.replace(/([;\t])(\s*)([=+\-@])/g, "$1$2'$3");
  return /[",\n\r;\t]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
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

/** Straight-line depreciated current value, never below the depreciation floor. */
export function currentValue(purchaseCost: number | null, purchaseDate: Date | null, depreciationMonths: number | null, floor: number | null = null): number | null {
  if (purchaseCost === null || !purchaseDate || !depreciationMonths) return purchaseCost;
  const monthsElapsed = Math.max(0, (Date.now() - purchaseDate.getTime()) / (1000 * 60 * 60 * 24 * 30.4375));
  const ratio = Math.max(0, 1 - monthsElapsed / depreciationMonths);
  const value = Math.round(purchaseCost * ratio * 100) / 100;
  return floor !== null ? Math.max(floor, Math.min(value, purchaseCost)) : value;
}

/** Format a person's name per the Localization name-display setting. */
export function displayName(name: string, format: string | undefined): string {
  if (!name) return name;
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (format === 'last_first') return `${last}, ${parts.slice(0, -1).join(' ')}`;
  if (format === 'first_initial_last') return `${first[0]}. ${last}`;
  return name;
}

/** Format a number with the configured digit grouping (en-US 1,234.56 / de-DE 1.234,56). */
export function fmtNumber(n: number, settings?: Record<string, string>): string {
  const locale = settings?.digit_format === 'de-DE' ? 'de-DE' : 'en-US';
  return n.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtMoneyWith(n: number | null | undefined, settings?: Record<string, string>, currencySymbol = '$'): string {
  if (n === null || n === undefined) return '—';
  return `${currencySymbol}${fmtNumber(n, settings)}`;
}

/** "3 days ago" / "in 2 days" style relative time. */
export function relativeTime(d?: Date | string | null): string {
  if (!d) return 'Never';
  const date = typeof d === 'string' ? new Date(d) : d;
  const diffMs = date.getTime() - Date.now();
  const abs = Math.abs(diffMs);
  const mins = Math.round(abs / 60000);
  const hours = Math.round(abs / 3600000);
  const days = Math.round(abs / 86400000);
  const label = mins < 60 ? `${Math.max(mins, 1)} min` : hours < 24 ? `${hours} hr` : days < 30 ? `${days} day${days === 1 ? '' : 's'}` : `${Math.round(days / 30)} mo`;
  return diffMs < 0 ? `${label} ago` : `in ${label}`;
}
