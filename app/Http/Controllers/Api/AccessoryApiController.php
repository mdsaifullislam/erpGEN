<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Accessory;
use App\Models\ActionLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AccessoryApiController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Accessory::with(['category', 'manufacturer', 'location']);
        if ($request->filled('search')) {
            $query->where('name', 'like', '%'.$request->input('search').'%');
        }

        return response()->json($query->paginate(min(100, max(1, $request->integer('per_page', 25)))));
    }

    public function show(Accessory $accessory): JsonResponse
    {
        return response()->json($accessory->load(['category', 'manufacturer', 'location', 'checkouts.user']));
    }

    public function store(Request $request): JsonResponse
    {
        $accessory = Accessory::create($this->validateAccessory($request));
        ActionLog::record('create', 'accessory', $accessory);

        return response()->json($accessory, 201);
    }

    public function update(Request $request, Accessory $accessory): JsonResponse
    {
        $accessory->update($this->validateAccessory($request));
        ActionLog::record('update', 'accessory', $accessory);

        return response()->json($accessory);
    }

    public function destroy(Accessory $accessory): JsonResponse
    {
        ActionLog::record('delete', 'accessory', $accessory->name);
        $accessory->delete();

        return response()->json(['message' => 'Accessory deleted.']);
    }

    private function validateAccessory(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category_id' => ['nullable', 'exists:categories,id'],
            'manufacturer_id' => ['nullable', 'exists:manufacturers,id'],
            'supplier_id' => ['nullable', 'exists:suppliers,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'company_id' => ['nullable', 'exists:companies,id'],
            'model_number' => ['nullable', 'string', 'max:255'],
            'qty' => ['required', 'integer', 'min:0'],
            'min_amt' => ['nullable', 'integer', 'min:0'],
            'purchase_date' => ['nullable', 'date'],
            'purchase_cost' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string'],
        ]);
    }
}
