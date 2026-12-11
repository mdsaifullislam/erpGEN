'use client';

import Link from 'next/link';
import { useState, useRef, useEffect } from 'react';
import type { NotificationItem } from '@/lib/notifications';

function useDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);
  return { open, setOpen, ref };
}

const SEV_DOT: Record<NotificationItem['severity'], string> = {
  danger: 'bg-red-500',
  warning: 'bg-amber-500',
  info: 'bg-sky-500',
};

export default function TopBar({
  siteName,
  logoUrl,
  supportUrl,
  darkMode,
  toggleDarkModeAction,
  userName,
  userRole,
  userId,
  notifications,
  logoutAction,
}: {
  siteName: string;
  logoUrl?: string;
  supportUrl?: string;
  darkMode?: boolean;
  toggleDarkModeAction?: () => Promise<void>;
  userName: string;
  userRole: string;
  userId: number;
  notifications: NotificationItem[];
  logoutAction: () => Promise<void>;
}) {
  const create = useDropdown();
  const alerts = useDropdown();
  const userMenu = useDropdown();

  return (
    <header className="bg-[#3c8dbc] text-white flex items-center gap-2 sm:gap-3 px-3 sm:px-4 h-[52px] sticky top-0 z-40 shadow print:hidden">
      <button
        type="button"
        className="lg:hidden px-2 py-1 text-xl leading-none"
        aria-label="Toggle menu"
        onClick={() => document.dispatchEvent(new CustomEvent('erpgen:toggle-sidebar'))}
      >
        ☰
      </button>
      <Link href="/" className="font-bold text-lg tracking-tight whitespace-nowrap flex items-center gap-2">
        {logoUrl ? <img src={logoUrl} alt={siteName} className="h-8 object-contain" /> : siteName}
      </Link>
      {supportUrl && (
        <a href={supportUrl} target="_blank" rel="noreferrer" className="px-2 py-1 hover:bg-[#367fa9] rounded text-sm" title="Support">❓ Support</a>
      )}
      <nav className="hidden xl:flex items-center gap-1 ml-2 text-[15px]">
        <Link href="/hardware" className="px-2 py-1 hover:bg-[#367fa9] rounded" title="Assets" aria-label="Assets"><span aria-hidden="true">💻</span></Link>
        <Link href="/licenses" className="px-2 py-1 hover:bg-[#367fa9] rounded" title="Licenses" aria-label="Licenses"><span aria-hidden="true">🔑</span></Link>
        <Link href="/accessories" className="px-2 py-1 hover:bg-[#367fa9] rounded" title="Accessories" aria-label="Accessories"><span aria-hidden="true">🖱️</span></Link>
        <Link href="/consumables" className="px-2 py-1 hover:bg-[#367fa9] rounded" title="Consumables" aria-label="Consumables"><span aria-hidden="true">🧴</span></Link>
        <Link href="/components" className="px-2 py-1 hover:bg-[#367fa9] rounded" title="Components" aria-label="Components"><span aria-hidden="true">🧩</span></Link>
        <Link href="/people" className="px-2 py-1 hover:bg-[#367fa9] rounded" title="Users" aria-label="Users"><span aria-hidden="true">👥</span></Link>
      </nav>
      {/* Omnibox: searches everything; an exact asset tag jumps straight to the asset. */}
      <form action="/search" method="get" className="hidden md:flex items-center ml-2">
        <input name="q" placeholder="Search assets, people, licenses…" aria-label="Search assets, people and licenses" className="h-9 px-3 rounded-l text-sm text-gray-800 w-56" />
        <button className="h-9 px-3 bg-[#367fa9] rounded-r text-sm" type="submit">Search</button>
      </form>
      <div className="flex-1" />
      <div className="relative" ref={create.ref}>
        <button type="button" aria-haspopup="menu" aria-expanded={create.open} className="btn btn-sm bg-[#367fa9] text-white hover:bg-[#2f6d91]" onClick={() => create.setOpen(!create.open)}>
          Create New ▾
        </button>
        {create.open && (
          <div className="absolute right-0 mt-1 w-52 bg-white text-gray-800 rounded shadow-lg py-1 text-sm z-50">
            {[
              ['/hardware/new', '💻 Asset'],
              ['/licenses/new', '🔑 License'],
              ['/accessories/new', '🖱️ Accessory'],
              ['/consumables/new', '🧴 Consumable'],
              ['/components/new', '🧩 Component'],
              ['/people/new', '👤 User'],
            ].map(([href, label]) => (
              <Link key={href} href={href} className="block px-4 py-2 hover:bg-gray-100" onClick={() => create.setOpen(false)}>
                {label}
              </Link>
            ))}
          </div>
        )}
      </div>
      <div className="relative" ref={alerts.ref}>
        <button type="button" aria-haspopup="menu" aria-expanded={alerts.open} aria-label={notifications.length > 0 ? `Notifications, ${notifications.length} unread` : 'Notifications'} className="relative px-2 py-1" onClick={() => alerts.setOpen(!alerts.open)} title="Notifications">
          <span aria-hidden="true" className="text-lg">🔔</span>
          {notifications.length > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] rounded-full px-1.5 py-0.5">{notifications.length > 99 ? '99+' : notifications.length}</span>
          )}
        </button>
        {alerts.open && (
          <div className="absolute right-0 mt-1 w-[22rem] max-w-[90vw] bg-white text-gray-800 rounded shadow-lg py-1 text-sm z-50 max-h-96 overflow-auto">
            <div className="px-4 py-2 font-semibold border-b flex justify-between items-center">
              <span>Notifications</span>
              <span className="badge bg-red-500">{notifications.length}</span>
            </div>
            {notifications.length === 0 && <div className="px-4 py-3 text-gray-500">🎉 All clear — nothing needs attention.</div>}
            {notifications.map((n) => (
              <Link
                key={n.id}
                href={n.href}
                className="flex gap-3 px-4 py-2 border-b last:border-0 hover:bg-gray-50"
                onClick={() => alerts.setOpen(false)}
              >
                <span className="text-base leading-5">{n.icon}</span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-medium">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${SEV_DOT[n.severity]}`} />
                    <span className="truncate">{n.title}</span>
                  </span>
                  <span className="block text-xs text-gray-500 mt-0.5">{n.detail}</span>
                </span>
              </Link>
            ))}
            <Link href="/admin/alerts" className="block px-4 py-2 text-center link" onClick={() => alerts.setOpen(false)}>
              View expiration alerts
            </Link>
          </div>
        )}
      </div>
      <div className="relative" ref={userMenu.ref}>
        <button type="button" aria-haspopup="menu" aria-expanded={userMenu.open} aria-label={`Account menu for ${userName}`} className="flex items-center gap-2 px-2 py-1" onClick={() => userMenu.setOpen(!userMenu.open)}>
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/25 font-semibold">
            {userName.charAt(0).toUpperCase()}
          </span>
          <span className="hidden sm:inline text-sm">{userName}</span> ▾
        </button>
        {userMenu.open && (
          <div className="absolute right-0 mt-1 w-56 bg-white text-gray-800 rounded shadow-lg py-1 text-sm z-50">
            <div className="px-4 py-2 border-b text-gray-500">{userName} ({userRole})</div>
            <Link href={`/people/${userId}`} className="block px-4 py-2 hover:bg-gray-100">View Assets</Link>
            {toggleDarkModeAction && (
              <form action={toggleDarkModeAction}>
                <button type="submit" className="block w-full text-left px-4 py-2 hover:bg-gray-100">{darkMode ? '☀️ Light Mode' : '🌙 Dark Mode'}</button>
              </form>
            )}
            <Link href="/account/requests" className="block px-4 py-2 hover:bg-gray-100">Requested Assets</Link>
            <Link href="/account/accept" className="block px-4 py-2 hover:bg-gray-100">Accept Items</Link>
            <Link href="/account/profile" className="block px-4 py-2 hover:bg-gray-100">Edit Profile</Link>
            <Link href="/account/api-tokens" className="block px-4 py-2 hover:bg-gray-100">Manage API Keys</Link>
            <form action={logoutAction}>
              <button type="submit" className="block w-full text-left px-4 py-2 hover:bg-gray-100">Logout</button>
            </form>
          </div>
        )}
      </div>
      <Link href="/admin" className="px-2 py-1 text-lg" title="Admin Settings" aria-label="Admin Settings"><span aria-hidden="true">⚙️</span></Link>
    </header>
  );
}
