import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { updateLicenseAction } from '@/lib/actions/modules';
import ModuleForm, { toOpts } from '@/components/ModuleForm';
import PageHeader from '@/components/PageHeader';
import type { FieldDef } from '@/lib/entities';

export const dynamic = 'force-dynamic';

export default async function EditLicensePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('licenses.edit');
  const { id } = await params;
  const license = await prisma.license.findUnique({ where: { id: parseInt(id, 10) } });
  if (!license) notFound();
  const [categories, manufacturers, suppliers, companies, depreciations] = await Promise.all([
    prisma.category.findMany({ where: { type: 'license' }, orderBy: { name: 'asc' } }),
    prisma.manufacturer.findMany({ orderBy: { name: 'asc' } }),
    prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
    prisma.company.findMany({ orderBy: { name: 'asc' } }),
    prisma.depreciation.findMany({ orderBy: { name: 'asc' } }),
  ]);
  const fields: FieldDef[] = [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'productKey', label: 'Product Key', type: 'text', duplicate: { kind: 'licenseKey', label: 'This product key' } },
    { name: 'categoryId', label: 'Category', type: 'select', optionsFrom: 'category' },
    { name: 'manufacturerId', label: 'Manufacturer', type: 'select', optionsFrom: 'manufacturer' },
    { name: 'supplierId', label: 'Supplier', type: 'select', optionsFrom: 'supplier' },
    { name: 'companyId', label: 'Company', type: 'select', optionsFrom: 'company' },
    { name: 'depreciationId', label: 'Depreciation', type: 'select', optionsFrom: 'depreciation' },
    { name: 'seats', label: 'Seats (total)', type: 'number', required: true },
    { name: 'purchaseDate', label: 'Purchase Date', type: 'date' },
    { name: 'purchaseCost', label: 'Purchase Cost', type: 'number' },
    { name: 'expirationDate', label: 'Expiration Date', type: 'date' },
    { name: 'terminationDate', label: 'Termination Date', type: 'date' },
    { name: 'licensedToName', label: 'Licensed To Name', type: 'text' },
    { name: 'licensedToEmail', label: 'Licensed To Email', type: 'email' },
    { name: 'reassignable', label: 'Reassignable', type: 'checkbox' },
    { name: 'maintained', label: 'Maintained', type: 'checkbox' },
    { name: 'minQty', label: 'Min QTY (warn when free seats at/below)', type: 'number' },
    { name: 'currency', label: 'Currency', type: 'text', placeholder: 'USD' },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ];
  return (
    <div>
      <PageHeader title={`Edit License — ${license.name}`} />
      <ModuleForm
        fields={fields}
        row={license}
        options={{ categoryId: toOpts(categories), manufacturerId: toOpts(manufacturers), supplierId: toOpts(suppliers), companyId: toOpts(companies), depreciationId: toOpts(depreciations) }}
        action={updateLicenseAction.bind(null, license.id)}
        cancelHref={`/licenses/${license.id}`}
      />
    </div>
  );
}
