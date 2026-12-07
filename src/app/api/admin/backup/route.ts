import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('settings.manage');
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const [
    users, groups, settings, statusLabels, categories, manufacturers, suppliers, locations, companies,
    departments, depreciations, fieldsets, customFields, models, assets, licenses, licenseSeats,
    accessories, accessoryCheckouts, components, componentAssets, consumables, consumableAssignments,
    kits, maintenances, maintenanceTypes, acceptances, requests, actionLogs,
  ] = await Promise.all([
    prisma.user.findMany({ select: { id: true, username: true, email: true, name: true, role: true, jobTitle: true, phone: true, employeeNum: true, departmentId: true, locationId: true, companyId: true, createdAt: true } }),
    prisma.group.findMany(), prisma.setting.findMany(), prisma.statusLabel.findMany(), prisma.category.findMany(),
    prisma.manufacturer.findMany(), prisma.supplier.findMany(), prisma.location.findMany(), prisma.company.findMany(),
    prisma.department.findMany(), prisma.depreciation.findMany(), prisma.fieldset.findMany(), prisma.customField.findMany(),
    prisma.assetModel.findMany(), prisma.asset.findMany(), prisma.license.findMany(), prisma.licenseSeat.findMany(),
    prisma.accessory.findMany(), prisma.accessoryCheckout.findMany(), prisma.component.findMany(), prisma.componentAsset.findMany(),
    prisma.consumable.findMany(), prisma.consumableAssignment.findMany(), prisma.kit.findMany(), prisma.maintenance.findMany(),
    prisma.maintenanceType.findMany(), prisma.checkoutAcceptance.findMany(), prisma.assetRequest.findMany(), prisma.actionLog.findMany(),
  ]);
  const backup = {
    exportedAt: new Date().toISOString(),
    app: 'erpGEN Asset Management',
    data: {
      users, groups, settings, statusLabels, categories, manufacturers, suppliers, locations, companies,
      departments, depreciations, fieldsets, customFields, models, assets, licenses, licenseSeats,
      accessories, accessoryCheckouts, components, componentAssets, consumables, consumableAssignments,
      kits, maintenances, maintenanceTypes, acceptances, requests, actionLogs,
    },
  };
  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="erpgen-backup-${new Date().toISOString().slice(0, 10)}.json"` },
  });
}
