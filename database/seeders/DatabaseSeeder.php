<?php

namespace Database\Seeders;

use App\Models\Accessory;
use App\Models\ActionLog;
use App\Models\AppSetting;
use App\Models\CustomField;
use App\Models\Fieldset;
use App\Models\Group;
use App\Models\Kit;
use App\Models\MaintenanceType;
use App\Models\Asset;
use App\Models\AssetModel;
use App\Models\Category;
use App\Models\Company;
use App\Models\Component;
use App\Models\Consumable;
use App\Models\Department;
use App\Models\Depreciation;
use App\Models\License;
use App\Models\Location;
use App\Models\Maintenance;
use App\Models\Manufacturer;
use App\Models\Role;
use App\Models\StatusLabel;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // ---------- Roles ----------
        $superAdmin = Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin', 'description' => 'Full access to everything']);
        $adminRole = Role::firstOrCreate(['slug' => 'admin'], ['name' => 'Admin', 'description' => 'Can manage assets, licenses and people']);
        $userRole = Role::firstOrCreate(['slug' => 'user'], ['name' => 'User', 'description' => 'Regular employee']);

        // ---------- Companies / Locations / Departments ----------
        $company = Company::firstOrCreate(['name' => 'erpGEN Ltd.']);
        $hq = Location::firstOrCreate(['name' => 'Head Office — Dhaka'], ['address' => 'Level 5, Multiplan Center, New Elephant Road', 'city' => 'Dhaka', 'country' => 'Bangladesh']);
        $ctg = Location::firstOrCreate(['name' => 'Chattogram Branch'], ['address' => 'GEC Circle', 'city' => 'Chattogram', 'country' => 'Bangladesh']);
        $store = Location::firstOrCreate(['name' => 'IT Store Room'], ['address' => 'Head Office, Room 102', 'city' => 'Dhaka', 'country' => 'Bangladesh']);

        $deptIt = Department::firstOrCreate(['name' => 'IT'], ['location_id' => $hq->id]);
        $deptSales = Department::firstOrCreate(['name' => 'Sales'], ['location_id' => $hq->id]);
        $deptOps = Department::firstOrCreate(['name' => 'Operations'], ['location_id' => $ctg->id]);
        $deptFinance = Department::firstOrCreate(['name' => 'Finance'], ['location_id' => $hq->id]);

        // ---------- Users / People ----------
        $admin = User::updateOrCreate(['email' => 'admin@erpgen.local'], [
            'name' => 'System Admin', 'username' => 'admin', 'password' => Hash::make('password'),
            'job_title' => 'IT Administrator', 'employee_num' => 'EMP-001', 'phone' => '+8801700000001',
            'role_id' => $superAdmin->id, 'department_id' => $deptIt->id, 'location_id' => $hq->id,
            'company_id' => $company->id, 'activated' => true, 'email_verified_at' => now(),
        ]);
        $jane = User::updateOrCreate(['email' => 'jane@erpgen.local'], [
            'name' => 'Jane Rahman', 'username' => 'jane', 'password' => Hash::make('password'),
            'job_title' => 'Sales Manager', 'employee_num' => 'EMP-002', 'phone' => '+8801700000002',
            'role_id' => $adminRole->id, 'department_id' => $deptSales->id, 'location_id' => $hq->id,
            'company_id' => $company->id, 'activated' => true, 'email_verified_at' => now(),
        ]);
        $john = User::updateOrCreate(['email' => 'john@erpgen.local'], [
            'name' => 'John Karim', 'username' => 'john', 'password' => Hash::make('password'),
            'job_title' => 'Support Engineer', 'employee_num' => 'EMP-003', 'phone' => '+8801700000003',
            'role_id' => $userRole->id, 'department_id' => $deptIt->id, 'location_id' => $hq->id,
            'company_id' => $company->id, 'activated' => true, 'email_verified_at' => now(),
        ]);
        $sara = User::updateOrCreate(['email' => 'sara@erpgen.local'], [
            'name' => 'Sara Ahmed', 'username' => 'sara', 'password' => Hash::make('password'),
            'job_title' => 'Accountant', 'employee_num' => 'EMP-004', 'phone' => '+8801700000004',
            'role_id' => $userRole->id, 'department_id' => $deptFinance->id, 'location_id' => $hq->id,
            'company_id' => $company->id, 'activated' => true, 'email_verified_at' => now(),
        ]);
        $mike = User::updateOrCreate(['email' => 'mike@erpgen.local'], [
            'name' => 'Mike Hasan', 'username' => 'mike', 'password' => Hash::make('password'),
            'job_title' => 'Branch Coordinator', 'employee_num' => 'EMP-005', 'phone' => '+8801700000005',
            'role_id' => $userRole->id, 'department_id' => $deptOps->id, 'location_id' => $ctg->id,
            'company_id' => $company->id, 'activated' => true, 'email_verified_at' => now(),
        ]);
        $deptIt->update(['manager_id' => $admin->id]);
        $deptSales->update(['manager_id' => $jane->id]);

        // ---------- Status labels ----------
        $rtd = StatusLabel::firstOrCreate(['name' => 'Ready to Deploy'], ['type' => 'deployable', 'color' => '#00a65a']);
        $pending = StatusLabel::firstOrCreate(['name' => 'Pending'], ['type' => 'pending', 'color' => '#f39c12']);
        $archivedStatus = StatusLabel::firstOrCreate(['name' => 'Archived'], ['type' => 'archived', 'color' => '#605ca8']);
        $deployedStatus = StatusLabel::firstOrCreate(['name' => 'Deployed'], ['type' => 'undeployable', 'color' => '#3c8dbc']);
        $brokenStatus = StatusLabel::firstOrCreate(['name' => 'Broken - Not Fixable'], ['type' => 'undeployable', 'color' => '#dd4b39']);

        // ---------- Categories ----------
        $catNames = [
            'asset' => ['Laptops', 'Desktops', 'Monitors', 'Phones', 'Tablets', 'Printers', 'Networking', 'Servers'],
            'license' => ['Software', 'Operating Systems', 'Productivity'],
            'accessory' => ['Mice', 'Keyboards', 'Headsets', 'Docking Stations', 'Cables'],
            'component' => ['RAM', 'Hard Drives', 'SSDs', 'Graphics Cards', 'Batteries'],
            'consumable' => ['Printer Paper', 'Toner', 'Ink', 'Cleaning Supplies'],
        ];
        $cats = [];
        foreach ($catNames as $type => $names) {
            foreach ($names as $name) {
                $cats[$type][$name] = Category::firstOrCreate(['name' => $name, 'type' => $type]);
            }
        }

        // ---------- Manufacturers ----------
        $manufacturers = [];
        foreach (['Apple', 'Dell', 'HP', 'Lenovo', 'Microsoft', 'Adobe', 'Logitech', 'Crucial', 'Samsung', 'Canon', 'Brother', 'Anker', 'Cisco'] as $name) {
            $manufacturers[$name] = Manufacturer::firstOrCreate(['name' => $name]);
        }

        // ---------- Suppliers ----------
        $suppliers = [];
        foreach (['TechWorld BD', 'Global IT Supplies', 'Dhaka Computers'] as $name) {
            $suppliers[$name] = Supplier::firstOrCreate(['name' => $name], ['country' => 'Bangladesh']);
        }

        // ---------- Depreciations ----------
        $dep36 = Depreciation::firstOrCreate(['name' => 'Computers — 3 years'], ['months' => 36]);
        $dep60 = Depreciation::firstOrCreate(['name' => 'Office Equipment — 5 years'], ['months' => 60]);
        $dep24 = Depreciation::firstOrCreate(['name' => 'Phones — 2 years'], ['months' => 24]);

        // ---------- Asset models ----------
        $modelDefs = [
            ['MacBook Pro 14"', 'MBP14-M3', 'Laptops', 'Apple', $dep36],
            ['MacBook Air 13"', 'MBA13-M2', 'Laptops', 'Apple', $dep36],
            ['Latitude 5540', 'LAT5540', 'Laptops', 'Dell', $dep36],
            ['ThinkPad T14', 'T14-G4', 'Laptops', 'Lenovo', $dep36],
            ['OptiPlex 7010', 'OPT7010', 'Desktops', 'Dell', $dep36],
            ['EliteDesk 800 G9', 'ED800G9', 'Desktops', 'HP', $dep36],
            ['UltraSharp 27 Monitor', 'U2723QE', 'Monitors', 'Dell', $dep60],
            ['ProDisplay 24 Monitor', 'P2422H', 'Monitors', 'Dell', $dep60],
            ['iPhone 15', 'IP15-128', 'Phones', 'Apple', $dep24],
            ['Galaxy S24', 'GS24-256', 'Phones', 'Samsung', $dep24],
            ['iPad 10th Gen', 'IPAD10', 'Tablets', 'Apple', $dep36],
            ['LaserJet Pro M404', 'LJM404', 'Printers', 'HP', $dep60],
            ['HL-L2370DW Printer', 'HLL2370', 'Printers', 'Brother', $dep60],
            ['Catalyst 9200 Switch', 'C9200-24P', 'Networking', 'Cisco', $dep60],
            ['PowerEdge R750 Server', 'R750', 'Servers', 'Dell', $dep60],
        ];
        $models = [];
        foreach ($modelDefs as [$name, $number, $cat, $mfr, $dep]) {
            $models[$name] = AssetModel::firstOrCreate(['name' => $name], [
                'model_number' => $number,
                'category_id' => $cats['asset'][$cat]->id,
                'manufacturer_id' => $manufacturers[$mfr]->id,
                'depreciation_id' => $dep->id,
            ]);
        }

        // ---------- Assets ----------
        // [model, name, status, assignee (user|null), purchase date, cost]
        $assetDefs = [
            ['MacBook Pro 14"', 'Jane\'s MacBook Pro', $deployedStatus, $jane, '2024-03-12', 1999],
            ['MacBook Pro 14"', 'Spare MacBook Pro', $rtd, null, '2024-06-01', 1999],
            ['MacBook Air 13"', 'John\'s MacBook Air', $deployedStatus, $john, '2024-02-20', 1199],
            ['Latitude 5540', 'Sara\'s Latitude', $deployedStatus, $sara, '2023-11-05', 1050],
            ['Latitude 5540', 'Latitude — Store', $rtd, null, '2024-01-15', 1050],
            ['ThinkPad T14', 'Mike\'s ThinkPad', $deployedStatus, $mike, '2024-04-18', 1150],
            ['ThinkPad T14', 'ThinkPad — Pending Setup', $pending, null, '2025-09-02', 1150],
            ['OptiPlex 7010', 'Reception Desktop', $deployedStatus, $jane, '2023-08-22', 780],
            ['OptiPlex 7010', 'Desktop — Store', $rtd, null, '2024-05-30', 780],
            ['EliteDesk 800 G9', 'Finance Desktop', $deployedStatus, $sara, '2023-10-11', 890],
            ['UltraSharp 27 Monitor', 'Jane\'s Monitor', $deployedStatus, $jane, '2024-03-12', 620],
            ['UltraSharp 27 Monitor', 'Monitor — Store', $rtd, null, '2024-07-19', 620],
            ['ProDisplay 24 Monitor', 'John\'s Monitor', $deployedStatus, $john, '2024-02-20', 310],
            ['ProDisplay 24 Monitor', 'Damaged Monitor', $brokenStatus, null, '2022-06-14', 310],
            ['iPhone 15', 'Jane\'s iPhone', $deployedStatus, $jane, '2024-05-05', 899],
            ['iPhone 15', 'iPhone — Store', $rtd, null, '2025-01-10', 899],
            ['Galaxy S24', 'Mike\'s Galaxy', $deployedStatus, $mike, '2024-08-25', 849],
            ['iPad 10th Gen', 'Meeting Room iPad', $deployedStatus, $john, '2024-09-15', 449],
            ['iPad 10th Gen', 'Retired iPad', $archivedStatus, null, '2021-04-01', 449],
            ['LaserJet Pro M404', 'Office LaserJet', $deployedStatus, null, '2023-05-17', 329],
            ['HL-L2370DW Printer', 'Branch Printer', $deployedStatus, $mike, '2024-10-08', 179],
            ['HL-L2370DW Printer', 'Printer — Pending Repair', $pending, null, '2023-12-01', 179],
            ['Catalyst 9200 Switch', 'Core Switch', $deployedStatus, null, '2023-03-27', 2400],
            ['PowerEdge R750 Server', 'Main Server', $deployedStatus, null, '2023-01-19', 5600],
            ['PowerEdge R750 Server', 'Backup Server', $rtd, null, '2024-11-11', 5600],
        ];
        $assets = [];
        $i = 0;
        foreach ($assetDefs as [$modelName, $name, $status, $assignee, $date, $cost]) {
            $i++;
            $tag = str_pad((string) $i, 6, '0', STR_PAD_LEFT);
            $asset = Asset::updateOrCreate(['asset_tag' => $tag], [
                'name' => $name,
                'serial' => 'SN'.strtoupper(substr(md5($tag), 0, 10)),
                'model_id' => $models[$modelName]->id,
                'status_id' => $status->id,
                'company_id' => $company->id,
                'supplier_id' => $suppliers['TechWorld BD']->id,
                'location_id' => $store->id,
                'purchase_date' => $date,
                'purchase_cost' => $cost,
                'order_number' => 'PO-2024-'.(1000 + $i),
                'warranty_months' => 24,
                'assigned_type' => $assignee ? 'user' : null,
                'assigned_to' => $assignee?->id,
                'checkout_counter' => $assignee ? 1 : 0,
                'last_checkout' => $assignee ? now()->subDays(30) : null,
                'archived' => $status->type === 'archived',
            ]);
            $assets[] = $asset;
        }

        // ---------- Licenses ----------
        $licenseDefs = [
            ['Microsoft Office 365', 'Microsoft', 'Productivity', 25, '2024-01-01', 1499, '2027-01-01', [$jane, $john, $sara]],
            ['Windows 11 Pro', 'Microsoft', 'Operating Systems', 40, '2023-06-15', 3200, null, [$john]],
            ['Adobe Creative Cloud', 'Adobe', 'Software', 10, '2024-04-01', 2400, '2026-04-01', [$jane]],
            ['Windows Server 2022', 'Microsoft', 'Operating Systems', 5, '2023-02-01', 2800, null, []],
        ];
        foreach ($licenseDefs as [$name, $mfr, $cat, $seats, $date, $cost, $expires, $assignees]) {
            $license = License::updateOrCreate(['name' => $name], [
                'product_key' => strtoupper(substr(md5($name), 0, 5)).'-'.strtoupper(substr(md5($name.'x'), 0, 5)).'-'.strtoupper(substr(md5($name.'y'), 0, 5)),
                'seats' => $seats,
                'manufacturer_id' => $manufacturers[$mfr]->id,
                'supplier_id' => $suppliers['Global IT Supplies']->id,
                'category_id' => $cats['license'][$cat]->id,
                'company_id' => $company->id,
                'purchase_date' => $date,
                'purchase_cost' => $cost,
                'expiration_date' => $expires,
                'licensed_to_name' => $company->name,
                'reassignable' => true,
            ]);
            $license->syncSeats();
            foreach ($assignees as $assignee) {
                $seat = $license->licenseSeats()->whereNull('assigned_to')->whereNull('asset_id')->first();
                $seat?->update(['assigned_to' => $assignee->id]);
            }
        }
        // One license seat checked out to an asset
        $serverLicense = License::where('name', 'Windows Server 2022')->first();
        $serverSeat = $serverLicense?->licenseSeats()->whereNull('assigned_to')->whereNull('asset_id')->first();
        $serverSeat?->update(['asset_id' => $assets[22]->id]);

        // ---------- Accessories ----------
        $accessoryDefs = [
            ['Wireless Mouse', 'Mice', 'Logitech', 20, 2, 25],
            ['Mechanical Keyboard', 'Keyboards', 'Logitech', 12, 2, 79],
            ['USB-C Docking Station', 'Docking Stations', 'Dell', 8, 1, 189],
            ['Noise-Cancelling Headset', 'Headsets', 'Logitech', 10, 2, 99],
            ['USB-C Cable 1m', 'Cables', 'Anker', 50, 10, 12],
        ];
        $accessories = [];
        foreach ($accessoryDefs as [$name, $cat, $mfr, $qty, $min, $cost]) {
            $accessories[$name] = Accessory::updateOrCreate(['name' => $name], [
                'category_id' => $cats['accessory'][$cat]->id,
                'manufacturer_id' => $manufacturers[$mfr]->id,
                'supplier_id' => $suppliers['TechWorld BD']->id,
                'location_id' => $store->id,
                'company_id' => $company->id,
                'qty' => $qty, 'min_amt' => $min,
                'purchase_date' => '2024-03-01', 'purchase_cost' => $cost,
            ]);
        }
        $accessories['Wireless Mouse']->checkouts()->create(['assigned_to' => $jane->id, 'created_by' => $admin->id, 'note' => 'With laptop kit']);
        $accessories['USB-C Docking Station']->checkouts()->create(['assigned_to' => $john->id, 'created_by' => $admin->id]);

        // ---------- Components ----------
        $componentDefs = [
            ['16GB DDR4 RAM', 'RAM', 'Crucial', 15, 3, 45],
            ['512GB NVMe SSD', 'SSDs', 'Samsung', 10, 2, 89],
            ['1TB SATA Hard Drive', 'Hard Drives', 'Samsung', 6, 1, 59],
            ['Laptop Battery — Latitude', 'Batteries', 'Dell', 4, 1, 69],
        ];
        foreach ($componentDefs as [$name, $cat, $mfr, $qty, $min, $cost]) {
            $component = Component::updateOrCreate(['name' => $name], [
                'category_id' => $cats['component'][$cat]->id,
                'location_id' => $store->id,
                'company_id' => $company->id,
                'qty' => $qty, 'min_amt' => $min, 'purchase_cost' => $cost,
                'purchase_date' => '2024-05-01',
            ]);
            if ($name === '16GB DDR4 RAM') {
                $component->assets()->syncWithoutDetaching([$assets[3]->id => ['assigned_qty' => 2, 'created_by' => $admin->id]]);
            }
            if ($name === '512GB NVMe SSD') {
                $component->assets()->syncWithoutDetaching([$assets[7]->id => ['assigned_qty' => 1, 'created_by' => $admin->id]]);
            }
        }

        // ---------- Consumables ----------
        $consumableDefs = [
            ['A4 Printer Paper (Ream)', 'Printer Paper', 'HP', 40, 10, 6],
            ['Black Toner Cartridge', 'Toner', 'Brother', 8, 2, 85],
            ['Colour Ink Cartridge Set', 'Ink', 'Canon', 5, 5, 45],
            ['Screen Cleaning Kit', 'Cleaning Supplies', 'Anker', 15, 3, 9],
        ];
        foreach ($consumableDefs as [$name, $cat, $mfr, $qty, $min, $cost]) {
            $consumable = Consumable::updateOrCreate(['name' => $name], [
                'category_id' => $cats['consumable'][$cat]->id,
                'manufacturer_id' => $manufacturers[$mfr]->id,
                'location_id' => $store->id,
                'company_id' => $company->id,
                'qty' => $qty, 'min_amt' => $min, 'purchase_cost' => $cost,
                'purchase_date' => '2025-01-05',
            ]);
            if ($name === 'Black Toner Cartridge') {
                $consumable->assignments()->create(['assigned_to' => $mike->id, 'created_by' => $admin->id, 'note' => 'For branch printer']);
            }
        }

        // ---------- Maintenances ----------
        Maintenance::firstOrCreate(['title' => 'Annual service — LaserJet'], [
            'asset_id' => $assets[19]->id, 'type' => 'Maintenance', 'supplier_id' => $suppliers['Dhaka Computers']->id,
            'start_date' => '2025-06-01', 'completion_date' => '2025-06-03', 'cost' => 120, 'user_id' => $admin->id,
        ]);
        Maintenance::firstOrCreate(['title' => 'Screen replacement — Damaged Monitor'], [
            'asset_id' => $assets[13]->id, 'type' => 'Repair', 'supplier_id' => $suppliers['Dhaka Computers']->id,
            'start_date' => '2025-11-20', 'completion_date' => null, 'cost' => 210, 'user_id' => $admin->id,
            'notes' => 'Panel cracked; awaiting quote approval.',
        ]);
        Maintenance::firstOrCreate(['title' => 'RAM upgrade — Sara\'s Latitude'], [
            'asset_id' => $assets[3]->id, 'type' => 'Upgrade',
            'start_date' => '2025-08-14', 'completion_date' => '2025-08-14', 'cost' => 90, 'user_id' => $john->id,
        ]);
        Maintenance::firstOrCreate(['title' => 'Server firmware update'], [
            'asset_id' => $assets[22]->id, 'type' => 'Software Support',
            'start_date' => '2025-12-01', 'completion_date' => null, 'cost' => null, 'user_id' => $admin->id,
        ]);

        // ---------- Activity log (dashboard feed) ----------
        if (ActionLog::count() === 0) {
            $entries = [
                ['checkout', 'asset', $assets[0], $jane, 'user', now()->subHours(2)],
                ['checkout', 'asset', $assets[2], $john, 'user', now()->subHours(5)],
                ['create', 'asset', $assets[24], null, null, now()->subDay()],
                ['checkout', 'license', License::where('name', 'Microsoft Office 365')->first(), $sara, 'user', now()->subDays(1)],
                ['checkin', 'asset', $assets[4], $john, 'user', now()->subDays(2)],
                ['checkout', 'accessory', $accessories['Wireless Mouse'], $jane, 'user', now()->subDays(2)],
                ['create', 'maintenance', Maintenance::first(), $assets[19], 'asset', now()->subDays(3)],
                ['checkout', 'consumable', Consumable::where('name', 'Black Toner Cartridge')->first(), $mike, 'user', now()->subDays(3)],
                ['update', 'asset', $assets[10], null, null, now()->subDays(4)],
                ['create', 'user', $mike, null, null, now()->subDays(5)],
            ];
            foreach ($entries as [$action, $type, $item, $target, $targetType, $when]) {
                $log = ActionLog::record($action, $type, $item, $target, $targetType);
                $log->update(['user_id' => $admin->id, 'created_at' => $when, 'updated_at' => $when]);
            }
        }

        // ---------- App settings defaults ----------
        foreach (\App\Support\Settings::defaults() as $key => $value) {
            AppSetting::firstOrCreate(['key' => $key], ['value' => $value]);
        }

        // ---------- Permission groups ----------
        $adminsGroup = Group::firstOrCreate(['name' => 'Administrators'], ['permissions' => ['*']]);
        $adminsGroup->users()->syncWithoutDetaching([$admin->id, $jane->id]);
        Group::firstOrCreate(['name' => 'Asset Managers'], ['permissions' => [
            'assets.view', 'assets.create', 'assets.edit', 'assets.checkout',
            'licenses.view', 'licenses.checkout', 'accessories.view', 'accessories.checkout',
            'components.view', 'consumables.view', 'consumables.checkout', 'people.view',
            'kits.view', 'kits.checkout',
        ]]);
        Group::firstOrCreate(['name' => 'Employees'], ['permissions' => []]);

        // ---------- Custom fieldset + fields ----------
        $fieldset = Fieldset::firstOrCreate(['name' => 'Computer Details'], ['notes' => 'Hardware details for computers']);
        $osField = CustomField::firstOrCreate(['name' => 'Operating System', 'fieldset_id' => $fieldset->id], [
            'element' => 'text', 'help_text' => 'e.g. Windows 11 Pro, macOS Sonoma',
        ]);
        $cpuField = CustomField::firstOrCreate(['name' => 'CPU', 'fieldset_id' => $fieldset->id], ['element' => 'text']);
        $ramField = CustomField::firstOrCreate(['name' => 'RAM Size', 'fieldset_id' => $fieldset->id], [
            'element' => 'select', 'format' => '8 GB,16 GB,32 GB,64 GB',
        ]);
        foreach (['MacBook Pro 14"', 'MacBook Air 13"', 'Latitude 5540', 'ThinkPad T14', 'OptiPlex 7010', 'EliteDesk 800 G9'] as $modelName) {
            $models[$modelName]->update(['fieldset_id' => $fieldset->id]);
        }
        $osValues = ['MacBook Pro 14"' => 'macOS Sonoma', 'MacBook Air 13"' => 'macOS Ventura', 'Latitude 5540' => 'Windows 11 Pro', 'ThinkPad T14' => 'Windows 11 Pro', 'OptiPlex 7010' => 'Windows 11 Pro', 'EliteDesk 800 G9' => 'Windows 10 Pro'];
        foreach ($assets as $asset) {
            $modelName = $asset->model?->name;
            if ($modelName && isset($osValues[$modelName])) {
                $asset->customFieldValues()->updateOrCreate(['custom_field_id' => $osField->id], ['value' => $osValues[$modelName]]);
                $asset->customFieldValues()->updateOrCreate(['custom_field_id' => $ramField->id], ['value' => '16 GB']);
            }
        }

        // ---------- Acceptance: Laptops require acceptance ----------
        $cats['asset']['Laptops']->update([
            'require_acceptance' => true,
            'eula_text' => "I acknowledge receipt of this laptop and agree to:\n- Use it for work purposes and keep it secure\n- Report loss or damage immediately\n- Return it when requested or when leaving the company",
        ]);

        // ---------- Requestable items ----------
        $models['MacBook Air 13"']->update(['requestable' => true]);
        $models['iPhone 15']->update(['requestable' => true]);
        $accessories['Wireless Mouse']->update(['requestable' => true]);
        $accessories['Noise-Cancelling Headset']->update(['requestable' => true]);

        // ---------- Audit dates on a few assets ----------
        $assets[0]->update(['last_audit_date' => now()->subMonths(11), 'next_audit_date' => now()->addDays(12)]);
        $assets[7]->update(['last_audit_date' => now()->subMonths(13), 'next_audit_date' => now()->subDays(3)]);
        $assets[22]->update(['next_audit_date' => now()->addDays(25)]);

        // ---------- Maintenance types link ----------
        foreach (Maintenance::all() as $m) {
            if (! $m->maintenance_type_id) {
                $m->update(['maintenance_type_id' => MaintenanceType::firstOrCreate(['name' => $m->type])->id]);
            }
        }

        // ---------- Predefined kits ----------
        $starterKit = Kit::firstOrCreate(['name' => 'New Employee Starter Kit'], [
            'category_id' => $cats['asset']['Laptops']->id,
            'notes' => 'Laptop + Office 365 seat + mouse for new joiners.',
        ]);
        if ($starterKit->items()->count() === 0) {
            $starterKit->items()->createMany([
                ['item_type' => 'model', 'item_id' => $models['MacBook Air 13"']->id, 'qty' => 1],
                ['item_type' => 'license', 'item_id' => License::where('name', 'Microsoft Office 365')->value('id'), 'qty' => 1],
                ['item_type' => 'accessory', 'item_id' => $accessories['Wireless Mouse']->id, 'qty' => 1],
            ]);
        }
        $deskKit = Kit::firstOrCreate(['name' => 'Office Desk Kit'], [
            'category_id' => $cats['asset']['Desktops']->id,
            'notes' => 'Desktop + monitor peripherals for a new desk.',
        ]);
        if ($deskKit->items()->count() === 0) {
            $deskKit->items()->createMany([
                ['item_type' => 'model', 'item_id' => $models['OptiPlex 7010']->id, 'qty' => 1],
                ['item_type' => 'accessory', 'item_id' => $accessories['Mechanical Keyboard']->id, 'qty' => 1],
                ['item_type' => 'accessory', 'item_id' => $accessories['Wireless Mouse']->id, 'qty' => 1],
                ['item_type' => 'consumable', 'item_id' => Consumable::where('name', 'Screen Cleaning Kit')->value('id'), 'qty' => 1],
            ]);
        }
    }
}
