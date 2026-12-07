import Link from 'next/link';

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
  const badge = (n: number) =>
    n > 0 ? <span className="ml-auto bg-[#3c8dbc] text-white text-[11px] rounded-full px-2 py-0.5">{n}</span> : null;

  return (
    <aside className="w-56 shrink-0 bg-[#222d32] min-h-full hidden lg:block">
      <nav className="py-3">
        <Link href="/" className="sidebar-link">📊 Dashboard</Link>
        <details open>
          <summary className="sidebar-link cursor-pointer list-none">💻 Assets {badge(assetCount)}</summary>
          <div className="ml-4">
            <Link href="/hardware" className="sidebar-link text-[13px]">List All</Link>
            <Link href="/hardware?filter=deployed" className="sidebar-link text-[13px]">Deployed</Link>
            <Link href="/hardware?filter=ready" className="sidebar-link text-[13px]">Ready to Deploy</Link>
            <Link href="/hardware?filter=pending" className="sidebar-link text-[13px]">Pending</Link>
            <Link href="/hardware?filter=archived" className="sidebar-link text-[13px]">Archived</Link>
            <Link href="/hardware?filter=deleted" className="sidebar-link text-[13px]">Deleted</Link>
            <Link href="/hardware/audit-due" className="sidebar-link text-[13px]">Audit Due</Link>
          </div>
        </details>
        <Link href="/maintenances" className="sidebar-link">🛠️ Maintenances</Link>
        <Link href="/licenses" className="sidebar-link">🔑 Licenses</Link>
        <Link href="/accessories" className="sidebar-link">🖱️ Accessories</Link>
        <Link href="/consumables" className="sidebar-link">🧴 Consumables</Link>
        <Link href="/components" className="sidebar-link">🧩 Components</Link>
        <Link href="/kits" className="sidebar-link">📦 Predefined Kits</Link>
        <Link href="/people" className="sidebar-link">👥 People</Link>
        <Link href="/calendar" className="sidebar-link">📅 Calendar</Link>
        <Link href="/import" className="sidebar-link">📥 Import</Link>
        <details>
          <summary className="sidebar-link cursor-pointer list-none">⚙️ Settings</summary>
          <div className="ml-4">
            <Link href="/settings/models" className="sidebar-link text-[13px]">Asset Models</Link>
            <Link href="/settings/categories" className="sidebar-link text-[13px]">Categories</Link>
            <Link href="/settings/manufacturers" className="sidebar-link text-[13px]">Manufacturers</Link>
            <Link href="/settings/suppliers" className="sidebar-link text-[13px]">Suppliers</Link>
            <Link href="/settings/locations" className="sidebar-link text-[13px]">Locations</Link>
            <Link href="/settings/companies" className="sidebar-link text-[13px]">Companies</Link>
            <Link href="/settings/departments" className="sidebar-link text-[13px]">Departments</Link>
            <Link href="/settings/status-labels" className="sidebar-link text-[13px]">Status Labels</Link>
            <Link href="/settings/depreciations" className="sidebar-link text-[13px]">Depreciations</Link>
            <Link href="/settings/fieldsets" className="sidebar-link text-[13px]">Custom Fieldsets</Link>
            <Link href="/settings/custom-fields" className="sidebar-link text-[13px]">Custom Fields</Link>
            <Link href="/settings/maintenance-types" className="sidebar-link text-[13px]">Maintenance Types</Link>
            <Link href="/settings/groups" className="sidebar-link text-[13px]">Groups</Link>
            <Link href="/admin" className="sidebar-link text-[13px]">Admin Settings</Link>
          </div>
        </details>
        <details>
          <summary className="sidebar-link cursor-pointer list-none">📈 Reports</summary>
          <div className="ml-4">
            <Link href="/reports" className="sidebar-link text-[13px]">All Reports</Link>
            <Link href="/reports/activity" className="sidebar-link text-[13px]">Activity Report</Link>
            <Link href="/reports/custom" className="sidebar-link text-[13px]">Custom Asset Report</Link>
            <Link href="/reports/depreciation" className="sidebar-link text-[13px]">Depreciation Report</Link>
            <Link href="/reports/licenses" className="sidebar-link text-[13px]">License Report</Link>
            <Link href="/reports/accessories" className="sidebar-link text-[13px]">Accessory Report</Link>
            <Link href="/reports/maintenances" className="sidebar-link text-[13px]">Maintenance Report</Link>
            <Link href="/reports/audit-log" className="sidebar-link text-[13px]">Audit Log</Link>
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
  );
}
