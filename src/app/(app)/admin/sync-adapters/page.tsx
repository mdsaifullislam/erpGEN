import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

const PROVIDERS: [string, string][] = [
  ['intune', 'Microsoft Intune'], ['jamf', 'Jamf'], ['mosyle', 'Mosyle'], ['addigy', 'Addigy'],
  ['kandji', 'Kandji'], ['simplemdm', 'SimpleMDM'], ['soti', 'SOTI'], ['workspaceone', 'Workspace ONE'],
  ['manageengine', 'ManageEngine'], ['ivanti', 'Ivanti'], ['meraki', 'Cisco Meraki'], ['bigfix', 'BigFix'],
  ['pdq', 'PDQ'], ['atera', 'Atera'], ['connectwise', 'ConnectWise Automate'], ['datto', 'Datto RMM'],
  ['ninjaone', 'NinjaOne'], ['ncentral', 'N-able N-central'], ['fleet', 'Fleet'], ['munki', 'Munki'],
  ['zabbix', 'Zabbix'], ['prtg', 'PRTG'], ['lansweeper', 'Lansweeper'], ['spiceworks', 'Spiceworks'],
  ['glpi', 'GLPI'], ['ocs', 'OCS Inventory'], ['snipeit-api', 'Snipe-IT API'], ['csv', 'CSV Import'],
  ['webhook', 'Webhook'], ['custom', 'Custom'],
];

export default async function SyncAdaptersPage() {
  await requirePermission('settings.manage');
  const settings = await getSettings();
  let config: Record<string, { enabled?: boolean }> = {};
  try { config = JSON.parse(settings.sync_adapters || '{}'); } catch { config = {}; }
  return (
    <div>
      <PageHeader title="Sync Adapters (BETA)" breadcrumb="Admin / Sync Adapters">
        <Link href="/admin/adapters" className="btn btn-primary">Edit Configuration JSON</Link>
      </PageHeader>
      <div className="bg-blue-50 border border-blue-300 text-blue-800 text-sm rounded px-3 py-2 mb-3">
        This page stores per-provider configuration only — <strong>no sync runs yet</strong>. Adapters are listed so
        deployments can record which MDM/RMM they intend to connect; pull/push sync is not implemented in this build.
      </div>
      <div className="card">
        <table className="table">
          <thead><tr><th>Provider</th><th>Key</th><th>Configured</th><th>Status</th></tr></thead>
          <tbody>
            {PROVIDERS.map(([key, name]) => {
              const c = config[key];
              return (
                <tr key={key}>
                  <td>{name}</td>
                  <td className="font-mono text-xs">{key}</td>
                  <td>{c ? 'Yes' : '—'}</td>
                  <td>{c?.enabled ? <span className="badge bg-yellow-500 text-white">Enabled (config only)</span> : <span className="text-gray-400">Disabled</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
