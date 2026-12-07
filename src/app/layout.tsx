import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'erpGEN Asset Management',
  description: 'Snipe-IT style IT asset management — Next.js + PostgreSQL',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
