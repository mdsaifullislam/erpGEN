<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\Maintenance;
use App\Models\MaintenanceType;
use App\Models\Supplier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

class MaintenanceController extends Controller
{
    public function index(Request $request): View
    {
        $query = Maintenance::with(['asset.model', 'supplier', 'user'])->latest('start_date');
        if ($request->filled('asset_id')) {
            $query->where('asset_id', $request->input('asset_id'));
        }

        return view('maintenances.index', ['maintenances' => $query->paginate(25)->withQueryString()]);
    }

    public function create(Request $request): View
    {
        return view('maintenances.create', [
            'maintenance' => new Maintenance(['asset_id' => $request->input('asset_id')]),
        ] + $this->formData());
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validateMaintenance($request);
        $data['user_id'] = auth()->id();
        $maintenance = Maintenance::create($data);
        ActionLog::record('create', 'maintenance', $maintenance, $maintenance->asset, 'asset');

        return redirect()->route('maintenances.index')->with('success', 'Maintenance recorded.');
    }

    public function edit(Maintenance $maintenance): View
    {
        return view('maintenances.edit', ['maintenance' => $maintenance] + $this->formData());
    }

    public function update(Request $request, Maintenance $maintenance): RedirectResponse
    {
        $maintenance->update($this->validateMaintenance($request));
        ActionLog::record('update', 'maintenance', $maintenance, $maintenance->asset, 'asset');

        return redirect()->route('maintenances.index')->with('success', 'Maintenance updated.');
    }

    public function destroy(Maintenance $maintenance): RedirectResponse
    {
        ActionLog::record('delete', 'maintenance', $maintenance->title);
        $maintenance->delete();

        return redirect()->route('maintenances.index')->with('success', 'Maintenance deleted.');
    }

    private function validateMaintenance(Request $request): array
    {
        $data = $request->validate([
            'asset_id' => ['required', 'exists:assets,id'],
            'maintenance_type_id' => ['nullable', 'exists:maintenance_types,id'],
            'type' => ['nullable', 'string', 'max:255'],
            'title' => ['required', 'string', 'max:255'],
            'supplier_id' => ['nullable', 'exists:suppliers,id'],
            'start_date' => ['nullable', 'date'],
            'completion_date' => ['nullable', 'date'],
            'cost' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string'],
        ]);
        // Keep the legacy free-text `type` column in sync with the selected type.
        if (! empty($data['maintenance_type_id'])) {
            $data['type'] = MaintenanceType::find($data['maintenance_type_id'])?->name ?? ($data['type'] ?? 'Maintenance');
        } elseif (! empty($data['type'])) {
            $data['maintenance_type_id'] = MaintenanceType::firstOrCreate(['name' => $data['type']])->id;
        }

        return $data;
    }

    private function formData(): array
    {
        return [
            'assets' => Asset::with('model')->orderBy('asset_tag')->get(),
            'suppliers' => Supplier::orderBy('name')->get(),
            'types' => Maintenance::TYPES,
            'maintenanceTypes' => MaintenanceType::orderBy('name')->get(),
        ];
    }
}
