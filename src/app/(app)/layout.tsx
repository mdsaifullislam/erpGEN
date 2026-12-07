import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { prisma } from '@/lib/prisma';
import TopBar from '@/components/TopBar';
import Sidebar from '@/components/Sidebar';
import { logoutAction } from '@/lib/actions/auth';
import type { LowItem } from '@/components/TopBar';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const settings = await getSettings();

  const [assetCount, deployedCount, readyCount, pendingRequests, unaccepted, accessories, consumables, components] =
    await Promise.all([
      prisma.asset.count({ where: { deletedAt: null } }),
      prisma.asset.count({ where: { deletedAt: null, assignedToId: { not: null } } }),
      prisma.asset.count({
        where: { deletedAt: null, assignedToId: null, status: { type: 'deployable' } },
      }),
      prisma.assetRequest.count({ where: { status: 'pending' } }),
      prisma.checkoutAcceptance.count({ where: { assignedToId: user.id, acceptedAt: null, declinedAt: null } }),
      prisma.accessory.findMany({ select: { id: true, name: true, qty: true, minQty: true, checkouts: { where: { checkedInAt: null }, select: { qty: true } } } }),
      prisma.consumable.findMany({ select: { id: true, name: true, qty: true, minQty: true } }),
      prisma.component.findMany({ select: { id: true, name: true, qty: true, minQty: true, assets: { select: { qty: true } } } }),
    ]);

  const threshold = parseInt(settings.low_stock_threshold || '3', 10);
  const lowItems: LowItem[] = [];
  for (const a of accessories) {
    const used = a.checkouts.reduce((s, c) => s + c.qty, 0);
    const remaining = a.qty - used;
    if (remaining <= (a.minQty ?? threshold)) lowItems.push({ id: a.id, kind: 'accessory', name: a.name, remaining, total: a.qty });
  }
  for (const c of consumables) {
    if (c.qty <= (c.minQty ?? threshold)) lowItems.push({ id: c.id, kind: 'consumable', name: c.name, remaining: c.qty, total: c.qty });
  }
  for (const c of components) {
    const used = c.assets.reduce((s, x) => s + x.qty, 0);
    const remaining = c.qty - used;
    if (remaining <= (c.minQty ?? threshold)) lowItems.push({ id: c.id, kind: 'component', name: c.name, remaining, total: c.qty });
  }

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar
        siteName={settings.site_name}
        userName={user.name}
        userRole={user.role}
        userId={user.id}
        lowItems={lowItems.slice(0, 10)}
        logoutAction={logoutAction}
      />
      <div className="flex flex-1 items-stretch">
        <Sidebar
          assetCount={assetCount}
          deployedCount={deployedCount}
          readyCount={readyCount}
          pendingRequests={pendingRequests}
          unaccepted={unaccepted}
        />
        <main className="flex-1 p-4 md:p-6 min-w-0">{children}</main>
      </div>
      <footer className="text-center text-xs text-gray-500 py-3">{settings.footer_text}</footer>
    </div>
  );
}
