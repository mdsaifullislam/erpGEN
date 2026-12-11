import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import { fmtDateTime, fmtMoney } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

interface ReorderRow {
  kind: string;
  name: string;
  detail: string;
  supplier: string;
  onHand: number;
  min: number;
  reorderQty: number;
  unitCost: number | null;
}

export default async function ReorderReportPage() {
  await requirePermission('reports.view');
  const settings = await getSettings();
  const threshold = parseInt(settings.low_stock_threshold || '3', 10);

  const [consumables, accessories, components] = await Promise.all([
    prisma.consumable.findMany({ include: { supplier: true }, orderBy: { name: 'asc' } }),
    prisma.accessory.findMany({
      include: { supplier: true, checkouts: { where: { checkedInAt: null }, select: { qty: true } } },
      orderBy: { name: 'asc' },
    }),
    prisma.component.findMany({
      include: { assets: { select: { qty: true } } },
      orderBy: { name: 'asc' },
    }),
  ]);

  const rows: ReorderRow[] = [];
  for (const c of consumables) {
    const min = c.minQty ?? threshold;
    if (c.qty <= min) {
      rows.push({
        kind: 'Consumable', name: c.name, detail: c.itemNo ?? c.modelNumber ?? '—',
        supplier: c.supplier?.name ?? '—', onHand: c.qty, min,
        reorderQty: Math.max(min * 2 - c.qty, min - c.qty, 1), unitCost: c.purchaseCost,
      });
    }
  }
  for (const a of accessories) {
    const remaining = a.qty - a.checkouts.reduce((s, x) => s + x.qty, 0);
    const min = a.minQty ?? threshold;
    if (remaining <= min) {
      rows.push({
        kind: 'Accessory', name: a.name, detail: a.modelNumber ?? '—',
        supplier: a.supplier?.name ?? '—', onHand: remaining, min,
        reorderQty: Math.max(min * 2 - remaining, min - remaining, 1), unitCost: a.purchaseCost,
      });
    }
  }
  for (const c of components) {
    const remaining = c.qty - c.assets.reduce((s, x) => s + x.qty, 0);
    const min = c.minQty ?? threshold;
    if (remaining <= min) {
      rows.push({
        kind: 'Component', name: c.name, detail: c.serial ?? '—',
        supplier: '—', onHand: remaining, min,
        reorderQty: Math.max(min * 2 - remaining, min - remaining, 1), unitCost: c.purchaseCost,
      });
    }
  }
  const estTotal = rows.reduce((s, r) => s + (r.unitCost ?? 0) * r.reorderQty, 0);

  return (
    <div>
      <div className="print:hidden">
        <PageHeader title="Reorder List" breadcrumb="Reports / Reorder List">
          </PageHeader>
        <p className="text-sm text-gray-500 mb-3">
          Everything at or below its minimum quantity, with a suggested reorder quantity (restock to 2× minimum). Print this page to hand to purchasing.
        </p>
      </div>

      <div className="print-area">
        <div className="receipt-sheet bg-white shadow-md print:shadow-none p-6">
          <div className="hidden print:block text-center border-b pb-3 mb-3">
            <div className="text-xl font-bold">{settings.company_name ?? settings.site_name}</div>
            <div className="text-sm text-gray-500">Reorder List — generated {fmtDateTime(new Date())}</div>
          </div>
          <table className="table table-striped">
            <thead>
              <tr><th>Type</th><th>Item</th><th>Item No. / Serial</th><th>Supplier</th><th>On Hand</th><th>Min</th><th>Reorder Qty</th><th>Unit Cost</th><th>Est. Cost</th></tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{r.kind}</td>
                  <td className="font-medium">{r.name}</td>
                  <td>{r.detail}</td>
                  <td>{r.supplier}</td>
                  <td><span className={`badge ${r.onHand === 0 ? 'bg-red-500' : 'bg-amber-500'}`}>{r.onHand}</span></td>
                  <td>{r.min}</td>
                  <td className="font-semibold">{r.reorderQty}</td>
                  <td>{fmtMoney(r.unitCost)}</td>
                  <td>{fmtMoney(r.unitCost !== null ? r.unitCost * r.reorderQty : null)}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={9} className="text-center text-gray-500 py-6">🎉 Nothing is at or below its minimum quantity.</td></tr>}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={8} className="text-right font-semibold">Estimated total</td>
                  <td className="font-semibold">{fmtMoney(estTotal)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
