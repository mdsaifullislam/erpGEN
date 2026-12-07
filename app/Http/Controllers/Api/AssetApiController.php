<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Asset;
use App\Services\CheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AssetApiController extends Controller
{
    public function __construct(private CheckoutService $checkoutService) {}

    public function index(Request $request): JsonResponse
    {
        $query = Asset::with(['model', 'status', 'location', 'company']);
        if ($request->filled('status_id')) {
            $query->where('status_id', $request->integer('status_id'));
        }
        if ($request->filled('search')) {
            $s = $request->input('search');
            $query->where(fn ($q) => $q->where('asset_tag', 'like', "%{$s}%")->orWhere('name', 'like', "%{$s}%")->orWhere('serial', 'like', "%{$s}%"));
        }

        return response()->json($query->paginate(min(100, max(1, $request->integer('per_page', 25)))));
    }

    public function show(Asset $asset): JsonResponse
    {
        return response()->json($asset->load(['model.category', 'model.manufacturer', 'status', 'location', 'company', 'supplier', 'customFieldValues.customField']));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validateAsset($request);
        if (empty($data['asset_tag'])) {
            $data['asset_tag'] = Asset::nextAssetTag();
        }
        $asset = Asset::create($data);
        \App\Models\ActionLog::record('create', 'asset', $asset);

        return response()->json($asset, 201);
    }

    public function update(Request $request, Asset $asset): JsonResponse
    {
        $asset->update($this->validateAsset($request, $asset));
        \App\Models\ActionLog::record('update', 'asset', $asset);

        return response()->json($asset);
    }

    public function destroy(Asset $asset): JsonResponse
    {
        \App\Models\ActionLog::record('delete', 'asset', $asset->asset_tag.' '.$asset->name);
        $asset->delete();

        return response()->json(['message' => 'Asset deleted (soft).']);
    }

    public function checkout(Request $request, Asset $asset): JsonResponse
    {
        $data = $request->validate([
            'checkout_to_type' => ['required', 'in:user,location,asset'],
            'assigned_to' => ['required', 'integer'],
            'expected_checkin' => ['nullable', 'date'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);
        $target = $this->checkoutService->resolveTarget($data['checkout_to_type'], (int) $data['assigned_to']);
        $this->checkoutService->checkout($asset, $data['checkout_to_type'], $target, $data['expected_checkin'] ?? null, $data['note'] ?? null);

        return response()->json($asset->fresh());
    }

    public function checkin(Request $request, Asset $asset): JsonResponse
    {
        $data = $request->validate(['note' => ['nullable', 'string', 'max:1000']]);
        $this->checkoutService->checkin($asset, null, null, $data['note'] ?? null);

        return response()->json($asset->fresh());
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
            'notes' => ['nullable', 'string'],
        ]);
    }
}
