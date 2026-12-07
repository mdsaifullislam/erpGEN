'use client';

export default function DeleteButton({ label = 'Delete', confirmText = 'Are you sure you want to delete this?' }: { label?: string; confirmText?: string }) {
  return (
    <button
      type="submit"
      className="btn btn-danger btn-sm"
      onClick={(e) => {
        if (!window.confirm(confirmText)) e.preventDefault();
      }}
    >
      {label}
    </button>
  );
}
