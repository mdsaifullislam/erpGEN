import Link from 'next/link';
import { PAGE_SIZE_OPTIONS, type PaginationMeta } from '@/lib/pagination';

/**
 * Prev/next + page-info bar for server-paginated lists. `params` carries the
 * page's current search/filter params so paging preserves them; page and
 * pageSize are managed here. Changing the page size resets to page 1.
 */
export default function Pagination({
  basePath,
  params,
  meta,
  label,
}: {
  basePath: string;
  params: Record<string, string | undefined>;
  meta: PaginationMeta;
  label: string;
}) {
  const href = (page: number, pageSize: number) => {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) qs.set(key, value);
    }
    qs.set('page', String(page));
    qs.set('pageSize', String(pageSize));
    return `${basePath}?${qs.toString()}`;
  };

  return (
    <nav
      aria-label={`${label} pagination`}
      className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-gray-600 border-t print-hide"
    >
      <span aria-live="polite">
        {meta.total === 0
          ? 'No results'
          : `Showing ${meta.from}–${meta.to} of ${meta.total}`}
        {meta.totalPages > 1 && ` · Page ${meta.page} of ${meta.totalPages}`}
      </span>
      <span className="ml-auto flex flex-wrap items-center gap-2">
        <span className="text-gray-500">Per page:</span>
        {PAGE_SIZE_OPTIONS.map((size) =>
          size === meta.pageSize ? (
            <span key={size} aria-current="true" className="btn btn-primary btn-sm">
              {size}
            </span>
          ) : (
            <Link
              key={size}
              href={href(1, size)}
              className="btn btn-default btn-sm"
              aria-label={`Show ${size} ${label.toLowerCase()} per page`}
            >
              {size}
            </Link>
          ),
        )}
        {meta.page > 1 ? (
          <Link href={href(meta.page - 1, meta.pageSize)} className="btn btn-default btn-sm" rel="prev">
            ← Previous
          </Link>
        ) : (
          <span aria-disabled="true" className="btn btn-default btn-sm opacity-50">
            ← Previous
          </span>
        )}
        {meta.page < meta.totalPages ? (
          <Link href={href(meta.page + 1, meta.pageSize)} className="btn btn-default btn-sm" rel="next">
            Next →
          </Link>
        ) : (
          <span aria-disabled="true" className="btn btn-default btn-sm opacity-50">
            Next →
          </span>
        )}
      </span>
    </nav>
  );
}
