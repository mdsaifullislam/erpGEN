<?php

namespace App\Http\Controllers;

use App\Models\Accessory;
use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\Category;
use App\Models\Component;
use App\Models\Consumable;
use App\Models\License;
use App\Models\StatusLabel;
use App\Models\User;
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

        $maxCategory = max(1, $assetsByCategory->max('count') ?? 0);
        $maxStatus = max(1, $assetsByStatus->max('count') ?? 0);

        return view('dashboard', compact(
            'tiles', 'recentActivity', 'recentAssets', 'recentLicenses', 'recentUsers',
            'assetsByCategory', 'assetsByStatus', 'maxCategory', 'maxStatus'
        ));
    }
}
