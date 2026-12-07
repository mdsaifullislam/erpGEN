export interface PermissionDef { key: string; label: string }
export interface PermissionGroup { module: string; label: string; permissions: PermissionDef[] }

const crud = (mod: string, label: string): PermissionDef[] => [
  { key: `${mod}.view`, label: `View ${label}` },
  { key: `${mod}.create`, label: `Create ${label}` },
  { key: `${mod}.edit`, label: `Edit ${label}` },
  { key: `${mod}.delete`, label: `Delete ${label}` },
];

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    module: 'assets', label: 'Assets',
    permissions: [
      ...crud('assets', 'Assets'),
      { key: 'assets.checkout', label: 'Checkout Assets' },
      { key: 'assets.checkin', label: 'Checkin Assets' },
      { key: 'assets.audit', label: 'Audit Assets' },
    ],
  },
  {
    module: 'licenses', label: 'Licenses',
    permissions: [
      ...crud('licenses', 'Licenses'),
      { key: 'licenses.checkout', label: 'Assign License Seats' },
      { key: 'licenses.checkin', label: 'Unassign License Seats' },
    ],
  },
  {
    module: 'accessories', label: 'Accessories',
    permissions: [
      ...crud('accessories', 'Accessories'),
      { key: 'accessories.checkout', label: 'Checkout Accessories' },
      { key: 'accessories.checkin', label: 'Checkin Accessories' },
    ],
  },
  {
    module: 'components', label: 'Components',
    permissions: [
      ...crud('components', 'Components'),
      { key: 'components.checkout', label: 'Assign Components to Assets' },
      { key: 'components.checkin', label: 'Unassign Components' },
    ],
  },
  {
    module: 'consumables', label: 'Consumables',
    permissions: [
      ...crud('consumables', 'Consumables'),
      { key: 'consumables.checkout', label: 'Checkout Consumables' },
    ],
  },
  {
    module: 'users', label: 'People',
    permissions: [
      ...crud('users', 'People'),
      { key: 'users.view_costs', label: 'View Purchase Costs of Assigned Items' },
    ],
  },
  {
    module: 'kits', label: 'Predefined Kits',
    permissions: [
      { key: 'kits.view', label: 'View Kits' },
      { key: 'kits.manage', label: 'Manage Kits (create/edit/delete/compose)' },
      { key: 'kits.checkout', label: 'Checkout Kits' },
    ],
  },
  {
    module: 'maintenances', label: 'Maintenances',
    permissions: [
      { key: 'maintenances.view', label: 'View Maintenances' },
      { key: 'maintenances.manage', label: 'Manage Maintenances' },
    ],
  },
  {
    module: 'settings', label: 'Settings Data',
    permissions: [
      { key: 'settings.manage', label: 'Manage Settings Data (models, categories, locations, …)' },
    ],
  },
  {
    module: 'reports', label: 'Reports & Import',
    permissions: [
      { key: 'reports.view', label: 'View Reports' },
      { key: 'import.run', label: 'Run CSV Imports' },
    ],
  },
  {
    module: 'self', label: 'Self-Service (own account)',
    permissions: [
      { key: 'self.checkout', label: 'Check Out Assets to Self' },
      { key: 'self.api_tokens', label: 'Manage Own API Tokens' },
      { key: 'self.two_factor', label: 'Manage Own Two-Factor Auth' },
      { key: 'self.view_costs', label: 'View Purchase Costs' },
      { key: 'self.request', label: 'View & Request Requestable Items' },
    ],
  },
  {
    module: 'admin', label: 'Administration',
    permissions: [
      { key: 'admin', label: 'Admin Access (settings hub, groups, backups, purge)' },
    ],
  },
];

export const PERMISSIONS: PermissionDef[] = PERMISSION_GROUPS.flatMap((g) => g.permissions);
export type PermissionKey = string;
export const ALL_PERMISSION_KEYS = PERMISSIONS.map((p) => p.key) as string[];
