<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActionLog;
use App\Models\License;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LicenseApiController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = License::with(['manufacturer', 'category', 'licenseSeats']);
        if ($request->filled('search')) {
            $s = $request->input('search');
            $query->where(fn ($q) => $q->where('name', 'like', "%{$s}%")->orWhere('product_key', 'like', "%{$s}%"));
        }

        return response()->json($query->paginate(min(100, max(1, $request->integer('per_page', 25)))));
    }

    public function show(License $license): JsonResponse
    {
        return response()->json($license->load(['manufacturer', 'category', 'licenseSeats.user', 'licenseSeats.asset']));
    }

    public function store(Request $request): JsonResponse
    {
        $license = License::create($this->validateLicense($request));
        $license->syncSeats();
        ActionLog::record('create', 'license', $license);

        return response()->json($license, 201);
    }

    public function update(Request $request, License $license): JsonResponse
    {
        $license->update($this->validateLicense($request));
        $license->syncSeats();
        ActionLog::record('update', 'license', $license);

        return response()->json($license);
    }

    public function destroy(License $license): JsonResponse
    {
        ActionLog::record('delete', 'license', $license->name);
        $license->delete();

        return response()->json(['message' => 'License deleted.']);
    }

    private function validateLicense(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'product_key' => ['nullable', 'string'],
            'seats' => ['required', 'integer', 'min:0'],
            'manufacturer_id' => ['nullable', 'exists:manufacturers,id'],
            'supplier_id' => ['nullable', 'exists:suppliers,id'],
            'category_id' => ['nullable', 'exists:categories,id'],
            'company_id' => ['nullable', 'exists:companies,id'],
            'purchase_date' => ['nullable', 'date'],
            'purchase_cost' => ['nullable', 'numeric', 'min:0'],
            'expiration_date' => ['nullable', 'date'],
            'licensed_to_name' => ['nullable', 'string', 'max:255'],
            'licensed_to_email' => ['nullable', 'email', 'max:255'],
            'notes' => ['nullable', 'string'],
        ]);
    }
}
