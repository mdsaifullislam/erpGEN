import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#ecf0f5] p-4">
      <div className="card max-w-md w-full text-center">
        <div className="card-body py-10">
          <div className="text-7xl mb-2">🐼</div>
          <h1 className="text-4xl font-light text-gray-700 mb-1">404</h1>
          <p className="text-xl text-gray-600 mb-2">Sad Panda</p>
          <p className="text-sm text-gray-500 mb-6">
            The page you are looking for could not be found. It may have been moved, deleted, or never existed.
          </p>
          <Link href="/" className="btn btn-primary">← Back to Dashboard</Link>
        </div>
      </div>
    </div>
  );
}
