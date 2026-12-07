import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { fmtDate, fmtMoney, currentValue } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function DepreciationReport() {
  await requirePermission('reports.view');
  const assets = await prisma.asset.findMany({
    where: { deletedAt: null },
    include: { model: { include: { depreciation: true } } },
    orderBy: { id: 'asc' },
    take: 1000,
  });
  let totalCost = 0; let totalValue = 0;
  return (
    <div className="print-landscape">
      <PageHeader title="Depreciation Report">
        <a href="/api/export?module=depreciation" className="btn btn-default">Export CSV</a>
      </PageHeader>
      <div className="card">
        <table className="table">
          <thead><tr><th>Tag</th><th>Name</th><th>Model</th><th>Depreciation</th><th>Purchase Date</th><th>Purchase Cost</th><th>Current Value</th><th>Book Value Diff</th></tr></thead>
          <tbody>
            {assets.map((a) => {
              const v = currentValue(a.purchaseCost, a.purchaseDate, a.model.depreciation?.months ?? null) ?? 0;
              totalCost += a.purchaseCost ?? 0; totalValue += v;
              return (
                <tr key={a.id}>
                  <td>{a.assetTag}</td><td>{a.name}</td><td>{a.model.name}</td>
                  <td>{a.model.depreciation ? `${a.model.depreciation.name} (${a.model.depreciation.months} mo)` : '—'}</td>
                  <td>{fmtDate(a.purchaseDate)}</td><td>{fmtMoney(a.purchaseCost)}</td><td>{fmtMoney(v)}</td>
                  <td>{fmtMoney((a.purchaseCost ?? 0) - v)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="font-semibold bg-gray-50"><td colSpan={5}>Totals</td><td>{fmtMoney(totalCost)}</td><td>{fmtMoney(totalValue)}</td><td>{fmtMoney(totalCost - totalValue)}</td></tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
