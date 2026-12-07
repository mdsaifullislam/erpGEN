import Link from 'next/link';
import type { ReactNode } from 'react';
import PrintButton from './PrintButton';

export default function PageHeader({ title, breadcrumb, children }: { title: string; breadcrumb?: string; children?: ReactNode }) {
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-medium text-gray-800">{title}</h1>
        <div className="flex gap-2 flex-wrap">{children}<PrintButton /></div>
      </div>
      <div className="print-hide text-[13px] text-gray-500 mt-1 flex items-center gap-1">
        <Link href="/" className="hover:text-[#3c8dbc]">🏠 Home</Link>
        <span className="text-gray-400">/</span>
        <span>{breadcrumb ?? title}</span>
      </div>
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
