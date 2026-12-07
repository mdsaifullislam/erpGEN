'use client';

import Link from 'next/link';
import { useState, useRef, useEffect } from 'react';

export interface LowItem { id: number; kind: string; name: string; remaining: number; total: number }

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

export default function TopBar({
  siteName,
  userName,
  userRole,
  userId,
  lowItems,
  logoutAction,
}: {
  siteName: string;
  userName: string;
  userRole: string;
  userId: number;
  lowItems: LowItem[];
  logoutAction: () => Promise<void>;
}) {
  const create = useDropdown();
  const alerts = useDropdown();
  const userMenu = useDropdown();

  return (
    <header className="bg-[#3c8dbc] text-white flex items-center gap-3 px-4 h-[52px] sticky top-0 z-40 shadow">
      <Link href="/" className="font-bold text-lg tracking-tight whitespace-nowrap">
        {siteName}
      </Link>
      <nav className="hidden xl:flex items-center gap-1 ml-2 text-[15px]">
        <Link href="/hardware" className="px-2 py-1 hover:bg-[#367fa9] rounded" title="Assets">💻</Link>
        <Link href="/licenses" className="px-2 py-1 hover:bg-[#367fa9] rounded" title="Licenses">🔑</Link>
        <Link href="/accessories" className="px-2 py-1 hover:bg-[#367fa9] rounded" title="Accessories">🖱️</Link>
        <Link href="/consumables" className="px-2 py-1 hover:bg-[#367fa9] rounded" title="Consumables">🧴</Link>
        <Link href="/components" className="px-2 py-1 hover:bg-[#367fa9] rounded" title="Components">🧩</Link>
        <Link href="/people" className="px-2 py-1 hover:bg-[#367fa9] rounded" title="Users">👥</Link>
      </nav>
      <form action="/hardware" method="get" className="hidden md:flex items-center ml-2">
        <input name="tag" placeholder="Lookup by Asset Tag" className="h-9 px-3 rounded-l text-sm text-gray-800 w-52 focus:outline-none" />
        <button className="h-9 px-3 bg-[#367fa9] rounded-r text-sm" type="submit">Search</button>
      </form>
      <div className="flex-1" />
      <div className="relative" ref={create.ref}>
        <button className="btn btn-sm bg-[#367fa9] text-white hover:bg-[#2f6d91]" onClick={() => create.setOpen(!create.open)}>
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
        <button className="relative px-2 py-1" onClick={() => alerts.setOpen(!alerts.open)} title="Alerts">
          <span className="text-lg">🔔</span>
          {lowItems.length > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] rounded-full px-1.5 py-0.5">{lowItems.length}</span>
          )}
        </button>
        {alerts.open && (
          <div className="absolute right-0 mt-1 w-80 bg-white text-gray-800 rounded shadow-lg py-1 text-sm z-50 max-h-96 overflow-auto">
            <div className="px-4 py-2 font-semibold border-b">Alerts {lowItems.length}</div>
            {lowItems.length === 0 && <div className="px-4 py-3 text-gray-500">No low stock alerts</div>}
            {lowItems.map((i) => {
              const pct = i.total > 0 ? Math.max(0, Math.min(100, Math.round((i.remaining / i.total) * 100))) : 0;
              return (
                <div key={`${i.kind}-${i.id}`} className="px-4 py-2 border-b last:border-0">
                  <div className="flex justify-between"><span>{i.name}</span><span className="text-gray-500">{pct}%</span></div>
                  <div className="h-1.5 bg-gray-200 rounded mt-1">
                    <div className="h-1.5 bg-red-500 rounded" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="text-xs text-gray-400 capitalize">{i.kind} — {i.remaining} remaining</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div className="relative" ref={userMenu.ref}>
        <button className="flex items-center gap-2 px-2 py-1" onClick={() => userMenu.setOpen(!userMenu.open)}>
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/25 font-semibold">
            {userName.charAt(0).toUpperCase()}
          </span>
          <span className="hidden sm:inline text-sm">{userName}</span> ▾
        </button>
        {userMenu.open && (
          <div className="absolute right-0 mt-1 w-56 bg-white text-gray-800 rounded shadow-lg py-1 text-sm z-50">
            <div className="px-4 py-2 border-b text-gray-500">{userName} ({userRole})</div>
            <Link href={`/people/${userId}`} className="block px-4 py-2 hover:bg-gray-100">View Assets</Link>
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
      <Link href="/admin" className="px-2 py-1 text-lg" title="Admin Settings">⚙️</Link>
    </header>
  );
}
