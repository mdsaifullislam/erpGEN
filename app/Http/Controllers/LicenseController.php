<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\Category;
use App\Models\Company;
use App\Models\License;
use App\Models\LicenseSeat;
use App\Models\Manufacturer;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LicenseController extends Controller
{
    public function index(Request $request): View
    {
        $query = License::with(['manufacturer', 'category', 'licenseSeats'])->latest();
        if ($search = $request->input('search')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('product_key', 'like', "%{$search}%"));
        }
        $licenses = $query->paginate(25)->withQueryString();

        return view('licenses.index', compact('licenses'));
    }

    public function export(Request $request): StreamedResponse
    {
        $query = License::with(['manufacturer', 'category', 'licenseSeats'])->latest();
        if ($search = $request->input('search')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('product_key', 'like', "%{$search}%"));
        }
        $rows = $query->get()->map(fn ($l) => [
            $l->name, $l->product_key, $l->seats, $l->used_seats, $l->available_seats,
            $l->manufacturer?->name, $l->category?->name, $l->purchase_date?->format('Y-m-d'),
            $l->purchase_cost, $l->expiration_date?->format('Y-m-d'), $l->licensed_to_name, $l->licensed_to_email,
        ]);

        return \App\Support\CsvExport::download('licenses.csv', ['Name', 'Product Key', 'Seats', 'Used Seats', 'Available Seats', 'Manufacturer', 'Category', 'Purchase Date', 'Purchase Cost', 'Expiration Date', 'Licensed To', 'Licensed To Email'], $rows);
    }

    public function create(): View
    {
        return view('licenses.create', ['license' => new License] + $this->formData());
    }

    public function store(Request $request): RedirectResponse
    {
        $license = License::create($this->validateLicense($request));
        $license->syncSeats();
        ActionLog::record('create', 'license', $license);

        return redirect()->route('licenses.show', $license)->with('success', 'License created.');
    }

    public function show(License $license): View
    {
        $license->load(['manufacturer', 'supplier', 'category', 'company', 'licenseSeats.user', 'licenseSeats.asset']);

        return view('licenses.show', [
            'license' => $license,
            'users' => User::orderBy('name')->get(),
            'assets' => Asset::orderBy('asset_tag')->get(),
        ]);
    }

    public function edit(License $license): View
    {
        return view('licenses.edit', ['license' => $license] + $this->formData());
    }

    public function update(Request $request, License $license): RedirectResponse
    {
        $license->update($this->validateLicense($request));
        $license->syncSeats();
        ActionLog::record('update', 'license', $license);

        return redirect()->route('licenses.show', $license)->with('success', 'License updated.');
    }

    public function destroy(License $license): RedirectResponse
    {
        ActionLog::record('delete', 'license', $license->name);
        $license->delete();

        return redirect()->route('licenses.index')->with('success', 'License deleted.');
    }

    public function checkoutSeat(Request $request, License $license, LicenseSeat $seat): RedirectResponse
    {
        $data = $request->validate([
            'target_type' => ['required', 'in:user,asset'],
            'target_id' => ['required', 'integer'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);
        abort_unless($seat->license_id === $license->id, 404);
        if ($seat->is_checked_out) {
            return back()->with('error', 'That seat is already checked out.');
        }

        if ($data['target_type'] === 'user') {
            $target = User::findOrFail($data['target_id']);
            $seat->update(['assigned_to' => $target->id, 'asset_id' => null]);
        } else {
            $target = Asset::findOrFail($data['target_id']);
            $seat->update(['asset_id' => $target->id, 'assigned_to' => null]);
        }

        ActionLog::record('checkout', 'license', $license, $target, $data['target_type'], $data['note'] ?? null);

        return back()->with('success', 'License seat checked out.');
    }

    public function checkinSeat(License $license, LicenseSeat $seat): RedirectResponse
    {
        abort_unless($seat->license_id === $license->id, 404);
        $target = $seat->user ?? $seat->asset;
        $seat->update(['assigned_to' => null, 'asset_id' => null]);
        ActionLog::record('checkin', 'license', $license, $target, $target ? strtolower(class_basename($target)) : null);

        return back()->with('success', 'License seat checked in.');
    }

    private function validateLicense(Request $request): array
    {
        $data = $request->validate([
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
            'termination_date' => ['nullable', 'date'],
            'licensed_to_name' => ['nullable', 'string', 'max:255'],
            'licensed_to_email' => ['nullable', 'email', 'max:255'],
            'reassignable' => ['nullable', 'boolean'],
            'maintained' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string'],
        ]);
        $data['reassignable'] = $request->boolean('reassignable');
        $data['maintained'] = $request->boolean('maintained');

        return $data;
    }

    private function formData(): array
    {
        return [
            'manufacturers' => Manufacturer::orderBy('name')->get(),
            'suppliers' => Supplier::orderBy('name')->get(),
            'categories' => Category::where('type', 'license')->orderBy('name')->get(),
            'companies' => Company::orderBy('name')->get(),
        ];
    }
}
