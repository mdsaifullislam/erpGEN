<?php

namespace App\Http\Controllers;

use App\Models\Accessory;
use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\Category;
use App\Models\License;
use App\Models\Location;
use App\Models\Maintenance;
use App\Models\StatusLabel;
use App\Support\CsvExport;
use Illuminate\Http\Request;
use Illuminate\View\View;

class ReportController extends Controller
{
    public function activity(Request $request): View
    {
        $query = ActionLog::with('user')->latest();
        if ($request->filled('action_type')) {
            $query->where('action_type', $request->input('action_type'));
        }
        if ($request->filled('item_type')) {
            $query->where('item_type', $request->input('item_type'));
        }

        return view('reports.activity', [
            'logs' => $query->paginate(30)->withQueryString(),
            'actionTypes' => ActionLog::distinct()->pluck('action_type'),
            'itemTypes' => ActionLog::distinct()->pluck('item_type'),
        ]);
    }

    public function depreciation(): View
    {
        $assets = Asset::with(['model.depreciation', 'model.category', 'status'])
            ->whereNotNull('purchase_cost')->orderBy('purchase_date')->get()
            ->map(fn ($a) => [
                'asset' => $a,
                'current_value' => $a->depreciatedValue(),
                'depreciated' => (float) $a->purchase_cost - ($a->depreciatedValue() ?? 0),
            ]);

        return view('reports.depreciation', [
            'rows' => $assets,
            'totalCost' => $assets->sum(fn ($r) => (float) $r['asset']->purchase_cost),
            'totalValue' => $assets->sum('current_value'),
        ]);
    }

    public const CUSTOM_COLUMNS = [
        'asset_tag' => 'Asset Tag', 'name' => 'Name', 'serial' => 'Serial', 'model' => 'Model',
        'category' => 'Category', 'manufacturer' => 'Manufacturer', 'status' => 'Status',
        'location' => 'Location', 'company' => 'Company', 'supplier' => 'Supplier',
        'purchase_date' => 'Purchase Date', 'purchase_cost' => 'Purchase Cost',
        'current_value' => 'Current Value', 'order_number' => 'Order Number',
        'checked_out_to' => 'Checked Out To', 'expected_checkin' => 'Expected Checkin',
        'last_audit_date' => 'Last Audit', 'next_audit_date' => 'Next Audit',
    ];

    /** Custom Asset Report: pick columns + filters, view or download as CSV. */
    public function customAssets(Request $request)
    {
        $columns = $request->input('columns', ['asset_tag', 'name', 'model', 'status', 'location', 'purchase_cost', 'checked_out_to']);
        $query = Asset::with(['model.category', 'model.manufacturer', 'status', 'location', 'company', 'supplier', 'assignedUser', 'assignedLocation', 'assignedAsset']);
        if ($request->filled('status_id')) {
            $query->where('status_id', $request->input('status_id'));
        }
        if ($request->filled('category_id')) {
            $query->whereHas('model', fn ($q) => $q->where('category_id', $request->input('category_id')));
        }
        if ($request->filled('location_id')) {
            $query->where('location_id', $request->input('location_id'));
        }
        $assets = $query->orderBy('asset_tag')->get();
        $rows = $assets->map(fn ($a) => collect($columns)->mapWithKeys(fn ($col) => [$col => $this->customColumnValue($a, $col)])->all());

        if ($request->input('format') === 'csv') {
            $headers = collect($columns)->map(fn ($c) => static::CUSTOM_COLUMNS[$c] ?? $c)->all();
            $csvRows = $rows->map(fn ($r) => array_values($r));

            return CsvExport::download('custom-asset-report.csv', $headers, $csvRows);
        }

        return view('reports.custom-assets', [
            'rows' => $rows, 'columns' => $columns, 'allColumns' => static::CUSTOM_COLUMNS,
            'statuses' => StatusLabel::orderBy('name')->get(),
            'categories' => Category::where('type', 'asset')->orderBy('name')->get(),
            'locations' => Location::orderBy('name')->get(),
        ]);
    }

    private function customColumnValue(Asset $a, string $col)
    {
        return match ($col) {
            'asset_tag' => $a->asset_tag,
            'name' => $a->name,
            'serial' => $a->serial,
            'model' => $a->model?->name,
            'category' => $a->model?->category?->name,
            'manufacturer' => $a->model?->manufacturer?->name,
            'status' => $a->status?->name,
            'location' => $a->location?->name,
            'company' => $a->company?->name,
            'supplier' => $a->supplier?->name,
            'purchase_date' => $a->purchase_date?->format('Y-m-d'),
            'purchase_cost' => $a->purchase_cost,
            'current_value' => $a->depreciatedValue(),
            'order_number' => $a->order_number,
            'checked_out_to' => $a->assignee()?->name,
            'expected_checkin' => $a->expected_checkin?->format('Y-m-d'),
            'last_audit_date' => $a->last_audit_date?->format('Y-m-d'),
            'next_audit_date' => $a->next_audit_date?->format('Y-m-d'),
            default => null,
        };
    }

    public function accessoriesReport(): View
    {
        $accessories = Accessory::with(['category', 'checkouts.user'])
            ->withCount(['checkouts as total_checkouts', 'checkouts as active_checkouts' => fn ($q) => $q->whereNull('checked_in_at')])
            ->orderBy('name')->get();

        return view('reports.accessories', compact('accessories'));
    }

    public function maintenancesReport(): View
    {
        $maintenances = Maintenance::with(['asset.model', 'supplier', 'maintenanceType'])->latest('start_date')->paginate(30);

        return view('reports.maintenances', [
            'maintenances' => $maintenances,
            'totalCost' => Maintenance::sum('cost'),
            'openCount' => Maintenance::whereNull('completion_date')->count(),
        ]);
    }

    /** Audit Log: the action log focused on audit/security-relevant actions, filterable by action type. */
    public function auditLog(Request $request): View
    {
        $query = ActionLog::with('user')->latest();
        if ($request->filled('action_type')) {
            $query->where('action_type', $request->input('action_type'));
        }
        if ($request->filled('item_type')) {
            $query->where('item_type', $request->input('item_type'));
        }

        return view('reports.activity', [
            'logs' => $query->paginate(30)->withQueryString(),
            'actionTypes' => ActionLog::distinct()->pluck('action_type'),
            'itemTypes' => ActionLog::distinct()->pluck('item_type'),
            'title' => 'Audit Log',
            'routeName' => 'reports.audit-log',
        ]);
    }

    public function licenses(): View
    {
        $licenses = License::with(['manufacturer', 'category', 'licenseSeats'])->orderBy('name')->get();

        return view('reports.licenses', compact('licenses'));
    }
}
