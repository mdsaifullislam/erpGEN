<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\AssetModel;
use App\Models\Company;
use App\Models\Location;
use App\Models\StatusLabel;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

class AssetController extends Controller
{
    public function index(Request $request): View
    {
        $query = Asset::with(['model.category', 'model.manufacturer', 'status', 'location', 'assignedUser', 'assignedLocation', 'assignedAsset'])
            ->latest();

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('asset_tag', 'like', "%{$search}%")
                    ->orWhere('name', 'like', "%{$search}%")
                    ->orWhere('serial', 'like', "%{$search}%");
            });
        }
        if ($request->filled('status_id')) {
            $query->where('status_id', $request->input('status_id'));
        }
        if ($request->filled('status_type')) {
            $query->whereHas('status', fn ($q) => $q->where('type', $request->input('status_type')));
        }
        if ($request->input('deployed')) {
            $query->whereNotNull('assigned_to');
        }
        if ($request->filled('category_id')) {
            $query->whereHas('model', fn ($q) => $q->where('category_id', $request->input('category_id')));
        }
        if ($request->filled('model_id')) {
            $query->where('model_id', $request->input('model_id'));
        }
        if ($request->filled('location_id')) {
            $query->where('location_id', $request->input('location_id'));
        }
        if ($request->filled('company_id')) {
            $query->where('company_id', $request->input('company_id'));
        }

        $assets = $query->paginate(25)->withQueryString();

        return view('assets.index', [
            'assets' => $assets,
            'statuses' => StatusLabel::orderBy('name')->get(),
            'categories' => \App\Models\Category::where('type', 'asset')->orderBy('name')->get(),
            'models' => AssetModel::orderBy('name')->get(),
            'locations' => Location::orderBy('name')->get(),
            'companies' => Company::orderBy('name')->get(),
            'title' => $this->listTitle($request),
        ]);
    }

    private function listTitle(Request $request): string
    {
        if ($request->input('deployed')) {
            return 'Deployed Assets';
        }
        if ($type = $request->input('status_type')) {
            return ucfirst($type === 'deployable' ? 'Ready to Deploy' : $type).' Assets';
        }

        return 'All Assets';
    }

    public function create(): View
    {
        return view('assets.create', ['asset' => new Asset, 'nextTag' => Asset::nextAssetTag()] + $this->formData());
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validateAsset($request);
        if (empty($data['asset_tag'])) {
            $data['asset_tag'] = Asset::nextAssetTag();
        }
        $asset = Asset::create($data);
        $asset->update(['archived' => $asset->status?->type === 'archived']);
        ActionLog::record('create', 'asset', $asset);

        return redirect()->route('assets.show', $asset)->with('success', 'Asset created.');
    }

    public function show(Asset $asset): View
    {
        $asset->load(['model.category', 'model.manufacturer', 'model.depreciation', 'status', 'company', 'supplier', 'location', 'maintenances.supplier', 'components', 'licenseSeats.license']);
        $history = ActionLog::where('item_type', 'asset')->where('item_id', $asset->id)
            ->orWhere(fn ($q) => $q->where('target_type', 'asset')->where('target_id', $asset->id))
            ->with('user')->latest()->paginate(25);

        return view('assets.show', compact('asset', 'history'));
    }

    public function edit(Asset $asset): View
    {
        return view('assets.edit', ['asset' => $asset, 'nextTag' => $asset->asset_tag] + $this->formData());
    }

    public function update(Request $request, Asset $asset): RedirectResponse
    {
        $data = $this->validateAsset($request, $asset);
        $asset->update($data);
        $asset->update(['archived' => $asset->status?->type === 'archived']);
        ActionLog::record('update', 'asset', $asset);

        return redirect()->route('assets.show', $asset)->with('success', 'Asset updated.');
    }

    public function destroy(Asset $asset): RedirectResponse
    {
        ActionLog::record('delete', 'asset', $asset->asset_tag.' '.$asset->name);
        $asset->delete();

        return redirect()->route('assets.index')->with('success', 'Asset deleted.');
    }

    public function checkoutForm(Asset $asset): View
    {
        return view('assets.checkout', [
            'asset' => $asset,
            'users' => User::orderBy('name')->get(),
            'locations' => Location::orderBy('name')->get(),
            'assets' => Asset::whereNull('assigned_to')->where('id', '!=', $asset->id)->orderBy('asset_tag')->get(),
        ]);
    }

    public function checkout(Request $request, Asset $asset): RedirectResponse
    {
        $data = $request->validate([
            'checkout_to_type' => ['required', 'in:user,location,asset'],
            'assigned_to' => ['required', 'integer'],
            'expected_checkin' => ['nullable', 'date'],
            'note' => ['nullable', 'string', 'max:1000'],
            'status_id' => ['nullable', 'exists:status_labels,id'],
        ]);

        $target = match ($data['checkout_to_type']) {
            'user' => User::findOrFail($data['assigned_to']),
            'location' => Location::findOrFail($data['assigned_to']),
            'asset' => Asset::findOrFail($data['assigned_to']),
        };

        $deployedStatus = $data['status_id'] ?? StatusLabel::where('type', 'undeployable')->value('id') ?? $asset->status_id;

        $asset->update([
            'assigned_type' => $data['checkout_to_type'],
            'assigned_to' => $target->id,
            'status_id' => $deployedStatus,
            'expected_checkin' => $data['expected_checkin'] ?? null,
            'last_checkout' => now(),
            'checkout_counter' => $asset->checkout_counter + 1,
        ]);

        ActionLog::record('checkout', 'asset', $asset, $target, $data['checkout_to_type'], $data['note'] ?? null);

        return redirect()->route('assets.show', $asset)->with('success', 'Asset checked out to '.$target->name.'.');
    }

    public function checkinForm(Asset $asset): View
    {
        return view('assets.checkin', [
            'asset' => $asset,
            'statuses' => StatusLabel::whereIn('type', ['deployable', 'pending', 'archived'])->orderBy('name')->get(),
        ]);
    }

    public function checkin(Request $request, Asset $asset): RedirectResponse
    {
        $data = $request->validate([
            'status_id' => ['nullable', 'exists:status_labels,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $previous = $asset->assignee();
        $readyStatus = $data['status_id'] ?? StatusLabel::where('type', 'deployable')->value('id') ?? $asset->status_id;

        $asset->update([
            'assigned_type' => null,
            'assigned_to' => null,
            'status_id' => $readyStatus,
            'location_id' => $data['location_id'] ?? $asset->location_id,
            'expected_checkin' => null,
            'last_checkin' => now(),
        ]);
        $asset->update(['archived' => $asset->status?->type === 'archived']);

        ActionLog::record('checkin', 'asset', $asset, $previous, $previous ? strtolower(class_basename($previous)) : null, $data['note'] ?? null);

        return redirect()->route('assets.show', $asset)->with('success', 'Asset checked in.');
    }

    /** Top-bar asset tag lookup. */
    public function lookup(Request $request): RedirectResponse
    {
        $tag = trim((string) $request->input('tag', ''));
        $asset = Asset::where('asset_tag', $tag)->first();
        if ($asset) {
            return redirect()->route('assets.show', $asset);
        }

        return redirect()->route('assets.index', ['search' => $tag]);
    }

    private function validateAsset(Request $request, ?Asset $asset = null): array
    {
        return $request->validate([
            'name' => ['nullable', 'string', 'max:255'],
            'asset_tag' => ['nullable', 'string', 'max:255', 'unique:assets,asset_tag'.($asset ? ','.$asset->id : '')],
            'serial' => ['nullable', 'string', 'max:255'],
            'model_id' => ['nullable', 'exists:asset_models,id'],
            'status_id' => ['nullable', 'exists:status_labels,id'],
            'company_id' => ['nullable', 'exists:companies,id'],
            'supplier_id' => ['nullable', 'exists:suppliers,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'purchase_date' => ['nullable', 'date'],
            'purchase_cost' => ['nullable', 'numeric', 'min:0'],
            'order_number' => ['nullable', 'string', 'max:255'],
            'warranty_months' => ['nullable', 'integer', 'min:0'],
            'next_audit_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string'],
        ]);
    }

    private function formData(): array
    {
        return [
            'models' => AssetModel::with(['manufacturer', 'category'])->orderBy('name')->get(),
            'statuses' => StatusLabel::orderBy('name')->get(),
            'companies' => Company::orderBy('name')->get(),
            'suppliers' => Supplier::orderBy('name')->get(),
            'locations' => Location::orderBy('name')->get(),
        ];
    }
}
