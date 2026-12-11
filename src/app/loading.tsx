import LoadingState from '@/components/LoadingState';

export default function Loading() {
  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <LoadingState />
      </div>
    </main>
  );
}
