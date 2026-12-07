<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Support\Settings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminController extends Controller
{
    public function index(): View
    {
        return view('admin.index');
    }

    /** Generic settings section page: $section maps to a field definition set. */
    public function section(string $section): View
    {
        $sections = $this->sections();
        abort_unless(isset($sections[$section]), 404);

        return view('admin.section', [
            'section' => $section,
            'cfg' => $sections[$section],
            'values' => collect($sections[$section]['fields'])->mapWithKeys(
                fn ($field, $key) => [$key => Settings::get($key, $field['default'] ?? null)]
            ),
        ]);
    }

    public function updateSection(Request $request, string $section): RedirectResponse
    {
        $sections = $this->sections();
        abort_unless(isset($sections[$section]), 404);
        $cfg = $sections[$section];

        foreach ($cfg['fields'] as $key => $field) {
            if (($field['type'] ?? 'text') === 'file') {
                if ($request->hasFile($key)) {
                    $path = $request->file($key)->store('branding', 'public');
                    Settings::set($key, $path);
                }

                continue;
            }
            if (($field['type'] ?? 'text') === 'checkbox') {
                Settings::set($key, $request->boolean($key) ? '1' : '0');

                continue;
            }
            if ($request->has($key)) {
                Settings::set($key, $request->input($key));
            }
        }
        ActionLog::record('update', 'settings', $cfg['title']);

        return back()->with('success', $cfg['title'].' saved.');
    }

    /** Download a JSON backup of all main tables. */
    public function backup(): StreamedResponse
    {
        $tables = [
            'users', 'roles', 'groups', 'status_labels', 'categories', 'manufacturers', 'suppliers',
            'locations', 'companies', 'departments', 'depreciations', 'asset_models', 'assets',
            'licenses', 'license_seats', 'accessories', 'accessory_checkouts', 'components',
            'component_assets', 'consumables', 'consumable_assignments', 'maintenances',
            'maintenance_types', 'fieldsets', 'custom_fields', 'custom_field_values',
            'kits', 'kit_items', 'asset_acceptances', 'item_requests', 'action_logs', 'app_settings',
        ];
        $data = ['exported_at' => now()->toIso8601String(), 'tables' => []];
        foreach ($tables as $table) {
            if (Schema::hasTable($table)) {
                $rows = DB::table($table)->get();
                if ($table === 'users') {
                    $rows = $rows->map(function ($u) {
                        unset($u->password, $u->remember_token);

                        return $u;
                    });
                }
                $data['tables'][$table] = $rows;
            }
        }
        ActionLog::record('backup', 'settings', 'Database backup downloaded');

        return response()->streamDownload(function () use ($data) {
            echo json_encode($data, JSON_PRETTY_PRINT);
        }, 'erpgen-backup-'.now()->format('Y-m-d-His').'.json', ['Content-Type' => 'application/json']);
    }

    public static function sections(): array
    {
        return [
            'branding' => [
                'title' => 'Branding', 'description' => 'Site name, logo and login page text.',
                'fields' => [
                    'site_name' => ['label' => 'Site Name', 'type' => 'text', 'default' => 'erpGEN Asset Management'],
                    'logo' => ['label' => 'Logo Image', 'type' => 'file'],
                    'login_text' => ['label' => 'Login Page Text', 'type' => 'textarea'],
                ],
            ],
            'general' => [
                'title' => 'General Settings', 'description' => 'Pagination, EULA and audit defaults.',
                'fields' => [
                    'per_page' => ['label' => 'Results Per Page', 'type' => 'number', 'default' => '25'],
                    'default_eula' => ['label' => 'Default EULA Text', 'type' => 'textarea'],
                    'audit_interval_months' => ['label' => 'Audit Interval (months)', 'type' => 'number', 'default' => '12'],
                    'alert_email' => ['label' => 'Alert Email Address', 'type' => 'email'],
                ],
            ],
            'security' => [
                'title' => 'Security', 'description' => 'Password policy for new users.',
                'fields' => [
                    'password_min_length' => ['label' => 'Minimum Password Length', 'type' => 'number', 'default' => '8'],
                ],
            ],
            'localization' => [
                'title' => 'Localization', 'description' => 'Language and date display.',
                'fields' => [
                    'locale' => ['label' => 'Language (locale code)', 'type' => 'text', 'default' => 'en'],
                    'date_format' => ['label' => 'Date Format (PHP format)', 'type' => 'text', 'default' => 'M d, Y'],
                ],
            ],
            'notifications' => [
                'title' => 'Notifications', 'description' => 'Alert thresholds and email toggles.',
                'fields' => [
                    'alert_email' => ['label' => 'Alert Email Address', 'type' => 'email'],
                    'low_stock_threshold' => ['label' => 'Low Stock Alert Threshold (%)', 'type' => 'number', 'default' => '0'],
                    'email_on_checkout' => ['label' => 'Email on Checkout', 'type' => 'checkbox'],
                    'email_on_checkin' => ['label' => 'Email on Checkin', 'type' => 'checkbox'],
                ],
            ],
            'asset-tags' => [
                'title' => 'Asset Tags', 'description' => 'Auto-increment, prefix and zero-fill for new asset tags.',
                'fields' => [
                    'asset_tag_auto_increment' => ['label' => 'Auto-Increment Asset Tags', 'type' => 'checkbox', 'default' => '1'],
                    'asset_tag_prefix' => ['label' => 'Asset Tag Prefix', 'type' => 'text'],
                    'asset_tag_zerofill' => ['label' => 'Zero-fill Length', 'type' => 'number', 'default' => '6'],
                ],
            ],
            'labels' => [
                'title' => 'Labels', 'description' => 'Asset label size and content.',
                'fields' => [
                    'label_width' => ['label' => 'Label Width (mm)', 'type' => 'number', 'default' => '100'],
                    'label_height' => ['label' => 'Label Height (mm)', 'type' => 'number', 'default' => '30'],
                    'label_show_name' => ['label' => 'Show Asset Name on Label', 'type' => 'checkbox', 'default' => '1'],
                    'label_show_tag' => ['label' => 'Show Asset Tag Text on Label', 'type' => 'checkbox', 'default' => '1'],
                ],
            ],
        ];
    }
}
