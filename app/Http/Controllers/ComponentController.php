<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\Category;
use App\Models\Company;
use App\Models\Component;
use App\Models\Location;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ComponentController extends Controller
{
    public function index(Request $request): View
    {
        $query = Component::with(['category', 'location'])->latest();
        if ($search = $request->input('search')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('serial', 'like', "%{$search}%"));
        }

        return view('it-components.index', ['components' => $query->paginate(25)->withQueryString()]);
    }

    public function export(Request $request): StreamedResponse
    {
        $query = Component::with(['category', 'location'])->latest();
        if ($search = $request->input('search')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('serial', 'like', "%{$search}%"));
        }
        $rows = $query->get()->map(fn ($c) => [
            $c->name, $c->serial, $c->category?->name, $c->location?->name, $c->qty,
            $c->assigned_qty, $c->remaining, $c->min_amt, $c->purchase_cost, $c->purchase_date?->format('Y-m-d'), $c->order_number,
        ]);

        return \App\Support\CsvExport::download('components.csv', ['Name', 'Serial', 'Category', 'Location', 'Qty', 'Assigned', 'Remaining', 'Min Qty', 'Purchase Cost', 'Purchase Date', 'Order Number'], $rows);
    }

    public function create(): View
    {
        return view('it-components.create', ['component' => new Component, 'item' => new Component] + $this->formData());
    }

    public function store(Request $request): RedirectResponse
    {
        $component = Component::create($this->validateComponent($request));
        ActionLog::record('create', 'component', $component);

        return redirect()->route('components.show', $component)->with('success', 'Component created.');
    }

    public function show(Component $component): View
    {
        $component->load(['category', 'location', 'company', 'assets']);

        return view('it-components.show', [
            'component' => $component,
            'item' => $component,
            'assets' => Asset::orderBy('asset_tag')->get(),
        ]);
    }

    public function edit(Component $component): View
    {
        return view('it-components.edit', ['component' => $component, 'item' => $component] + $this->formData());
    }

    public function update(Request $request, Component $component): RedirectResponse
    {
        $component->update($this->validateComponent($request));
        ActionLog::record('update', 'component', $component);

        return redirect()->route('components.show', $component)->with('success', 'Component updated.');
    }

    public function destroy(Component $component): RedirectResponse
    {
        ActionLog::record('delete', 'component', $component->name);
        $component->delete();

        return redirect()->route('components.index')->with('success', 'Component deleted.');
    }

    public function assign(Request $request, Component $component): RedirectResponse
    {
        $data = $request->validate([
            'asset_id' => ['required', 'exists:assets,id'],
            'assigned_qty' => ['required', 'integer', 'min:1'],
        ]);
        if ($data['assigned_qty'] > $component->remaining) {
            return back()->with('error', 'Not enough remaining quantity. Only '.$component->remaining.' left.');
        }
        $asset = Asset::findOrFail($data['asset_id']);
        $existing = DB::table('component_assets')->where('component_id', $component->id)->where('asset_id', $asset->id)->first();
        if ($existing) {
            DB::table('component_assets')->where('id', $existing->id)
                ->update(['assigned_qty' => $existing->assigned_qty + $data['assigned_qty'], 'updated_at' => now()]);
        } else {
            $component->assets()->attach($asset->id, ['assigned_qty' => $data['assigned_qty'], 'created_by' => auth()->id()]);
        }
        ActionLog::record('assign', 'component', $component, $asset, 'asset', 'Qty: '.$data['assigned_qty']);

        return back()->with('success', 'Component assigned to asset '.$asset->asset_tag.'.');
    }

    public function unassign(Component $component, Asset $asset): RedirectResponse
    {
        $component->assets()->detach($asset->id);
        ActionLog::record('unassign', 'component', $component, $asset, 'asset');

        return back()->with('success', 'Component unassigned from asset '.$asset->asset_tag.'.');
    }

    private function validateComponent(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'serial' => ['nullable', 'string', 'max:255'],
            'category_id' => ['nullable', 'exists:categories,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'company_id' => ['nullable', 'exists:companies,id'],
            'qty' => ['required', 'integer', 'min:0'],
            'min_amt' => ['nullable', 'integer', 'min:0'],
            'purchase_cost' => ['nullable', 'numeric', 'min:0'],
            'purchase_date' => ['nullable', 'date'],
            'order_number' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
        ]);
    }

    private function formData(): array
    {
        return [
            'categories' => Category::where('type', 'component')->orderBy('name')->get(),
            'locations' => Location::orderBy('name')->get(),
            'companies' => Company::orderBy('name')->get(),
        ];
    }
}
