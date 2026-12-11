import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const d = (s: string) => new Date(s);
const daysFromNow = (n: number) => new Date(Date.now() + n * 24 * 3600 * 1000);

// Parse a boolean env var leniently (" True ", "1", "FALSE", "0") but fail
// loudly on anything else, so a typo can't silently flip demo seeding on.
function parseEnvBool(name: string): boolean | undefined {
  const raw = process.env[name]?.trim().toLowerCase();
  if (raw === undefined || raw === '') return undefined;
  if (raw === 'true' || raw === '1') return true;
  if (raw === 'false' || raw === '0') return false;
  throw new Error(`${name} must be true/false (or 1/0), got an unrecognised value`);
}

// Usernames the demo seed creates (admin + the 14 demo people below).
const DEMO_USERNAMES = [
  'admin', 'rahim', 'karim', 'fatima', 'ayesha', 'tanvir', 'nusrat', 'imran',
  'sharmin', 'arif', 'mitu', 'sakib', 'rumana', 'hasan', 'priya',
];

async function main() {
  // Demo data (seeded users sharing a known password, sample assets, …) is only
  // created on demo/dev instances. In production the seed creates just the
  // settings + permission groups and the first admin, whose password comes
  // from ADMIN_PASSWORD. Set DEMO_MODE=true to force demo data anywhere,
  // DEMO_MODE=false to force it off.
  const demo = parseEnvBool('DEMO_MODE')
    ?? (process.env.NODE_ENV?.trim().toLowerCase() !== 'production');
  const demoForce = parseEnvBool('DEMO_MODE_FORCE') ?? false;
  console.log(demo ? 'Seeding erpGEN demo data...' : 'Seeding erpGEN production defaults (no demo data)...');

  // Validate everything that can fail cheaply BEFORE writing settings/groups,
  // so a rejected seed leaves the database untouched.
  const existingAdmin = await prisma.user.findUnique({ where: { username: 'admin' } });
  const adminPassword = demo ? 'password' : process.env.ADMIN_PASSWORD;
  if (!demo) {
    if (!existingAdmin && !adminPassword) {
      throw new Error('ADMIN_PASSWORD must be set to create the first admin in production (or set DEMO_MODE=true for a demo instance)');
    }
    if (adminPassword !== undefined && adminPassword.trim().length < 8) {
      throw new Error('ADMIN_PASSWORD must be at least 8 characters and not whitespace-only');
    }
  }

  if (demo && !demoForce) {
    // Refuse to demo-seed over a real/populated database: it would overwrite
    // settings with demo values and add known-password users. A database that
    // already holds the full demo seed is a clean no-op instead of a
    // duplicate-then-fail retry. DEMO_MODE_FORCE=true overrides both checks
    // for an intentional conversion of a throwaway database.
    const [nonDemoUsers, demoUsers, assetCount] = await Promise.all([
      prisma.user.count({ where: { username: { notIn: DEMO_USERNAMES } } }),
      prisma.user.count({ where: { username: { in: DEMO_USERNAMES } } }),
      prisma.asset.count(),
    ]);
    if (demoUsers === DEMO_USERNAMES.length) {
      // Already a demo database (extra users added since don't matter —
      // this path writes nothing).
      console.log('Demo data already seeded — nothing to do (set DEMO_MODE_FORCE=true to re-run anyway).');
      return;
    }
    if (nonDemoUsers > 0) {
      throw new Error(
        `Refusing to seed demo data: database already has ${nonDemoUsers} non-demo user(s). `
        + 'Demo seeding overwrites settings and adds known-password users; set DEMO_MODE_FORCE=true only for a throwaway database.',
      );
    }
    if (demoUsers > 0 || assetCount > 0) {
      throw new Error(
        'Refusing to seed demo data: database is partially populated '
        + `(${demoUsers} demo user(s), ${assetCount} asset(s)) but is not a complete demo seed. `
        + 'Reset the database, or set DEMO_MODE_FORCE=true only for a throwaway database.',
      );
    }
  }

  // Settings. Demo-flavoured values (company, alert mailbox, footer, tag
  // start past the demo assets) only go into demo databases; a fresh
  // production seed uses the neutral defaults from src/lib/settings.ts
  // (DEFAULT_SETTINGS) so alerts are never mailed to a hardcoded address.
  const settings: Record<string, string> = {
    site_name: 'erpGEN Asset Management',
    site_logo_text: 'erpGEN',
    company_name: demo ? 'Potaka IT' : '',
    per_page: '20',
    currency: 'USD',
    asset_tag_prefix: 'AST-',
    asset_tag_start: demo ? '1041' : '1001',
    auto_increment_asset_tags: '1',
    audit_interval_months: '12',
    low_stock_threshold: '3',
    require_signature: '1',
    language: 'en',
    date_format: 'YYYY-MM-DD',
    time_format: 'HH:mm',
    alert_email: demo ? 'it@potakait.com' : 'admin@erpgen.local',
    checkout_notification: '1',
    checkin_notification: '1',
    audit_notification: demo ? '0' : '1',
    low_stock_notification: '1',
    password_min_length: '8',
    label_size: 'standard',
    label_show_name: '1',
    label_show_tag: '1',
    label_show_serial: '1',
    label_show_model: '1',
    label_show_company: '1',
    login_text: '',
    footer_text: demo
      ? 'erpGEN Asset Management — demo instance'
      : 'erpGEN Asset Management — powered by Next.js + PostgreSQL',
  };
  for (const [key, value] of Object.entries(settings)) {
    // Production re-seeds must not overwrite settings an admin has changed.
    await prisma.setting.upsert({ where: { key }, update: demo ? { value } : {}, create: { key, value } });
  }

  // Groups
  const groupsData = [
    {
      name: 'IT Admins',
      permissions: [
        'assets.view', 'assets.create', 'assets.edit', 'assets.delete', 'assets.checkout', 'assets.checkin', 'assets.audit',
        'licenses.view', 'licenses.create', 'licenses.edit', 'licenses.delete', 'licenses.checkout', 'licenses.checkin',
        'accessories.view', 'accessories.create', 'accessories.edit', 'accessories.delete', 'accessories.checkout', 'accessories.checkin',
        'components.view', 'components.create', 'components.edit', 'components.delete', 'components.checkout', 'components.checkin',
        'consumables.view', 'consumables.create', 'consumables.edit', 'consumables.delete', 'consumables.checkout',
        'kits.view', 'kits.create', 'kits.edit', 'kits.delete', 'kits.checkout',
        'maintenances.view', 'maintenances.create', 'maintenances.edit', 'maintenances.delete',
        'users.view', 'users.create', 'users.edit', 'users.delete',
        'settings.manage', 'reports.view', 'import.run',
      ],
    },
    {
      name: 'Asset Managers',
      permissions: [
        'assets.view', 'assets.create', 'assets.edit', 'assets.checkout', 'assets.checkin', 'assets.audit',
        'licenses.view', 'licenses.checkout', 'licenses.checkin',
        'accessories.view', 'accessories.checkout', 'accessories.checkin',
        'components.view', 'components.checkout', 'components.checkin',
        'consumables.view', 'consumables.checkout',
        'kits.view', 'kits.checkout',
        'maintenances.view',
        'reports.view',
      ],
    },
    { name: 'View Only', permissions: ['reports.view', 'self.two_factor', 'self.api_tokens', 'self.view_costs'] },
  ];
  const groups = [];
  for (const g of groupsData) {
    const existing = await prisma.group.findFirst({ where: { name: g.name } });
    groups.push(existing ?? (await prisma.group.create({ data: g })));
  }

  // Users (ADMIN_PASSWORD was already validated above, before any writes;
  // the fallback only covers re-seeds where the admin already exists and the
  // upsert's empty update discards this hash).
  const pw = await bcrypt.hash(adminPassword ?? 'password', 10);
  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      name: 'System Administrator', username: 'admin', email: 'admin@erpgen.local',
      passwordHash: pw, role: 'superadmin', jobTitle: 'IT Director', phone: '+8801700000000',
      employeeNum: 'EMP-0001', activated: true,
    },
  });

  if (!demo) {
    console.log('Production seed complete: settings, permission groups and admin ensured. No demo users or data created.');
    return;
  }

  // Reference data — find-or-create by name so a forced re-seed / retry
  // after a partial failure doesn't pile up duplicate rows before failing.
  const findOrCreate = async <T>(find: () => Promise<T | null>, create: () => Promise<T>): Promise<T> =>
    (await find()) ?? create();
  const companies: Awaited<ReturnType<typeof prisma.company.create>>[] = [];
  for (const name of ['Potaka IT', 'Potaka Retail Ltd']) {
    companies.push(await findOrCreate(
      () => prisma.company.findFirst({ where: { name } }),
      () => prisma.company.create({ data: { name } }),
    ));
  }
  const locations: Awaited<ReturnType<typeof prisma.location.create>>[] = [];
  for (const data of [
    { name: 'Dhaka HQ', address: 'Multiplan Center, New Elephant Road', city: 'Dhaka', state: 'Dhaka', country: 'Bangladesh', zip: '1205', currency: 'BDT' },
    { name: 'Chattogram Branch', address: 'GEC Circle', city: 'Chattogram', state: 'Chattogram', country: 'Bangladesh', zip: '4000', currency: 'BDT' },
    { name: 'Warehouse — Tejgaon', address: 'Tejgaon Industrial Area', city: 'Dhaka', country: 'Bangladesh', currency: 'BDT' },
  ]) {
    locations.push(await findOrCreate(
      () => prisma.location.findFirst({ where: { name: data.name } }),
      () => prisma.location.create({ data }),
    ));
  }
  await findOrCreate(
    () => prisma.location.findFirst({ where: { name: 'Dhaka HQ — Server Room' } }),
    () => prisma.location.create({ data: { name: 'Dhaka HQ — Server Room', parentId: locations[0].id, city: 'Dhaka', country: 'Bangladesh', currency: 'BDT' } }),
  );
  const departments: Awaited<ReturnType<typeof prisma.department.create>>[] = [];
  for (const data of [
    { name: 'IT', notes: 'Information Technology' },
    { name: 'Sales', locationId: locations[0].id },
    { name: 'Support', locationId: locations[0].id },
    { name: 'Warehouse', locationId: locations[2].id },
  ]) {
    departments.push(await findOrCreate(
      () => prisma.department.findFirst({ where: { name: data.name } }),
      () => prisma.department.create({ data }),
    ));
  }
  const peopleData: [string, string, string, string, number, number][] = [
    ['Rahim Uddin', 'rahim', 'rahim@erpgen.local', 'IT Manager', 0, 0],
    ['Karim Ahmed', 'karim', 'karim@erpgen.local', 'Support Engineer', 2, 0],
    ['Fatima Begum', 'fatima', 'fatima@erpgen.local', 'Sales Executive', 1, 0],
    ['Ayesha Siddiqua', 'ayesha', 'ayesha@erpgen.local', 'Accountant', 1, 0],
    ['Tanvir Hasan', 'tanvir', 'tanvir@erpgen.local', 'Warehouse Officer', 3, 2],
    ['Nusrat Jahan', 'nusrat', 'nusrat@erpgen.local', 'Support Engineer', 2, 0],
    ['Imran Hossain', 'imran', 'imran@erpgen.local', 'Developer', 0, 0],
    ['Sharmin Akter', 'sharmin', 'sharmin@erpgen.local', 'HR Officer', 1, 0],
    ['Arif Chowdhury', 'arif', 'arif@erpgen.local', 'Technician', 2, 1],
    ['Mitu Rahman', 'mitu', 'mitu@erpgen.local', 'Designer', 0, 0],
    ['Sakib Khan', 'sakib', 'sakib@erpgen.local', 'Sales Executive', 1, 1],
    ['Rumana Islam', 'rumana', 'rumana@erpgen.local', 'Support Engineer', 2, 0],
    ['Hasan Mahmud', 'hasan', 'hasan@erpgen.local', 'Technician', 3, 2],
    ['Priya Das', 'priya', 'priya@erpgen.local', 'Marketing Executive', 1, 0],
  ];
  const users = [admin];
  for (let i = 0; i < peopleData.length; i++) {
    const [name, username, email, jobTitle, deptIdx, locIdx] = peopleData[i];
    const u = await prisma.user.upsert({
      where: { username },
      update: {},
      create: {
        name, username, email, passwordHash: pw,
        role: i === 0 ? 'admin' : 'user',
        jobTitle, phone: `+88017${String(10000000 + i * 137)}`,
        employeeNum: `EMP-${String(i + 2).padStart(4, '0')}`,
        departmentId: departments[deptIdx].id,
        locationId: locations[locIdx].id,
        companyId: companies[0].id,
        activated: true,
        startDate: new Date(Date.now() - (i + 3) * 90 * 86400000),
        // Demo lifecycle: Sakib (idx 10) is offboarding soon; Rahim is VIP; Imran works remote.
        endDate: i === 10 ? new Date(Date.now() + 45 * 86400000) : null,
        vip: i === 0,
        remote: i === 6,
        autoAssignLicenses: i === 0,
      },
    });
    users.push(u);
  }
  // Group memberships
  await prisma.groupUser.createMany({
    data: [
      { groupId: groups[0].id, userId: users[1].id },
      { groupId: groups[1].id, userId: users[2].id },
      { groupId: groups[1].id, userId: users[5].id },
      { groupId: groups[2].id, userId: users[4].id },
    ],
    skipDuplicates: true,
  });

  // Status labels
  const statuses = [];
  for (const st of [
    { name: 'Ready to Deploy', type: 'deployable', color: '#00a65a', notes: 'Available for checkout', isDefault: true, showInNav: true },
    { name: 'Deployed', type: 'deployable', color: '#3c8dbc', notes: 'Checked out', showInNav: true },
    { name: 'Pending', type: 'pending', color: '#f39c12', notes: 'Awaiting setup or repair', showInNav: true },
    { name: 'Undeployable', type: 'undeployable', color: '#dd4b39', showInNav: true },
    { name: 'Archived', type: 'archived', color: '#605ca8', showInNav: false },
  ]) {
    statuses.push(await findOrCreate(
      () => prisma.statusLabel.findFirst({ where: { name: st.name } }),
      () => prisma.statusLabel.create({ data: st }),
    ));
  }
  const [ready, deployed, pending, undeployable, archived] = statuses;

  // Categories
  const cat = async (name: string, type: string, extra: Record<string, unknown> = {}) =>
    findOrCreate(
      () => prisma.category.findFirst({ where: { name, type } }),
      () => prisma.category.create({ data: { name, type, ...extra } }),
    );
  const categories = {
    laptops: await cat('Laptops', 'asset', { requireAcceptance: true, eulaText: 'I accept responsibility for this laptop and agree to return it in good condition.' }),
    desktops: await cat('Desktops', 'asset'),
    monitors: await cat('Monitors', 'asset'),
    phones: await cat('Phones', 'asset', { requireAcceptance: true, eulaText: 'I accept responsibility for this phone and will report loss or damage immediately.' }),
    tablets: await cat('Tablets', 'asset'),
    software: await cat('Software', 'license'),
    peripherals: await cat('Peripherals', 'accessory'),
    storage: await cat('Storage', 'component'),
    printing: await cat('Printing Supplies', 'consumable'),
    networking: await cat('Networking', 'asset'),
  };

  const manufacturers: Awaited<ReturnType<typeof prisma.manufacturer.create>>[] = [];
  const manufacturerNames = ['Apple', 'Dell', 'HP', 'Lenovo', 'Logitech', 'Microsoft', 'Samsung', 'Cisco'];
  for (let i = 0; i < manufacturerNames.length; i++) {
    const name = manufacturerNames[i];
    manufacturers.push(await findOrCreate(
      () => prisma.manufacturer.findFirst({ where: { name } }),
      () => prisma.manufacturer.create({ data: { name, url: `https://example.com/${name.toLowerCase()}`, supportUrl: `https://support.example.com/${name.toLowerCase()}`, supportPhone: `+1-800-555-01${String(i).padStart(2, '0')}` } }),
    ));
  }
  const [apple, dell, hp, lenovo, logitech, microsoft, samsung, cisco] = manufacturers;

  const suppliers: Awaited<ReturnType<typeof prisma.supplier.create>>[] = [];
  for (const data of [
    { name: 'TechWorld BD', address: 'Multiplan Center, Dhaka', contactName: 'Mr. Jalal', phone: '+8801711111111', email: 'sales@techworld.example', notes: 'Primary hardware supplier' },
    { name: 'Global Computers', address: 'IDB Bhaban, Dhaka', contactName: 'Ms. Rina', phone: '+8801722222222', email: 'info@globalcomp.example' },
    { name: 'Star Distribution', city: 'Chattogram', phone: '+8801733333333' },
    { name: 'Direct Import Co.', city: 'Dhaka', email: 'orders@directimport.example', notes: 'Apple & accessories imports' },
  ]) {
    suppliers.push(await findOrCreate(
      () => prisma.supplier.findFirst({ where: { name: data.name } }),
      () => prisma.supplier.create({ data }),
    ));
  }

  const depreciations: Awaited<ReturnType<typeof prisma.depreciation.create>>[] = [];
  for (const data of [
    { name: 'Computers — 3 years', months: 36 },
    { name: 'Furniture — 5 years', months: 60 },
    { name: 'Phones — 2 years', months: 24 },
  ]) {
    depreciations.push(await findOrCreate(
      () => prisma.depreciation.findFirst({ where: { name: data.name } }),
      () => prisma.depreciation.create({ data }),
    ));
  }

  const maintenanceTypes: Awaited<ReturnType<typeof prisma.maintenanceType.create>>[] = [];
  for (const name of ['Repair', 'Upgrade', 'Preventive Maintenance', 'Inspection', 'Software Update']) {
    maintenanceTypes.push(await findOrCreate(
      () => prisma.maintenanceType.findFirst({ where: { name } }),
      () => prisma.maintenanceType.create({ data: { name } }),
    ));
  }

  // Fieldset + custom fields
  const fieldset = await prisma.fieldset.create({ data: { name: 'Laptop Specs', notes: 'Specs captured for laptops' } });
  const cfCpu = await prisma.customField.create({ data: { name: 'CPU', element: 'text', helpText: 'Processor model', isUnique: false, fieldsetId: fieldset.id } });
  const cfRam = await prisma.customField.create({ data: { name: 'RAM (GB)', element: 'text', helpText: 'Installed memory', fieldsetId: fieldset.id } });
  const cfOs = await prisma.customField.create({ data: { name: 'Operating System', element: 'listbox', fieldValues: 'Windows 11 Pro\nmacOS Sequoia\nUbuntu 24.04', helpText: 'Installed OS', fieldsetId: fieldset.id } });
  void cfCpu; void cfRam; void cfOs;

  // Models
  type ModelSpec = { name: string; num: string; cat: number; man: number; dep?: number; fs?: boolean; eol?: number };
  const modelSpecs: ModelSpec[] = [
    { name: 'MacBook Pro 14"', num: 'MBP14-M3', cat: categories.laptops.id, man: apple.id, dep: depreciations[0].id, fs: true, eol: 60 },
    { name: 'Dell Latitude 5440', num: 'LAT-5440', cat: categories.laptops.id, man: dell.id, dep: depreciations[0].id, fs: true },
    { name: 'Lenovo ThinkPad T14', num: 'T14-G4', cat: categories.laptops.id, man: lenovo.id, dep: depreciations[0].id, fs: true },
    { name: 'HP EliteDesk 800', num: 'ED800-G9', cat: categories.desktops.id, man: hp.id, dep: depreciations[0].id },
    { name: 'Dell OptiPlex 7010', num: 'OPX-7010', cat: categories.desktops.id, man: dell.id, dep: depreciations[0].id },
    { name: 'Dell P2422H Monitor', num: 'P2422H', cat: categories.monitors.id, man: dell.id },
    { name: 'Samsung Odyssey G5', num: 'G5-27', cat: categories.monitors.id, man: samsung.id },
    { name: 'iPhone 15', num: 'IP15-128', cat: categories.phones.id, man: apple.id, dep: depreciations[2].id },
    { name: 'Samsung Galaxy S24', num: 'S24-256', cat: categories.phones.id, man: samsung.id, dep: depreciations[2].id },
    { name: 'iPad Air 5', num: 'IPAIR5', cat: categories.tablets.id, man: apple.id },
    { name: 'Cisco Catalyst 9200', num: 'C9200-24P', cat: categories.networking.id, man: cisco.id },
    { name: 'HP LaserJet Pro M404', num: 'M404dn', cat: categories.desktops.id, man: hp.id },
  ];
  const models = [];
  for (const m of modelSpecs) {
    models.push(await prisma.assetModel.create({
      data: {
        name: m.name, modelNumber: m.num, categoryId: m.cat, manufacturerId: m.man,
        depreciationId: m.dep ?? null, fieldsetId: m.fs ? fieldset.id : null,
        eolMonths: m.eol ?? null, requestable: true, notes: `Demo model — ${m.name}`,
      },
    }));
  }

  // Assets (~40)
  type AssetSpec = { model: number; status: number; user?: number; loc?: number; cost: number; bought: string; warranty?: number; cf?: Record<string, string>; auditInDays?: number; expectedInDays?: number };
  const assetSpecs: AssetSpec[] = [];
  const laptopUsers = [1, 2, 3, 5, 6, 8, 10, 12];
  for (let i = 0; i < 8; i++) {
    assetSpecs.push({ model: i % 3, status: 1, user: laptopUsers[i], cost: 1450 + i * 40, bought: '2024-03-15', warranty: 36, expectedInDays: 20 + i * 3, cf: { CPU: i % 2 ? 'Apple M3 Pro' : 'Intel Core i7-1365U', 'RAM (GB)': '16', 'Operating System': i % 2 ? 'macOS Sequoia' : 'Windows 11 Pro' } });
  }
  for (let i = 0; i < 6; i++) assetSpecs.push({ model: i % 3, status: 0, cost: 1320 + i * 25, bought: '2025-01-20', warranty: 36, auditInDays: 10 + i * 5, cf: { CPU: 'Intel Core i5-1345U', 'RAM (GB)': '16', 'Operating System': 'Windows 11 Pro' } });
  for (let i = 0; i < 5; i++) assetSpecs.push({ model: 3 + (i % 2), status: i < 3 ? 1 : 0, user: i < 3 ? 2 + i : undefined, cost: 890 + i * 30, bought: '2023-08-10', warranty: 36 });
  for (let i = 0; i < 6; i++) assetSpecs.push({ model: 5 + (i % 2), status: i % 3 === 0 ? 1 : 0, user: i % 3 === 0 ? 4 + i : undefined, cost: 210 + i * 15, bought: '2024-11-05', warranty: 24 });
  for (let i = 0; i < 5; i++) assetSpecs.push({ model: 7 + (i % 2), status: 1, user: 3 + i * 2, cost: 999 + i * 60, bought: '2024-06-22', warranty: 24, expectedInDays: i === 0 ? -4 : 45 });
  for (let i = 0; i < 3; i++) assetSpecs.push({ model: 9, status: i === 0 ? 1 : 0, user: i === 0 ? 7 : undefined, cost: 649, bought: '2023-05-18', warranty: 12 });
  assetSpecs.push({ model: 10, status: 0, cost: 3200, bought: '2024-02-01', warranty: 36, auditInDays: 25 });
  assetSpecs.push({ model: 10, status: 2, cost: 3200, bought: '2024-02-01', warranty: 36 });
  assetSpecs.push({ model: 11, status: 0, cost: 420, bought: '2022-09-14', warranty: 12 });
  assetSpecs.push({ model: 0, status: 3, cost: 1500, bought: '2021-04-01', warranty: 24 });
  assetSpecs.push({ model: 1, status: 4, cost: 1180, bought: '2020-02-11', warranty: 24 });

  const assets = [];
  let tagNum = 1001;
  for (let i = 0; i < assetSpecs.length; i++) {
    const spec = assetSpecs[i];
    const model = models[spec.model];
    const status = [ready, deployed, pending, undeployable, archived][spec.status];
    const assignedUser = spec.user != null ? users[spec.user] : null;
    const asset = await prisma.asset.create({
      data: {
        name: `${model.name} — ${String(i + 1).padStart(2, '0')}`,
        assetTag: `AST-${tagNum++}`,
        serial: `SN${20240000 + i * 137 + 41}`,
        modelId: model.id,
        statusId: status.id,
        supplierId: suppliers[i % suppliers.length].id,
        companyId: companies[i % 2].id,
        locationId: assignedUser ? (assignedUser.locationId ?? locations[0].id) : locations[i % 3].id,
        purchaseDate: d(spec.bought),
        purchaseCost: spec.cost,
        orderNumber: `ORD-${1000 + i}`,
        warrantyMonths: spec.warranty ?? null,
        notes: i % 5 === 0 ? 'Demo asset — seeded for evaluation.' : null,
        customFields: spec.cf ?? {},
        assignedToId: assignedUser?.id ?? null,
        checkoutToType: assignedUser ? 'user' : null,
        lastCheckoutAt: assignedUser ? d('2025-11-20') : null,
        expectedCheckin: assignedUser && spec.expectedInDays ? daysFromNow(spec.expectedInDays) : null,
        lastAuditDate: i % 4 === 0 ? d('2025-06-15') : null,
        nextAuditDate: spec.auditInDays ? daysFromNow(spec.auditInDays) : (i % 4 === 0 ? daysFromNow(180) : null),
        createdById: admin.id,
      },
    });
    assets.push(asset);
  }

  // Licenses + seats
  const licenseSpecs = [
    { name: 'Microsoft 365 Business', key: 'XXXXX-XXXXX-XXXXX-XXXXX-M365B', seats: 25, man: microsoft.id, cat: categories.software.id, exp: '2026-09-30', cost: 2640 },
    { name: 'Adobe Creative Cloud', key: 'ADBE-CC-2025-TEAM', seats: 10, man: microsoft.id, cat: categories.software.id, exp: daysFromNow(12).toISOString().slice(0, 10), cost: 5990 },
    { name: 'JetBrains All Products Pack', key: 'JB-ALL-2025-XXXX', seats: 8, man: microsoft.id, cat: categories.software.id, exp: '2026-06-15', cost: 3112 },
    { name: 'Windows 11 Pro OEM', key: 'WIN11-PRO-OEM-XXXX', seats: 40, man: microsoft.id, cat: categories.software.id, exp: null, cost: 5800 },
    { name: 'Antivirus Endpoint Pro', key: 'AV-EP-2025-XXXX', seats: 50, man: microsoft.id, cat: categories.software.id, exp: daysFromNow(5).toISOString().slice(0, 10), cost: 1950 },
  ];
  const licenses = [];
  for (const ls of licenseSpecs) {
    const lic = await prisma.license.create({
      data: {
        name: ls.name, productKey: ls.key, seats: ls.seats, manufacturerId: ls.man, categoryId: ls.cat,
        supplierId: suppliers[1].id, purchaseDate: d('2025-01-05'), purchaseCost: ls.cost,
        expirationDate: ls.exp ? d(ls.exp) : null, reassignable: true, notes: 'Demo license',
        licenseSeats: { create: Array.from({ length: ls.seats }, () => ({})) },
      },
      include: { licenseSeats: true },
    });
    licenses.push(lic);
  }
  // Assign some seats
  const seatAssign: [number, number, 'user' | 'asset'][] = [
    [0, 0, 'user'], [0, 1, 'user'], [0, 2, 'user'], [0, 3, 'user'], [0, 4, 'user'],
    [1, 9, 'user'], [1, 6, 'user'],
    [2, 6, 'user'],
    [3, 0, 'asset'], [3, 1, 'asset'], [3, 2, 'asset'],
    [4, 0, 'asset'], [4, 3, 'asset'], [4, 5, 'asset'],
  ];
  for (const [licIdx, targetIdx, kind] of seatAssign) {
    const lic = licenses[licIdx];
    const seat = lic.licenseSeats.find((s) => !s.assetId && !s.assignedToId);
    if (!seat) continue;
    if (kind === 'user') seat.assignedToId = users[targetIdx].id; else seat.assetId = assets[targetIdx].id;
    await prisma.licenseSeat.update({
      where: { id: seat.id },
      data: kind === 'user' ? { assignedToId: users[targetIdx].id } : { assetId: assets[targetIdx].id },
    });
  }

  // Accessories
  const accessorySpecs = [
    { name: 'Logitech MX Master 3S Mouse', qty: 20, min: 5, cost: 99, cat: categories.peripherals.id, man: logitech.id },
    { name: 'Logitech K380 Keyboard', qty: 15, min: 3, cost: 39, cat: categories.peripherals.id, man: logitech.id },
    { name: 'USB-C Docking Station', qty: 10, min: 2, cost: 129, cat: categories.peripherals.id, man: dell.id },
    { name: 'Laptop Backpack 15.6"', qty: 12, min: 2, cost: 45, cat: categories.peripherals.id, man: hp.id },
    { name: 'HDMI Cable 2m', qty: 30, min: 10, cost: 12, cat: categories.peripherals.id, man: logitech.id },
    { name: 'Wireless Headset', qty: 2, min: 3, cost: 79, cat: categories.peripherals.id, man: logitech.id },
  ];
  const accessories = [];
  for (let i = 0; i < accessorySpecs.length; i++) {
    const s = accessorySpecs[i];
    accessories.push(await prisma.accessory.create({
      data: {
        name: s.name, categoryId: s.cat, manufacturerId: s.man, supplierId: suppliers[i % 4].id,
        locationId: locations[0].id, modelNumber: `ACC-${100 + i}`, orderNumber: `ORD-A${100 + i}`,
        purchaseDate: d('2025-02-10'), purchaseCost: s.cost, qty: s.qty, minQty: s.min, notes: 'Demo accessory',
      },
    }));
  }
  const accessoryCheckouts: [number, number, number][] = [
    [0, 1, 1], [0, 2, 1], [0, 6, 1],
    [1, 3, 1], [2, 1, 1], [2, 5, 1],
    [3, 8, 1], [4, 4, 2], [5, 11, 1],
  ];
  for (const [accIdx, userIdx, qty] of accessoryCheckouts) {
    await prisma.accessoryCheckout.create({
      data: { accessoryId: accessories[accIdx].id, assignedToId: users[userIdx].id, qty, note: 'Demo checkout', createdById: admin.id },
    });
  }

  // Components
  const componentSpecs = [
    { name: 'Samsung 970 EVO Plus 1TB SSD', qty: 10, cost: 119, serial: 'S4EWNF0M' },
    { name: 'Kingston 16GB DDR4 RAM', qty: 16, cost: 42, serial: '' },
    { name: 'Seagate 2TB HDD', qty: 6, cost: 68, serial: 'ZFL' },
    { name: 'Intel AX210 WiFi Card', qty: 8, cost: 29, serial: '' },
    { name: 'Laptop Battery — Latitude 5440', qty: 4, cost: 85, serial: '' },
  ];
  const components = [];
  for (let i = 0; i < componentSpecs.length; i++) {
    const s = componentSpecs[i];
    components.push(await prisma.component.create({
      data: {
        name: s.name, serial: s.serial ? `${s.serial}${1000 + i}` : null, categoryId: categories.storage.id,
        locationId: locations[2].id, qty: s.qty, purchaseDate: d('2025-03-01'), purchaseCost: s.cost,
        orderNumber: `ORD-C${100 + i}`, notes: 'Demo component',
      },
    }));
  }
  const componentAssign: [number, number, number][] = [[0, 14, 1], [1, 15, 2], [2, 20, 1], [0, 16, 1]];
  for (const [compIdx, assetIdx, qty] of componentAssign) {
    await prisma.componentAsset.create({ data: { componentId: components[compIdx].id, assetId: assets[assetIdx].id, qty } });
  }

  // Consumables
  const consumableSpecs = [
    { name: 'HP CF258A Toner Cartridge', qty: 14, min: 4, cost: 145 },
    { name: 'A4 Paper Ream 80gsm', qty: 40, min: 10, cost: 6 },
    { name: 'Thermal Printer Roll', qty: 0, min: 5, cost: 3 },
    { name: 'CAT6 Ethernet Cable 305m Box', qty: 3, min: 2, cost: 89 },
    { name: 'Screen Cleaning Kit', qty: 2, min: 5, cost: 9 },
  ];
  const consumables = [];
  for (let i = 0; i < consumableSpecs.length; i++) {
    const s = consumableSpecs[i];
    consumables.push(await prisma.consumable.create({
      data: {
        name: s.name, categoryId: categories.printing.id, manufacturerId: i === 0 ? hp.id : null,
        locationId: locations[0].id, modelNumber: `CON-${100 + i}`, itemNo: `ITEM-${200 + i}`,
        qty: s.qty, minQty: s.min, purchaseCost: s.cost, orderNumber: `ORD-K${100 + i}`, notes: 'Demo consumable',
      },
    }));
  }
  await prisma.consumableAssignment.createMany({
    data: [
      { consumableId: consumables[0].id, assignedToId: users[4].id, qty: 2, note: 'For Sales printer', createdById: admin.id },
      { consumableId: consumables[1].id, assignedToId: users[8].id, qty: 5, note: 'Office restock', createdById: admin.id },
      { consumableId: consumables[3].id, assignedToId: users[5].id, qty: 1, note: 'Branch cabling', createdById: admin.id },
    ],
  });

  // Kits
  const kit1 = await prisma.kit.create({ data: { name: 'New Employee Starter Kit', notes: 'Laptop + mouse + backpack for new joiners' } });
  const kit2 = await prisma.kit.create({ data: { name: 'Field Technician Kit', notes: 'Tablet + tools for field visits' } });
  await prisma.kitModel.createMany({ data: [{ kitId: kit1.id, modelId: models[1].id, qty: 1 }, { kitId: kit2.id, modelId: models[9].id, qty: 1 }] });
  await prisma.kitAccessory.createMany({ data: [{ kitId: kit1.id, accessoryId: accessories[0].id, qty: 1 }, { kitId: kit1.id, accessoryId: accessories[3].id, qty: 1 }, { kitId: kit2.id, accessoryId: accessories[5].id, qty: 1 }] });
  await prisma.kitLicense.createMany({ data: [{ kitId: kit1.id, licenseId: licenses[0].id, qty: 1 }] });
  await prisma.kitConsumable.createMany({ data: [{ kitId: kit2.id, consumableId: consumables[4].id, qty: 1 }] });

  // Maintenances
  await prisma.maintenance.createMany({
    data: [
      { assetId: assets[20].id, title: 'Screen flicker repair', typeId: maintenanceTypes[0].id, startDate: d('2025-10-05'), completionDate: d('2025-10-09'), cost: 180, supplierId: suppliers[0].id, notes: 'Panel replaced under warranty', createdById: admin.id },
      { assetId: assets[14].id, title: 'SSD upgrade to 1TB', typeId: maintenanceTypes[1].id, startDate: d('2025-09-12'), completionDate: d('2025-09-12'), cost: 119, notes: 'Installed Samsung 970 EVO', createdById: admin.id },
      { assetId: assets[33].id, title: 'Switch firmware update', typeId: maintenanceTypes[4].id, startDate: d('2025-11-28'), completionDate: null, cost: null, notes: 'Scheduled during maintenance window', createdById: admin.id },
      { assetId: assets[5].id, title: 'Annual inspection', typeId: maintenanceTypes[3].id, startDate: d('2025-08-20'), completionDate: d('2025-08-21'), cost: 25, createdById: admin.id },
      // Recurring demo: a completed quarterly maintenance + its auto-scheduled next occurrence
      { assetId: assets[16].id, title: 'Quarterly preventive maintenance', typeId: maintenanceTypes[2].id, startDate: daysFromNow(-40), completionDate: daysFromNow(-10), cost: 40, repeat: 'quarterly', notes: 'Demo recurring maintenance (quarterly)', createdById: admin.id },
      { assetId: assets[16].id, title: 'Quarterly preventive maintenance', typeId: maintenanceTypes[2].id, startDate: daysFromNow(80), completionDate: null, cost: 40, repeat: 'quarterly', notes: 'Recurring (quarterly) — scheduled automatically after the previous occurrence was completed.', createdById: admin.id },
    ],
  });

  // Pending acceptance: check out a laptops-category asset to a user, acceptance left pending
  const pendingAsset = assets[8]; // first "ready" laptop (requireAcceptance category)
  await prisma.asset.update({
    where: { id: pendingAsset.id },
    data: { statusId: deployed.id, assignedToId: users[12].id, checkoutToType: 'user', lastCheckoutAt: new Date(), expectedCheckin: daysFromNow(30) },
  });
  await prisma.checkoutAcceptance.create({ data: { assetId: pendingAsset.id, assignedToId: users[12].id } });
  // One accepted acceptance (history)
  await prisma.checkoutAcceptance.create({
    data: { assetId: assets[0].id, assignedToId: users[1].id, acceptedAt: d('2025-11-20'), signatureName: users[1].name },
  });

  // Pending asset request
  await prisma.assetRequest.create({
    data: { requestedById: users[10].id, itemType: 'model', itemId: models[7].id, itemName: models[7].name, qty: 1, status: 'pending', note: 'Need a phone for client visits' },
  });
  await prisma.assetRequest.create({
    data: { requestedById: users[4].id, itemType: 'accessory', itemId: accessories[1].id, itemName: accessories[1].name, qty: 1, status: 'fulfilled' },
  });

  // Action log — alive Recent Activity
  const logs: { actionType: string; itemType: string; itemId: number; itemLabel: string; targetLabel?: string; note?: string; userId: number; when: Date }[] = [];
  assets.slice(0, 10).forEach((a) => logs.push({ actionType: 'create', itemType: 'Asset', itemId: a.id, itemLabel: `${a.name} (${a.assetTag})`, userId: admin.id, when: d('2025-11-01') }));
  assets.filter((a) => a.assignedToId).slice(0, 8).forEach((a) => logs.push({ actionType: 'checkout', itemType: 'Asset', itemId: a.id, itemLabel: `${a.name} (${a.assetTag})`, targetLabel: users.find((u) => u.id === a.assignedToId)?.name, userId: admin.id, when: d('2025-11-20') }));
  logs.push({ actionType: 'checkin', itemType: 'Asset', itemId: assets[10].id, itemLabel: `${assets[10].name} (${assets[10].assetTag})`, userId: users[1].id, when: d('2025-12-01') });
  logs.push({ actionType: 'audit', itemType: 'Asset', itemId: assets[0].id, itemLabel: `${assets[0].name} (${assets[0].assetTag})`, note: 'Verified at Dhaka HQ', userId: admin.id, when: d('2025-06-15') });
  logs.push({ actionType: 'checkout', itemType: 'Accessory', itemId: accessories[0].id, itemLabel: accessories[0].name, targetLabel: users[1].name, userId: admin.id, when: d('2025-11-22') });
  logs.push({ actionType: 'create', itemType: 'License', itemId: licenses[0].id, itemLabel: licenses[0].name, userId: admin.id, when: d('2025-01-05') });
  logs.push({ actionType: 'accept', itemType: 'Asset', itemId: assets[0].id, itemLabel: `${assets[0].name} (${assets[0].assetTag})`, userId: users[1].id, when: d('2025-11-20') });
  logs.push({ actionType: 'checkout', itemType: 'Asset', itemId: pendingAsset.id, itemLabel: `${pendingAsset.name} (${pendingAsset.assetTag})`, targetLabel: users[12].name, userId: admin.id, when: new Date() });
  for (const l of logs) {
    const { when, ...rest } = l;
    await prisma.actionLog.create({ data: { ...rest, createdAt: when } });
  }

  // Demo uploaded files (stored in DB, served via /api/files/[id])
  const png1x1 = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  );
  const imgFile = await prisma.uploadedFile.create({
    data: { filename: 'asset-photo.png', mimeType: 'image/png', size: png1x1.length, data: png1x1, assetId: assets[0].id, uploadedById: admin.id },
  });
  await prisma.asset.update({ where: { id: assets[0].id }, data: { imageUrl: `/api/files/${imgFile.id}` } });
  const noteText = Buffer.from(`Warranty certificate for ${assets[0].name} (${assets[0].assetTag})\nCovered under standard vendor warranty.\n`, 'utf8');
  await prisma.uploadedFile.create({
    data: { filename: 'warranty-certificate.txt', mimeType: 'text/plain', size: noteText.length, data: noteText, assetId: assets[0].id, uploadedById: admin.id },
  });

  // Default label template (the label engine falls back to legacy settings when none is active).
  await prisma.labelTemplate.create({
    data: {
      name: 'Default 2x1 (89x57mm)', widthMm: 89, heightMm: 57, isActive: true,
      titleTemplate: '{COMPANY}',
      fields: ['name', 'model', 'serial', 'tag', 'company'],
      showQr: true, showBarcode: true, logoChoice: 'site',
    },
  });

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
