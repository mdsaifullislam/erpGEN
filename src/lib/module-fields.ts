import type { FieldDef } from './entities';

export const ACCESSORY_FIELDS: FieldDef[] = [
  { name: 'name', label: 'Name', type: 'text', required: true },
  { name: 'categoryId', label: 'Category', type: 'select', optionsFrom: 'category' },
  { name: 'manufacturerId', label: 'Manufacturer', type: 'select', optionsFrom: 'manufacturer' },
  { name: 'supplierId', label: 'Supplier', type: 'select', optionsFrom: 'supplier' },
  { name: 'locationId', label: 'Location', type: 'select', optionsFrom: 'location' },
  { name: 'companyId', label: 'Company', type: 'select', optionsFrom: 'company' },
  { name: 'modelNumber', label: 'Model No.', type: 'text' },
  { name: 'qty', label: 'Quantity', type: 'number', required: true },
  { name: 'minQty', label: 'Min QTY', type: 'number' },
  { name: 'purchaseDate', label: 'Purchase Date', type: 'date' },
  { name: 'purchaseCost', label: 'Purchase Cost', type: 'number' },
  { name: 'orderNumber', label: 'Order Number', type: 'text' },
  { name: 'imageUrl', label: 'Image URL', type: 'url' },
  { name: 'requestable', label: 'Requestable', type: 'checkbox' },
  { name: 'notes', label: 'Notes', type: 'textarea' },
];

export const COMPONENT_FIELDS: FieldDef[] = [
  { name: 'name', label: 'Name', type: 'text', required: true },
  { name: 'serial', label: 'Serial', type: 'text' },
  { name: 'categoryId', label: 'Category', type: 'select', optionsFrom: 'category' },
  { name: 'locationId', label: 'Location', type: 'select', optionsFrom: 'location' },
  { name: 'companyId', label: 'Company', type: 'select', optionsFrom: 'company' },
  { name: 'qty', label: 'Quantity', type: 'number', required: true },
  { name: 'minQty', label: 'Min QTY', type: 'number' },
  { name: 'purchaseDate', label: 'Purchase Date', type: 'date' },
  { name: 'purchaseCost', label: 'Purchase Cost', type: 'number' },
  { name: 'orderNumber', label: 'Order Number', type: 'text' },
  { name: 'imageUrl', label: 'Image URL', type: 'url' },
  { name: 'notes', label: 'Notes', type: 'textarea' },
];

export const CONSUMABLE_FIELDS: FieldDef[] = [
  { name: 'name', label: 'Name', type: 'text', required: true },
  { name: 'categoryId', label: 'Category', type: 'select', optionsFrom: 'category' },
  { name: 'manufacturerId', label: 'Manufacturer', type: 'select', optionsFrom: 'manufacturer' },
  { name: 'supplierId', label: 'Supplier', type: 'select', optionsFrom: 'supplier' },
  { name: 'locationId', label: 'Location', type: 'select', optionsFrom: 'location' },
  { name: 'companyId', label: 'Company', type: 'select', optionsFrom: 'company' },
  { name: 'modelNumber', label: 'Model No.', type: 'text' },
  { name: 'itemNo', label: 'Item No.', type: 'text' },
  { name: 'qty', label: 'Quantity', type: 'number', required: true },
  { name: 'minQty', label: 'Min QTY', type: 'number' },
  { name: 'purchaseDate', label: 'Purchase Date', type: 'date' },
  { name: 'purchaseCost', label: 'Purchase Cost', type: 'number' },
  { name: 'orderNumber', label: 'Order Number', type: 'text' },
  { name: 'imageUrl', label: 'Image URL', type: 'url' },
  { name: 'requestable', label: 'Requestable', type: 'checkbox' },
  { name: 'notes', label: 'Notes', type: 'textarea' },
];

export const MAINTENANCE_FIELDS: FieldDef[] = [
  { name: 'assetId', label: 'Asset', type: 'select', required: true, optionsFrom: 'asset' },
  { name: 'typeId', label: 'Maintenance Type', type: 'select', optionsFrom: 'maintenanceType' },
  { name: 'title', label: 'Title', type: 'text', required: true },
  { name: 'supplierId', label: 'Supplier', type: 'select', optionsFrom: 'supplier' },
  { name: 'startDate', label: 'Start Date', type: 'date' },
  { name: 'completionDate', label: 'Completion Date', type: 'date' },
  {
    name: 'repeat', label: 'Repeats', type: 'select',
    options: [
      { value: 'monthly', label: 'Monthly' },
      { value: 'quarterly', label: 'Quarterly (every 3 months)' },
      { value: 'yearly', label: 'Yearly' },
    ],
  },
  { name: 'cost', label: 'Cost', type: 'number' },
  { name: 'notes', label: 'Notes', type: 'textarea' },
];
