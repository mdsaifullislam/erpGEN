<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\License;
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

    public function licenses(): View
    {
        $licenses = License::with(['manufacturer', 'category', 'licenseSeats'])->orderBy('name')->get();

        return view('reports.licenses', compact('licenses'));
    }
}
