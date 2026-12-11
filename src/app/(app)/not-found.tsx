import Link from 'next/link';

// Rendered inside the app shell (sidebar/topbar stay) for notFound() calls
// under (app); the root not-found.tsx still covers everything else.
export default function NotFound() {
  return (
    <div className="card">
      <div className="card-body py-10 text-center">
        <div aria-hidden="true" className="text-7xl mb-2">🐼</div>
        <h1 className="text-4xl font-light text-gray-700 mb-1">404</h1>
        <p className="text-xl text-gray-600 mb-2">Sad Panda</p>
        <p className="text-sm text-gray-500 mb-6">
          The page you are looking for could not be found. It may have been moved, deleted, or never existed.
        </p>
        <Link href="/" className="btn btn-primary">← Back to Dashboard</Link>
      </div>
    </div>
  );
}
