import { redirect } from 'next/navigation';
import { getCurrentUser, hasPermission } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { getNotifications } from '@/lib/notifications';
import { prisma } from '@/lib/prisma';
import TopBar from '@/components/TopBar';
import Sidebar from '@/components/Sidebar';
import { logoutAction } from '@/lib/actions/auth';
import { toggleDarkModeAction } from '@/lib/actions/admin';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const settings = await getSettings();

  // Sidebar badges must not leak cross-module totals to accounts without the
  // matching view permission (own unaccepted count stays ungated).
  const canViewAssets = hasPermission(user, 'assets.view');
  const canManageRequests = hasPermission(user, 'assets.checkout');
  const [assetCount, deployedCount, readyCount, pendingRequests, unaccepted, notifications] =
    await Promise.all([
      canViewAssets ? prisma.asset.count({ where: { deletedAt: null } }) : Promise.resolve(0),
      canViewAssets
        ? prisma.asset.count({ where: { deletedAt: null, assignedToId: { not: null } } })
        : Promise.resolve(0),
      canViewAssets
        ? prisma.asset.count({
            where: { deletedAt: null, assignedToId: null, status: { type: 'deployable' } },
          })
        : Promise.resolve(0),
      canManageRequests
        ? prisma.assetRequest.count({ where: { status: 'pending' } })
        : Promise.resolve(0),
      prisma.checkoutAcceptance.count({ where: { assignedToId: user.id, acceptedAt: null, declinedAt: null } }),
      getNotifications(user),
    ]);

  return (
    <div className="min-h-screen flex flex-col" data-theme={user.darkMode ? 'dark' : 'light'}>
      <div className="print-header">
        <div className="print-header-title">{settings.site_name}{settings.company_name ? ` — ${settings.company_name}` : ''}</div>
        <div className="print-header-meta">Printed by {user.name} · {new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
      </div>
      {settings.custom_css ? <style dangerouslySetInnerHTML={{ __html: settings.custom_css }} /> : null}
      {settings.custom_header_code ? <div dangerouslySetInnerHTML={{ __html: settings.custom_header_code }} /> : null}
      <TopBar
        siteName={settings.site_name}
        logoUrl={settings.site_logo_file_id ? '/site-logo' : undefined}
        supportUrl={settings.support_url || undefined}
        darkMode={!!user.darkMode}
        toggleDarkModeAction={toggleDarkModeAction}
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
      {settings.custom_footer_code ? <div dangerouslySetInnerHTML={{ __html: settings.custom_footer_code }} /> : null}
    </div>
  );
}
