<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\Category;
use App\Models\Company;
use App\Models\Consumable;
use App\Models\ConsumableAssignment;
use App\Models\Location;
use App\Models\Manufacturer;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ConsumableController extends Controller
{
    public function index(Request $request): View
    {
        $query = Consumable::with(['category', 'manufacturer', 'location'])->latest();
        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        return view('consumables.index', ['consumables' => $query->paginate(25)->withQueryString()]);
    }

    public function export(Request $request): StreamedResponse
    {
        $query = Consumable::with(['category', 'manufacturer', 'location'])->latest();
        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }
        $rows = $query->get()->map(fn ($c) => [
            $c->name, $c->category?->name, $c->manufacturer?->name, $c->location?->name, $c->model_number,
            $c->item_no, $c->qty, $c->min_amt, $c->purchase_date?->format('Y-m-d'), $c->purchase_cost,
        ]);

        return \App\Support\CsvExport::download('consumables.csv', ['Name', 'Category', 'Manufacturer', 'Location', 'Model Number', 'Item No', 'Qty', 'Min Qty', 'Purchase Date', 'Purchase Cost'], $rows);
    }

    public function create(): View
    {
        return view('consumables.create', ['consumable' => new Consumable] + $this->formData());
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validateConsumable($request);
        unset($data['image']);
        if ($request->hasFile('image')) {
            $data['image'] = $request->file('image')->store('consumables/images', 'public');
        }
        $consumable = Consumable::create($data);
        ActionLog::record('create', 'consumable', $consumable);

        return redirect()->route('consumables.show', $consumable)->with('success', 'Consumable created.');
    }

    public function show(Consumable $consumable): View
    {
        $consumable->load(['category', 'manufacturer', 'location', 'assignments.user']);

        return view('consumables.show', [
            'consumable' => $consumable,
            'users' => User::orderBy('name')->get(),
        ]);
    }

    public function edit(Consumable $consumable): View
    {
        return view('consumables.edit', ['consumable' => $consumable] + $this->formData());
    }

    public function update(Request $request, Consumable $consumable): RedirectResponse
    {
        $data = $this->validateConsumable($request);
        unset($data['image']);
        if ($request->hasFile('image')) {
            $data['image'] = $request->file('image')->store('consumables/images', 'public');
        }
        $consumable->update($data);
        ActionLog::record('update', 'consumable', $consumable);

        return redirect()->route('consumables.show', $consumable)->with('success', 'Consumable updated.');
    }

    public function destroy(Consumable $consumable): RedirectResponse
    {
        ActionLog::record('delete', 'consumable', $consumable->name);
        $consumable->delete();

        return redirect()->route('consumables.index')->with('success', 'Consumable deleted.');
    }

    public function checkout(Request $request, Consumable $consumable): RedirectResponse
    {
        $data = $request->validate([
            'assigned_to' => ['required', 'exists:users,id'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);
        if ($consumable->qty < 1) {
            return back()->with('error', 'Out of stock.');
        }
        $user = User::findOrFail($data['assigned_to']);
        $consumable->decrement('qty');
        ConsumableAssignment::create([
            'consumable_id' => $consumable->id,
            'assigned_to' => $user->id,
            'created_by' => auth()->id(),
            'note' => $data['note'] ?? null,
        ]);
        ActionLog::record('checkout', 'consumable', $consumable, $user, 'user', $data['note'] ?? null);

        return back()->with('success', 'Consumable checked out to '.$user->name.'.');
    }

    private function validateConsumable(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category_id' => ['nullable', 'exists:categories,id'],
            'manufacturer_id' => ['nullable', 'exists:manufacturers,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'company_id' => ['nullable', 'exists:companies,id'],
            'model_number' => ['nullable', 'string', 'max:255'],
            'item_no' => ['nullable', 'string', 'max:255'],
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
            'categories' => Category::where('type', 'consumable')->orderBy('name')->get(),
            'manufacturers' => Manufacturer::orderBy('name')->get(),
            'locations' => Location::orderBy('name')->get(),
            'companies' => Company::orderBy('name')->get(),
        ];
    }
}
