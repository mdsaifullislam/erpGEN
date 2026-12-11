import { prisma } from './prisma';
import { getSettings } from './settings';
import { hasPermission, type CurrentUser } from './auth';

export interface NotificationItem {
  id: string;
  icon: string;
  title: string;
  detail: string;
  href: string;
  severity: 'danger' | 'warning' | 'info';
}

const DAY = 86400000;

/**
 * Real notification feed for the topbar bell: things that need a human's
 * attention right now, computed from live data.
 */
export async function getNotifications(user: CurrentUser): Promise<NotificationItem[]> {
  const now = new Date();
  const settings = await getSettings();
  const threshold = parseInt(settings.low_stock_threshold || '3', 10);
  const invPct = parseInt(settings.inventory_alert_threshold || '0', 10);
  const expiringDays = parseInt(settings.expiring_alert_days || '30', 10);
  const dueWarnDays = parseInt(settings.due_checkin_warning_days || '7', 10);
  const auditWarnDays = parseInt(settings.audit_warning_days || '14', 10);
  const horizon30 = new Date(now.getTime() + expiringDays * DAY);
  const dueHorizon = new Date(now.getTime() + dueWarnDays * DAY);
  const auditHorizon = new Date(now.getTime() + auditWarnDays * DAY);
  const canManageRequests = hasPermission(user, 'assets.checkout');
  // Each notification class carries module data (assignee names, stock
  // quantities, license names), so gate it behind the matching module view
  // permission. Own acceptances stay ungated.
  const canViewAssets = hasPermission(user, 'assets.view');
  const canViewLicenses = hasPermission(user, 'licenses.view');
  const canViewAccessories = hasPermission(user, 'accessories.view');
  const canViewConsumables = hasPermission(user, 'consumables.view');
  const canViewComponents = hasPermission(user, 'components.view');

  const [
    myAcceptances, pendingRequests, overdue, dueSoon, auditDue, accessories, consumables, components,
    licensesExpiring, warrantyAssetsRaw,
  ] = await Promise.all([
    prisma.checkoutAcceptance.findMany({
      where: { assignedToId: user.id, acceptedAt: null, declinedAt: null },
      include: { asset: true },
      orderBy: { createdAt: 'asc' },
      take: 10,
    }),
    canManageRequests
      ? prisma.assetRequest.findMany({
          where: { status: 'pending' },
          include: { requestedBy: true },
          orderBy: { createdAt: 'asc' },
          take: 10,
        })
      : Promise.resolve([]),
    canViewAssets
      ? prisma.asset.findMany({
          where: { deletedAt: null, expectedCheckin: { not: null, lt: now }, assignedToId: { not: null } },
          include: { assignedTo: true },
          orderBy: { expectedCheckin: 'asc' },
          take: 10,
        })
      : Promise.resolve([]),
    canViewAssets
      ? prisma.asset.findMany({
          where: { deletedAt: null, expectedCheckin: { not: null, gte: now, lte: dueHorizon }, assignedToId: { not: null } },
          include: { assignedTo: true },
          orderBy: { expectedCheckin: 'asc' },
          take: 10,
        })
      : Promise.resolve([]),
    canViewAssets
      ? prisma.asset.findMany({
          where: { deletedAt: null, nextAuditDate: { not: null, lte: auditHorizon } },
          orderBy: { nextAuditDate: 'asc' },
          take: 10,
        })
      : Promise.resolve([]),
    canViewAccessories
      ? prisma.accessory.findMany({ select: { id: true, name: true, qty: true, minQty: true, checkouts: { where: { checkedInAt: null }, select: { qty: true } } } })
      : Promise.resolve([]),
    canViewConsumables
      ? prisma.consumable.findMany({ select: { id: true, name: true, qty: true, minQty: true } })
      : Promise.resolve([]),
    canViewComponents
      ? prisma.component.findMany({ select: { id: true, name: true, qty: true, minQty: true, assets: { select: { qty: true } } } })
      : Promise.resolve([]),
    canViewLicenses
      ? prisma.license.findMany({
          where: { expirationDate: { not: null, lte: horizon30 } },
          orderBy: { expirationDate: 'asc' },
          take: 10,
        })
      : Promise.resolve([]),
    canViewAssets
      ? prisma.asset.findMany({
          where: { deletedAt: null, purchaseDate: { not: null }, warrantyMonths: { not: null } },
          select: { id: true, name: true, assetTag: true, purchaseDate: true, warrantyMonths: true },
        })
      : Promise.resolve([]),
  ]);

  const items: NotificationItem[] = [];
  const days = (d: Date) => Math.ceil((d.getTime() - now.getTime()) / DAY);

  for (const acc of myAcceptances) {
    items.push({
      id: `accept-${acc.id}`, icon: '✍️', severity: 'warning',
      title: `Acceptance pending: ${acc.asset.assetTag}`,
      detail: `${acc.asset.name} is checked out to you — please accept or decline.`,
      href: '/account/accept',
    });
  }
  for (const r of pendingRequests) {
    items.push({
      id: `request-${r.id}`, icon: '📨', severity: 'info',
      title: `Request: ${r.itemName} × ${r.qty}`,
      detail: `Requested by ${r.requestedBy.name} — awaiting fulfilment.`,
      href: '/admin/requests',
    });
  }
  for (const a of overdue) {
    const d = days(a.expectedCheckin as Date);
    items.push({
      id: `overdue-${a.id}`, icon: '⏰', severity: 'danger',
      title: `Overdue checkin: ${a.assetTag}`,
      detail: `${a.name} — due back ${-d} day(s) ago from ${a.assignedTo?.name ?? '—'}.`,
      href: `/hardware/${a.id}/checkin`,
    });
  }
  for (const a of dueSoon) {
    const d = days(a.expectedCheckin as Date);
    items.push({
      id: `due-${a.id}`, icon: '📅', severity: 'info',
      title: `Due for checkin: ${a.assetTag}`,
      detail: `${a.name} — due back in ${d} day(s) from ${a.assignedTo?.name ?? '—'}.`,
      href: `/hardware/${a.id}/checkin`,
    });
  }
  for (const a of auditDue) {
    const d = days(a.nextAuditDate as Date);
    items.push({
      id: `audit-${a.id}`, icon: '🔍', severity: d < 0 ? 'warning' : 'info',
      title: `Audit due: ${a.assetTag}`,
      detail: d < 0 ? `${a.name} — audit was due ${-d} day(s) ago.` : `${a.name} — audit due in ${d} day(s).`,
      href: `/hardware/${a.id}?tab=audits`,
    });
  }
  const lowLimit = (total: number, minQty: number | null) => Math.max(minQty ?? threshold, invPct > 0 ? Math.ceil((invPct / 100) * total) : 0);
  for (const a of accessories) {
    const remaining = a.qty - a.checkouts.reduce((s, c) => s + c.qty, 0);
    if (remaining <= lowLimit(a.qty, a.minQty)) {
      items.push({
        id: `low-acc-${a.id}`, icon: '🖱️', severity: 'warning',
        title: `Low stock: ${a.name}`,
        detail: `Accessory — only ${remaining} remaining (min ${a.minQty ?? threshold}).`,
        href: `/accessories/${a.id}`,
      });
    }
  }
  for (const c of consumables) {
    if (c.qty <= lowLimit(c.qty, c.minQty)) {
      items.push({
        id: `low-con-${c.id}`, icon: '🧴', severity: c.qty === 0 ? 'danger' : 'warning',
        title: `Low stock: ${c.name}`,
        detail: `Consumable — ${c.qty} remaining (min ${c.minQty ?? threshold}).`,
        href: `/consumables/${c.id}`,
      });
    }
  }
  for (const c of components) {
    const remaining = c.qty - c.assets.reduce((s, x) => s + x.qty, 0);
    if (remaining <= lowLimit(c.qty, c.minQty)) {
      items.push({
        id: `low-comp-${c.id}`, icon: '🧩', severity: 'warning',
        title: `Low stock: ${c.name}`,
        detail: `Component — only ${remaining} remaining (min ${c.minQty ?? threshold}).`,
        href: `/components/${c.id}`,
      });
    }
  }
  for (const l of licensesExpiring) {
    const d = days(l.expirationDate as Date);
    items.push({
      id: `lic-${l.id}`, icon: '🔑', severity: d < 0 ? 'danger' : 'warning',
      title: `License expiring: ${l.name}`,
      detail: d < 0 ? `Expired ${-d} day(s) ago.` : `Expires in ${d} day(s).`,
      href: `/licenses/${l.id}`,
    });
  }
  for (const a of warrantyAssetsRaw) {
    if (!a.purchaseDate || !a.warrantyMonths) continue;
    const end = new Date(a.purchaseDate);
    end.setMonth(end.getMonth() + a.warrantyMonths);
    if (end <= horizon30) {
      const d = days(end);
      items.push({
        id: `warranty-${a.id}`, icon: '🛡️', severity: d < 0 ? 'danger' : 'warning',
        title: `Warranty ending: ${a.assetTag}`,
        detail: `${a.name} — warranty ${d < 0 ? `ended ${-d} day(s) ago` : `ends in ${d} day(s)`}.`,
        href: `/hardware/${a.id}`,
      });
    }
  }

  const sevRank = { danger: 0, warning: 1, info: 2 };
  items.sort((a, b) => sevRank[a.severity] - sevRank[b.severity]);
  return items;
}
