// Shared server-side pagination for list pages (issue #9).
// Lists previously used a silent `take: 500`, truncating anything beyond it.

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;
export const PAGE_SIZE_OPTIONS = [25, 50, 100, 200] as const;

export interface Pagination {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
}

function parsePositiveInt(value: string | undefined): number | null {
  if (!value) return null;
  // Reject floats/exponents/junk ("1.5", "1e3", "2abc") instead of truncating.
  if (!/^\d+$/.test(value.trim())) return null;
  const n = Number(value.trim());
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Parse ?page=&pageSize= with sane bounds. Invalid values fall back to defaults. */
export function parsePagination(sp: { page?: string; pageSize?: string }): Pagination {
  const page = parsePositiveInt(sp.page) ?? 1;
  const requested = parsePositiveInt(sp.pageSize) ?? DEFAULT_PAGE_SIZE;
  const pageSize = Math.min(requested, MAX_PAGE_SIZE);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

export interface PaginationMeta extends Pagination {
  total: number;
  totalPages: number;
  /** 1-based index of the first row on this page, 0 when there are no rows. */
  from: number;
  /** 1-based index of the last row on this page, 0 when there are no rows. */
  to: number;
}

/**
 * Clamp a requested page to the real range once the total is known, so
 * ?page=9999 shows the last page instead of an empty table. Callers should
 * count first, then query with the returned skip/take.
 */
export function paginate(total: number, requested: Pagination): PaginationMeta {
  const totalPages = Math.max(1, Math.ceil(total / requested.pageSize));
  const page = Math.min(requested.page, totalPages);
  const skip = (page - 1) * requested.pageSize;
  return {
    page,
    pageSize: requested.pageSize,
    skip,
    take: requested.pageSize,
    total,
    totalPages,
    from: total === 0 ? 0 : skip + 1,
    to: Math.min(skip + requested.pageSize, total),
  };
}
