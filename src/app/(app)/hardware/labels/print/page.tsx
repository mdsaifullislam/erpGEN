import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import PageHeader from '@/components/PageHeader';
import PrintButton from '@/components/PrintButton';
import LabelSheet from '@/components/LabelSheet';
import { getActiveLabelTemplate } from '@/lib/labels';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function BulkLabelsPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string | string[] }>;
}) {
  await requirePermission('assets.view');
  const sp = await searchParams;
  const raw = Array.isArray(sp.ids) ? sp.ids : sp.ids ? [sp.ids] : [];
  const ids = raw
    .flatMap((v) => String(v).split(','))
    .map((v) => parseInt(v, 10))
    .filter((n) => !Number.isNaN(n));

  const settings = await getSettings();
  const template = await getActiveLabelTemplate(settings);
  const { w, h } = template;
  const assets = ids.length
    ? await prisma.asset.findMany({
        where: { id: { in: ids }, deletedAt: null },
        include: { model: true, company: true, location: true },
        orderBy: { assetTag: 'asc' },
      })
    : [];

  return (
    <div>
      <style>{`@page { size: ${w}mm ${h}mm; margin: 0; @bottom-left { content: none; } @bottom-right { content: none; } }`}</style>
      <div className="print:hidden">
        <PageHeader title={`Print Labels — ${assets.length} label(s)`} breadcrumb="Assets / Print Labels">
          <Link href="/hardware/labels" className="btn btn-default">Back to picker</Link>
          <PrintButton />
        </PageHeader>
      </div>
      {assets.length === 0 ? (
        <div className="card print:hidden"><div className="card-body text-gray-500">No assets selected. Go back and tick at least one asset.</div></div>
      ) : (
        <div className="print-area flex flex-col items-center gap-6 print:gap-0 py-2 print:py-0">
          {assets.map((a) => (
            <LabelSheet key={a.id} asset={a} template={template} settings={settings} />
          ))}
        </div>
      )}
      <p className="text-sm text-gray-500 mt-3 text-center print:hidden">
        Label size: {w}mm × {h}mm. Printing outputs one label per page, labels only.
      </p>
    </div>
  );
}
