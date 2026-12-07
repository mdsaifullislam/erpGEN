<?php

namespace App\Http\Controllers;

use App\Models\Accessory;
use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\Category;
use App\Models\Company;
use App\Models\Component;
use App\Models\Consumable;
use App\Models\Department;
use App\Models\License;
use App\Models\Location;
use App\Models\StatusLabel;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\View\View;

class DashboardController extends Controller
{
    public function index(): View
    {
        $tiles = [
            'assets' => Asset::count(),
            'licenses' => License::count(),
            'accessories' => Accessory::count(),
            'consumables' => Consumable::count(),
            'components' => Component::count(),
            'users' => User::count(),
        ];

        $recentActivity = ActionLog::with('user')->latest()->take(10)->get();
        $recentAssets = Asset::with(['model.category', 'status', 'assignedUser'])->latest()->take(10)->get();
        $recentLicenses = License::with(['manufacturer', 'category'])->latest()->take(5)->get();
        $recentUsers = User::with(['department', 'location'])->latest()->take(5)->get();

        $assetsByCategory = Category::where('type', 'asset')->get()
            ->map(fn ($c) => ['name' => $c->name, 'count' => $c->assetsCount()])
            ->filter(fn ($r) => $r['count'] > 0)->values();

        $assetsByStatus = StatusLabel::withCount('assets')->get()
            ->map(fn ($s) => ['name' => $s->name, 'count' => $s->assets_count, 'color' => $s->color]);

        $assetsByCompany = Company::withCount('assets')->get()
            ->map(fn ($c) => ['name' => $c->name, 'count' => $c->assets_count])
            ->filter(fn ($r) => $r['count'] > 0)->values();

        $assetsByLocation = Location::withCount('assets')->get()
            ->map(fn ($l) => ['name' => $l->name, 'count' => $l->assets_count])
            ->filter(fn ($r) => $r['count'] > 0)->values();

        // Assets currently deployed to users, grouped by the user's department.
        $byDepartment = [];
        $deployed = Asset::with('assignedUser.department')
            ->where('assigned_type', 'user')->whereNotNull('assigned_to')->get();
        foreach ($deployed as $asset) {
            $dept = $asset->assignedUser?->department?->name ?? 'No Department';
            $byDepartment[$dept] = ($byDepartment[$dept] ?? 0) + 1;
        }
        $assetsByDepartment = collect($byDepartment)
            ->map(fn ($count, $name) => ['name' => $name, 'count' => $count])
            ->sortByDesc('count')->values();
        $allDepartments = Department::count();

        // Asset acquisition by month (last 12 months with purchases).
        $acquisition = Asset::whereNotNull('purchase_date')
            ->where('purchase_date', '>=', now()->subMonths(24))
            ->get()
            ->groupBy(fn ($a) => $a->purchase_date->format('Y-m'))
            ->map(fn ($group, $month) => [
                'label' => Carbon::createFromFormat('Y-m', $month)->format('M Y'),
                'count' => $group->count(),
                'cost' => (float) $group->sum('purchase_cost'),
            ])->sortBy('label')->values();
        // Keep chronological order by month key instead:
        $acquisition = Asset::whereNotNull('purchase_date')->get()
            ->groupBy(fn ($a) => $a->purchase_date->format('Y-m'))
            ->map(fn ($group, $month) => [
                'month' => $month,
                'label' => Carbon::createFromFormat('Y-m', $month)->format('M Y'),
                'count' => $group->count(),
                'cost' => (float) $group->sum('purchase_cost'),
            ])->sortBy('month')->values();
        $maxAcquisition = max(1, $acquisition->max('count') ?? 0);

        $alerts = [
            'expired_licenses' => License::whereNotNull('expiration_date')->where('expiration_date', '<', now())->count(),
            'expiring_licenses' => License::whereNotNull('expiration_date')->whereBetween('expiration_date', [now(), now()->addDays(30)])->count(),
            'low_accessories' => Accessory::whereNotNull('min_amt')->whereColumn('qty', '<=', 'min_amt')->count(),
            'low_consumables' => Consumable::whereNotNull('min_amt')->whereColumn('qty', '<=', 'min_amt')->count(),
            'low_components' => Component::whereNotNull('min_amt')->whereColumn('qty', '<=', 'min_amt')->count(),
            'out_of_stock' => Accessory::where('qty', 0)->count() + Consumable::where('qty', 0)->count() + Component::where('qty', 0)->count(),
            'audits_due' => Asset::whereNotNull('next_audit_date')->where('next_audit_date', '<=', now()->addDays(30))->count(),
        ];

        $upcomingAudits = Asset::with(['model', 'status'])
            ->whereNotNull('next_audit_date')->where('next_audit_date', '<=', now()->addDays(30))
            ->orderBy('next_audit_date')->take(8)->get();

        $maxCategory = max(1, $assetsByCategory->max('count') ?? 0);
        $maxStatus = max(1, $assetsByStatus->max('count') ?? 0);
        $maxCompany = max(1, $assetsByCompany->max('count') ?? 0);
        $maxLocation = max(1, $assetsByLocation->max('count') ?? 0);
        $maxDepartment = max(1, $assetsByDepartment->max('count') ?? 0);

        return view('dashboard', compact(
            'tiles', 'recentActivity', 'recentAssets', 'recentLicenses', 'recentUsers',
            'assetsByCategory', 'assetsByStatus', 'assetsByCompany', 'assetsByLocation',
            'assetsByDepartment', 'allDepartments', 'acquisition', 'maxAcquisition',
            'alerts', 'upcomingAudits',
            'maxCategory', 'maxStatus', 'maxCompany', 'maxLocation', 'maxDepartment'
        ));
    }
}
