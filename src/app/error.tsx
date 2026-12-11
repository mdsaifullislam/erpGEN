'use client';

import ErrorState from '@/components/ErrorState';

export default function Error(props: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <ErrorState {...props} />
      </div>
    </main>
  );
}
