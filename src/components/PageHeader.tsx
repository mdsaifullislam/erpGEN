import Link from 'next/link';
import type { ReactNode } from 'react';

export default function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
      <h1 className="text-2xl font-semibold text-gray-800">{title}</h1>
      <div className="flex gap-2 flex-wrap">{children}</div>
    </div>
  );
}

export function CreateButton({ href, label = 'Create New' }: { href: string; label?: string }) {
  return (
    <Link href={href} className="btn btn-primary">
      + {label}
    </Link>
  );
}
