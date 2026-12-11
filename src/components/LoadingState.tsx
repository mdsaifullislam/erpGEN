export default function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="card">
      <div className="card-body flex items-center gap-3 py-10 text-gray-600">
        <span aria-hidden="true" className="loading-spinner" />
        <span>{label}</span>
      </div>
    </div>
  );
}
