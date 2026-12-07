<?php

namespace App\Http\Controllers;

use App\Models\Accessory;
use App\Models\AccessoryCheckout;
use App\Models\ActionLog;
use App\Models\Category;
use App\Models\Company;
use App\Models\Location;
use App\Models\Manufacturer;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AccessoryController extends Controller
{
    public function index(Request $request): View
    {
        $query = Accessory::with(['category', 'manufacturer', 'location'])->withCount(['checkouts as checked_out_count' => fn ($q) => $q->whereNull('checked_in_at')])->latest();
        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        return view('accessories.index', ['accessories' => $query->paginate(25)->withQueryString()]);
    }

    public function export(Request $request): StreamedResponse
    {
        $query = Accessory::with(['category', 'manufacturer', 'location'])->withCount(['checkouts as checked_out_count' => fn ($q) => $q->whereNull('checked_in_at')])->latest();
        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }
        $rows = $query->get()->map(fn ($a) => [
            $a->name, $a->category?->name, $a->manufacturer?->name, $a->location?->name, $a->model_number,
            $a->qty, $a->checked_out_count, $a->remaining, $a->min_amt, $a->purchase_date?->format('Y-m-d'), $a->purchase_cost,
        ]);

        return \App\Support\CsvExport::download('accessories.csv', ['Name', 'Category', 'Manufacturer', 'Location', 'Model Number', 'Qty', 'Checked Out', 'Remaining', 'Min Qty', 'Purchase Date', 'Purchase Cost'], $rows);
    }

    public function create(): View
    {
        return view('accessories.create', ['accessory' => new Accessory] + $this->formData());
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validateAccessory($request);
        unset($data['image']);
        if ($request->hasFile('image')) {
            $data['image'] = $request->file('image')->store('accessories/images', 'public');
        }
        $data['requestable'] = $request->boolean('requestable');
        $accessory = Accessory::create($data);
        ActionLog::record('create', 'accessory', $accessory);

        return redirect()->route('accessories.show', $accessory)->with('success', 'Accessory created.');
    }

    public function show(Accessory $accessory): View
    {
        $accessory->load(['category', 'manufacturer', 'supplier', 'location', 'checkouts.user']);

        return view('accessories.show', [
            'accessory' => $accessory,
            'users' => User::orderBy('name')->get(),
        ]);
    }

    public function edit(Accessory $accessory): View
    {
        return view('accessories.edit', ['accessory' => $accessory] + $this->formData());
    }

    public function update(Request $request, Accessory $accessory): RedirectResponse
    {
        $data = $this->validateAccessory($request);
        unset($data['image']);
        if ($request->hasFile('image')) {
            $data['image'] = $request->file('image')->store('accessories/images', 'public');
        }
        $data['requestable'] = $request->boolean('requestable');
        $accessory->update($data);
        ActionLog::record('update', 'accessory', $accessory);

        return redirect()->route('accessories.show', $accessory)->with('success', 'Accessory updated.');
    }

    public function destroy(Accessory $accessory): RedirectResponse
    {
        ActionLog::record('delete', 'accessory', $accessory->name);
        $accessory->delete();

        return redirect()->route('accessories.index')->with('success', 'Accessory deleted.');
    }

    public function checkout(Request $request, Accessory $accessory): RedirectResponse
    {
        $data = $request->validate([
            'assigned_to' => ['required', 'exists:users,id'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);
        if ($accessory->remaining < 1) {
            return back()->with('error', 'No remaining quantity to check out.');
        }
        $user = User::findOrFail($data['assigned_to']);
        AccessoryCheckout::create([
            'accessory_id' => $accessory->id,
            'assigned_to' => $user->id,
            'created_by' => auth()->id(),
            'note' => $data['note'] ?? null,
        ]);
        ActionLog::record('checkout', 'accessory', $accessory, $user, 'user', $data['note'] ?? null);

        return back()->with('success', 'Accessory checked out to '.$user->name.'.');
    }

    public function checkin(Accessory $accessory, AccessoryCheckout $checkout): RedirectResponse
    {
        abort_unless($checkout->accessory_id === $accessory->id, 404);
        $checkout->update(['checked_in_at' => now()]);
        ActionLog::record('checkin', 'accessory', $accessory, $checkout->user, 'user');

        return back()->with('success', 'Accessory checked in.');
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
            'order_number' => ['nullable', 'string', 'max:255'],
            'qty' => ['required', 'integer', 'min:0'],
            'min_amt' => ['nullable', 'integer', 'min:0'],
            'purchase_date' => ['nullable', 'date'],
            'purchase_cost' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string'],
            'image' => ['nullable', 'image', 'max:5120'],
        ]);
    }

    private function formData(): array
    {
        return [
            'categories' => Category::where('type', 'accessory')->orderBy('name')->get(),
            'manufacturers' => Manufacturer::orderBy('name')->get(),
            'suppliers' => Supplier::orderBy('name')->get(),
            'locations' => Location::orderBy('name')->get(),
            'companies' => Company::orderBy('name')->get(),
        ];
    }
}
