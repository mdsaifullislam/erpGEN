export type FieldType = 'text' | 'number' | 'date' | 'textarea' | 'select' | 'checkbox' | 'color' | 'email' | 'url' | 'permissions';

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** prisma delegate name to load select options from */
  optionsFrom?: string;
  options?: { value: string; label: string }[];
  placeholder?: string;
  /** live duplicate check rendered under the input (see DuplicateHint) */
  duplicate?: { kind: 'assetTag' | 'serial' | 'licenseKey' | 'username' | 'email'; level?: 'error' | 'warn'; label: string };
}

export interface EntityDef {
  slug: string;
  singular: string;
  plural: string;
  model: string; // prisma delegate
  permission: string; // permission key prefix needed to manage
  fields: FieldDef[];
  columns: { key: string; label: string }[];
}

export const ENTITIES: Record<string, EntityDef> = {
  categories: {
    slug: 'categories', singular: 'Category', plural: 'Categories', model: 'category', permission: 'settings.manage',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'type', label: 'Type', type: 'select', required: true, options: [
        { value: 'asset', label: 'Asset' }, { value: 'model', label: 'Asset Model' },
        { value: 'license', label: 'License' }, { value: 'accessory', label: 'Accessory' },
        { value: 'component', label: 'Component' }, { value: 'consumable', label: 'Consumable' },
      ]},
      { name: 'eulaText', label: 'EULA Text', type: 'textarea' },
      { name: 'requireAcceptance', label: 'Require Acceptance', type: 'checkbox' },
      { name: 'checkinEmail', label: 'Send email on checkin/checkout', type: 'checkbox' },
      { name: 'imageUrl', label: 'Image URL', type: 'url' },
    ],
    columns: [
      { key: 'name', label: 'Name' }, { key: 'type', label: 'Type' },
      { key: 'requireAcceptance', label: 'Acceptance' },
    ],
  },
  manufacturers: {
    slug: 'manufacturers', singular: 'Manufacturer', plural: 'Manufacturers', model: 'manufacturer', permission: 'settings.manage',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'url', label: 'URL', type: 'url' },
      { name: 'supportUrl', label: 'Support URL', type: 'url' },
      { name: 'supportPhone', label: 'Support Phone', type: 'text' },
      { name: 'supportEmail', label: 'Support Email', type: 'email' },
      { name: 'imageUrl', label: 'Image URL', type: 'url' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
    columns: [{ key: 'name', label: 'Name' }, { key: 'url', label: 'URL' }, { key: 'supportPhone', label: 'Support Phone' }],
  },
  suppliers: {
    slug: 'suppliers', singular: 'Supplier', plural: 'Suppliers', model: 'supplier', permission: 'settings.manage',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'contactName', label: 'Contact Name', type: 'text' },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'phone', label: 'Phone', type: 'text' },
      { name: 'fax', label: 'Fax', type: 'text' },
      { name: 'address', label: 'Address', type: 'text' },
      { name: 'city', label: 'City', type: 'text' },
      { name: 'state', label: 'State', type: 'text' },
      { name: 'country', label: 'Country', type: 'text' },
      { name: 'zip', label: 'ZIP', type: 'text' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
    columns: [{ key: 'name', label: 'Name' }, { key: 'contactName', label: 'Contact' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' }],
  },
  locations: {
    slug: 'locations', singular: 'Location', plural: 'Locations', model: 'location', permission: 'settings.manage',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'parentId', label: 'Parent Location', type: 'select', optionsFrom: 'location' },
      { name: 'address', label: 'Address', type: 'text' },
      { name: 'city', label: 'City', type: 'text' },
      { name: 'state', label: 'State', type: 'text' },
      { name: 'country', label: 'Country', type: 'text' },
      { name: 'zip', label: 'ZIP', type: 'text' },
      { name: 'imageUrl', label: 'Image URL', type: 'url' },
    ],
    columns: [{ key: 'name', label: 'Name' }, { key: 'city', label: 'City' }, { key: 'country', label: 'Country' }],
  },
  companies: {
    slug: 'companies', singular: 'Company', plural: 'Companies', model: 'company', permission: 'settings.manage',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'imageUrl', label: 'Image URL', type: 'url' },
    ],
    columns: [{ key: 'name', label: 'Name' }],
  },
  departments: {
    slug: 'departments', singular: 'Department', plural: 'Departments', model: 'department', permission: 'settings.manage',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'locationId', label: 'Location', type: 'select', optionsFrom: 'location' },
      { name: 'managerId', label: 'Manager', type: 'select', optionsFrom: 'user' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
    columns: [{ key: 'name', label: 'Name' }],
  },
  'status-labels': {
    slug: 'status-labels', singular: 'Status Label', plural: 'Status Labels', model: 'statusLabel', permission: 'settings.manage',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'type', label: 'Status Type', type: 'select', required: true, options: [
        { value: 'deployable', label: 'Deployable' }, { value: 'pending', label: 'Pending' },
        { value: 'undeployable', label: 'Undeployable' }, { value: 'archived', label: 'Archived' },
      ]},
      { name: 'color', label: 'Color', type: 'color' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
    columns: [{ key: 'name', label: 'Name' }, { key: 'type', label: 'Type' }, { key: 'color', label: 'Color' }],
  },
  depreciations: {
    slug: 'depreciations', singular: 'Depreciation', plural: 'Depreciations', model: 'depreciation', permission: 'settings.manage',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'months', label: 'Months', type: 'number', required: true },
    ],
    columns: [{ key: 'name', label: 'Name' }, { key: 'months', label: 'Months' }],
  },
  'maintenance-types': {
    slug: 'maintenance-types', singular: 'Maintenance Type', plural: 'Maintenance Types', model: 'maintenanceType', permission: 'settings.manage',
    fields: [{ name: 'name', label: 'Name', type: 'text', required: true }],
    columns: [{ key: 'name', label: 'Name' }],
  },
  fieldsets: {
    slug: 'fieldsets', singular: 'Fieldset', plural: 'Custom Fieldsets', model: 'fieldset', permission: 'settings.manage',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
    columns: [{ key: 'name', label: 'Name' }],
  },
  'custom-fields': {
    slug: 'custom-fields', singular: 'Custom Field', plural: 'Custom Fields', model: 'customField', permission: 'settings.manage',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'fieldsetId', label: 'Fieldset', type: 'select', required: true, optionsFrom: 'fieldset' },
      { name: 'element', label: 'Element', type: 'select', required: true, options: [
        { value: 'text', label: 'Text' }, { value: 'textarea', label: 'Textarea' },
        { value: 'select', label: 'Select' }, { value: 'radio', label: 'Radio' },
        { value: 'checkbox', label: 'Checkbox' }, { value: 'date', label: 'Date' },
      ]},
      { name: 'fieldValues', label: 'Options (one per line, for select/radio)', type: 'textarea' },
      { name: 'format', label: 'Format', type: 'text' },
      { name: 'helpText', label: 'Help Text', type: 'text' },
      { name: 'required', label: 'Required', type: 'checkbox' },
      { name: 'isUnique', label: 'Unique', type: 'checkbox' },
      { name: 'showInList', label: 'Show in list', type: 'checkbox' },
    ],
    columns: [{ key: 'name', label: 'Name' }, { key: 'element', label: 'Element' }],
  },
  groups: {
    slug: 'groups', singular: 'Group', plural: 'Groups', model: 'group', permission: 'admin',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'permissions', label: 'Permissions', type: 'permissions' },
    ],
    columns: [{ key: 'name', label: 'Name' }],
  },
  models: {
    slug: 'models', singular: 'Asset Model', plural: 'Asset Models', model: 'assetModel', permission: 'settings.manage',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'modelNumber', label: 'Model Number', type: 'text' },
      { name: 'categoryId', label: 'Category', type: 'select', optionsFrom: 'category' },
      { name: 'manufacturerId', label: 'Manufacturer', type: 'select', optionsFrom: 'manufacturer' },
      { name: 'fieldsetId', label: 'Fieldset', type: 'select', optionsFrom: 'fieldset' },
      { name: 'depreciationId', label: 'Depreciation', type: 'select', optionsFrom: 'depreciation' },
      { name: 'eolMonths', label: 'EOL (months)', type: 'number' },
      { name: 'imageUrl', label: 'Image URL', type: 'url' },
      { name: 'requestable', label: 'Requestable', type: 'checkbox' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
    columns: [{ key: 'name', label: 'Name' }, { key: 'modelNumber', label: 'Model No.' }],
  },
};

export function getEntity(slug: string): EntityDef | undefined {
  return ENTITIES[slug];
}
