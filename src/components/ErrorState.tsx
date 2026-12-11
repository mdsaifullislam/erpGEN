'use client';

import Link from 'next/link';

export default function ErrorState({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div role="alert" className="card">
      <div className="card-body py-10 text-center">
        <h1 className="text-2xl font-light text-gray-700 mb-2">Something went wrong</h1>
        <p className="text-sm text-gray-500 mb-6">
          This page could not be loaded. Your data has not been changed — try again, and if it
          keeps happening, quote the reference below.
        </p>
        {error.digest && (
          <p className="text-xs text-gray-400 mb-6">
            Reference: <code>{error.digest}</code>
          </p>
        )}
        <div className="flex justify-center gap-2">
          <button type="button" className="btn btn-primary" onClick={() => reset()}>
            Try again
          </button>
          <Link href="/" className="btn btn-default">
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
