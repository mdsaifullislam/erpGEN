import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { getNotifications } from '@/lib/notifications';
import { prisma } from '@/lib/prisma';
import TopBar from '@/components/TopBar';
import Sidebar from '@/components/Sidebar';
import { logoutAction } from '@/lib/actions/auth';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const settings = await getSettings();

  const [assetCount, deployedCount, readyCount, pendingRequests, unaccepted, notifications] =
    await Promise.all([
      prisma.asset.count({ where: { deletedAt: null } }),
      prisma.asset.count({ where: { deletedAt: null, assignedToId: { not: null } } }),
      prisma.asset.count({
        where: { deletedAt: null, assignedToId: null, status: { type: 'deployable' } },
      }),
      prisma.assetRequest.count({ where: { status: 'pending' } }),
      prisma.checkoutAcceptance.count({ where: { assignedToId: user.id, acceptedAt: null, declinedAt: null } }),
      getNotifications(user),
    ]);

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar
        siteName={settings.site_name}
        userName={user.name}
        userRole={user.role}
        userId={user.id}
        notifications={notifications}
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
      <footer className="text-center text-xs text-gray-500 py-3 print:hidden">{settings.footer_text}</footer>
    </div>
  );
}
