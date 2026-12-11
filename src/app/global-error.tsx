'use client';

// Last-resort boundary: replaces the root layout, so it must render its own
// <html>/<body> and cannot rely on globals.css classes being present.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', background: '#ecf0f5', margin: 0 }}>
        <main
          role="alert"
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: 3,
              boxShadow: '0 1px 1px rgba(0,0,0,.1)',
              maxWidth: '28rem',
              width: '100%',
              textAlign: 'center',
              padding: '2.5rem 1rem',
            }}
          >
            <h1 style={{ fontSize: '1.5rem', fontWeight: 300, color: '#374151' }}>
              Something went wrong
            </h1>
            <p style={{ fontSize: '.875rem', color: '#6b7280' }}>
              The application could not be loaded. Your data has not been changed.
            </p>
            {error.digest && (
              <p style={{ fontSize: '.75rem', color: '#9ca3af' }}>
                Reference: <code>{error.digest}</code>
              </p>
            )}
            <button
              type="button"
              onClick={() => reset()}
              style={{
                background: '#3c8dbc',
                color: '#fff',
                border: 'none',
                borderRadius: 3,
                padding: '.4375rem .875rem',
                fontSize: '.875rem',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
