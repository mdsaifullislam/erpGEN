'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function Sidebar({
  assetCount,
  deployedCount,
  readyCount,
  pendingRequests,
  unaccepted,
}: {
  assetCount: number;
  deployedCount: number;
  readyCount: number;
  pendingRequests: number;
  unaccepted: number;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const toggle = () => setMobileOpen((v) => !v);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('erpgen:toggle-sidebar', toggle);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('erpgen:toggle-sidebar', toggle);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const badge = (n: number) =>
    n > 0 ? <span className="ml-auto bg-[#3c8dbc] text-white text-[11px] rounded-full px-2 py-0.5">{n}</span> : null;
  const sub = 'sidebar-link text-[13px] !pl-9';
  const closeOnMobile = () => setMobileOpen(false);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`w-56 shrink-0 bg-[#222d32] min-h-full print:hidden
          fixed inset-y-0 left-0 z-50 transform transition-transform duration-200 overflow-y-auto
          ${mobileOpen ? 'translate-x-0 visible' : '-translate-x-full invisible'} lg:visible
          lg:static lg:z-auto lg:translate-x-0 lg:overflow-visible`}
      >
        <div className="flex items-center justify-between px-4 pt-3 lg:hidden">
          <span className="text-[#b8c7ce] font-semibold text-sm">Menu</span>
          <button type="button" className="text-[#b8c7ce] text-xl leading-none px-1" aria-label="Close menu" onClick={() => setMobileOpen(false)}>✕</button>
        </div>
        <nav aria-label="Primary" className="py-3" onClick={closeOnMobile}>
          <Link href="/" className="sidebar-link">📊 Dashboard</Link>
          <details open>
            <summary className="sidebar-link cursor-pointer list-none">💻 Assets {badge(assetCount)}</summary>
            <div>
              <Link href="/hardware" className={sub}>List All</Link>
              <Link href="/hardware/scan" className={sub}>📷 Quick Scan</Link>
              <Link href="/hardware/bulk-audit" className={sub}>🔍 Bulk Audit</Link>
              <Link href="/hardware/labels" className={sub}>🏷️ Print Labels</Link>
              <Link href="/hardware?filter=deployed" className={sub}>Deployed</Link>
              <Link href="/hardware?filter=ready" className={sub}>Ready to Deploy</Link>
              <Link href="/hardware?filter=pending" className={sub}>Pending</Link>
              <Link href="/hardware?filter=undeployable" className={sub}>Un-deployable</Link>
              <Link href="/hardware?filter=archived" className={sub}>Archived</Link>
              <Link href="/hardware/audit-due" className={sub}>Due for Audit</Link>
              <Link href="/hardware?filter=checkin-due" className={sub}>Due for Checkin</Link>
              <Link href="/hardware?filter=past-eol" className={sub}>Past EOL</Link>
              <Link href="/hardware?filter=requestable" className={sub}>Requestable</Link>
              <Link href="/hardware?filter=deleted" className={sub}>Deleted</Link>
            </div>
          </details>
          <details>
            <summary className="sidebar-link cursor-pointer list-none">🛠️ Maintenances</summary>
            <div>
              <Link href="/maintenances" className={sub}>List All</Link>
              <Link href="/maintenances/new" className={sub}>Create New</Link>
            </div>
          </details>
          <Link href="/licenses" className="sidebar-link">🔑 Licenses</Link>
          <Link href="/accessories" className="sidebar-link">🖱️ Accessories</Link>
          <Link href="/consumables" className="sidebar-link">🧴 Consumables</Link>
          <Link href="/components" className="sidebar-link">🧩 Components</Link>
          <Link href="/kits" className="sidebar-link">📦 Predefined Kits</Link>
          <details>
            <summary className="sidebar-link cursor-pointer list-none">👥 People</summary>
            <div>
              <Link href="/people" className={sub}>List All</Link>
              <Link href="/people?filter=superusers" className={sub}>Superusers</Link>
              <Link href="/people?filter=admins" className={sub}>Admin Users</Link>
              <Link href="/people?filter=enabled" className={sub}>Login Enabled</Link>
              <Link href="/people?filter=disabled" className={sub}>Login Disabled</Link>
              <Link href="/people?filter=deleted" className={sub}>Deleted Users</Link>
            </div>
          </details>
          <Link href="/calendar" className="sidebar-link">📅 Calendar</Link>
          <Link href="/import" className="sidebar-link">📥 Import</Link>
          <details>
            <summary className="sidebar-link cursor-pointer list-none">⚙️ Settings</summary>
            <div>
              <Link href="/settings/status-labels" className={sub}>Status Labels</Link>
              <Link href="/settings/models" className={sub}>Asset Models</Link>
              <Link href="/settings/categories" className={sub}>Categories</Link>
              <Link href="/settings/manufacturers" className={sub}>Manufacturers</Link>
              <Link href="/settings/suppliers" className={sub}>Suppliers</Link>
              <Link href="/settings/departments" className={sub}>Departments</Link>
              <Link href="/settings/locations" className={sub}>Locations</Link>
              <Link href="/settings/companies" className={sub}>Companies</Link>
              <Link href="/settings/depreciations" className={sub}>Depreciation</Link>
              <Link href="/settings/fieldsets" className={sub}>Custom Fieldsets</Link>
              <Link href="/settings/custom-fields" className={sub}>Custom Fields</Link>
              <Link href="/settings/maintenance-types" className={sub}>Maintenance Types</Link>
              <Link href="/settings/groups" className={sub}>Groups</Link>
              <Link href="/api/admin/backup" className={sub}>Backups</Link>
              <Link href="/admin" className={sub}>Admin Settings</Link>
            </div>
          </details>
          <details>
            <summary className="sidebar-link cursor-pointer list-none">📈 Reports</summary>
            <div>
              <Link href="/reports" className={sub}>List All</Link>
              <Link href="/reports/activity" className={sub}>Activity Report</Link>
              <Link href="/reports/custom" className={sub}>Custom Asset Report</Link>
              <Link href="/reports/depreciation" className={sub}>Depreciation Report</Link>
              <Link href="/reports/licenses" className={sub}>License Report</Link>
              <Link href="/reports/accessories" className={sub}>Accessory Report</Link>
              <Link href="/reports/maintenances" className={sub}>Asset Maintenance Report</Link>
              <Link href="/reports/audit-log" className={sub}>Audit Log</Link>
              <Link href="/reports/expiring" className={sub}>Expiring Assets/Licenses</Link>
              <Link href="/reports/unaccepted" className={sub}>Unaccepted Items</Link>
              <Link href="/reports/reorder" className={sub}>Reorder List</Link>
            </div>
          </details>
          <Link href="/admin/requests" className="sidebar-link">📨 Pending Requests {badge(pendingRequests)}</Link>
          <Link href="/account/accept" className="sidebar-link">✍️ Unaccepted Items {badge(unaccepted)}</Link>
          <Link href="/account/requestable" className="sidebar-link">🙋 Requestable Items</Link>
          <div className="px-4 pt-4 text-[12px] text-[#8aa4af] leading-5">
            <div className="font-semibold text-[#b8c7ce] mb-1">Status</div>
            <div>Ready to Deploy: {readyCount}</div>
            <div>Deployed: {deployedCount}</div>
            <div>Total Assets: {assetCount}</div>
          </div>
        </nav>
      </aside>
    </>
  );
}
