<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\AssetModel;
use App\Models\Category;
use App\Models\Company;
use App\Models\Department;
use App\Models\Depreciation;
use App\Models\Location;
use App\Models\Manufacturer;
use App\Models\StatusLabel;
use App\Models\Supplier;
use App\Models\CustomField;
use App\Models\Fieldset;
use App\Models\MaintenanceType;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

/**
 * Generic CRUD for the Settings entities (Status Labels, Asset Models,
 * Categories, Manufacturers, Suppliers, Departments, Locations,
 * Companies, Depreciations), driven by a per-entity field config.
 */
class SettingsController extends Controller
{
    public static function config(): array
    {
        return [
            'status-labels' => [
                'label' => 'Status Labels', 'model' => StatusLabel::class, 'item_type' => 'status label',
                'fields' => [
                    'name' => ['label' => 'Name', 'type' => 'text', 'required' => true],
                    'type' => ['label' => 'Type', 'type' => 'select', 'options' => ['deployable' => 'Deployable', 'pending' => 'Pending', 'archived' => 'Archived', 'undeployable' => 'Undeployable'], 'required' => true],
                    'color' => ['label' => 'Color', 'type' => 'color'],
                    'notes' => ['label' => 'Notes', 'type' => 'textarea'],
                ],
            ],
            'asset-models' => [
                'label' => 'Asset Models', 'model' => AssetModel::class, 'item_type' => 'asset model',
                'fields' => [
                    'name' => ['label' => 'Model Name', 'type' => 'text', 'required' => true],
                    'model_number' => ['label' => 'Model Number', 'type' => 'text'],
                    'manufacturer_id' => ['label' => 'Manufacturer', 'type' => 'select', 'source' => Manufacturer::class],
                    'category_id' => ['label' => 'Category', 'type' => 'select', 'source' => Category::class],
                    'depreciation_id' => ['label' => 'Depreciation', 'type' => 'select', 'source' => Depreciation::class],
                    'fieldset_id' => ['label' => 'Custom Fieldset', 'type' => 'select', 'source' => Fieldset::class],
                    'requestable' => ['label' => 'Requestable', 'type' => 'select', 'options' => [0 => 'No', 1 => 'Yes']],
                    'notes' => ['label' => 'Notes', 'type' => 'textarea'],
                ],
            ],
            'categories' => [
                'label' => 'Categories', 'model' => Category::class, 'item_type' => 'category',
                'fields' => [
                    'name' => ['label' => 'Name', 'type' => 'text', 'required' => true],
                    'type' => ['label' => 'Type', 'type' => 'select', 'options' => ['asset' => 'Asset', 'license' => 'License', 'accessory' => 'Accessory', 'component' => 'Component', 'consumable' => 'Consumable'], 'required' => true],
                    'require_acceptance' => ['label' => 'Require Acceptance', 'type' => 'select', 'options' => [0 => 'No', 1 => 'Yes']],
                    'eula_text' => ['label' => 'EULA Text (shown on acceptance)', 'type' => 'textarea'],
                ],
            ],
            'manufacturers' => [
                'label' => 'Manufacturers', 'model' => Manufacturer::class, 'item_type' => 'manufacturer',
                'fields' => [
                    'name' => ['label' => 'Name', 'type' => 'text', 'required' => true],
                    'url' => ['label' => 'Website URL', 'type' => 'text'],
                    'support_url' => ['label' => 'Support URL', 'type' => 'text'],
                    'support_email' => ['label' => 'Support Email', 'type' => 'email'],
                    'support_phone' => ['label' => 'Support Phone', 'type' => 'text'],
                ],
            ],
            'suppliers' => [
                'label' => 'Suppliers', 'model' => Supplier::class, 'item_type' => 'supplier',
                'fields' => [
                    'name' => ['label' => 'Name', 'type' => 'text', 'required' => true],
                    'contact_name' => ['label' => 'Contact Name', 'type' => 'text'],
                    'email' => ['label' => 'Email', 'type' => 'email'],
                    'phone' => ['label' => 'Phone', 'type' => 'text'],
                    'address' => ['label' => 'Address', 'type' => 'text'],
                    'city' => ['label' => 'City', 'type' => 'text'],
                    'country' => ['label' => 'Country', 'type' => 'text'],
                    'notes' => ['label' => 'Notes', 'type' => 'textarea'],
                ],
            ],
            'departments' => [
                'label' => 'Departments', 'model' => Department::class, 'item_type' => 'department',
                'fields' => [
                    'name' => ['label' => 'Name', 'type' => 'text', 'required' => true],
                    'location_id' => ['label' => 'Location', 'type' => 'select', 'source' => Location::class],
                    'manager_id' => ['label' => 'Manager', 'type' => 'select', 'source' => User::class],
                ],
            ],
            'locations' => [
                'label' => 'Locations', 'model' => Location::class, 'item_type' => 'location',
                'fields' => [
                    'name' => ['label' => 'Name', 'type' => 'text', 'required' => true],
                    'address' => ['label' => 'Address', 'type' => 'text'],
                    'city' => ['label' => 'City', 'type' => 'text'],
                    'state' => ['label' => 'State', 'type' => 'text'],
                    'country' => ['label' => 'Country', 'type' => 'text'],
                    'zip' => ['label' => 'ZIP / Postcode', 'type' => 'text'],
                ],
            ],
            'companies' => [
                'label' => 'Companies', 'model' => Company::class, 'item_type' => 'company',
                'fields' => [
                    'name' => ['label' => 'Name', 'type' => 'text', 'required' => true],
                ],
            ],
            'fieldsets' => [
                'label' => 'Custom Fieldsets', 'model' => Fieldset::class, 'item_type' => 'fieldset',
                'fields' => [
                    'name' => ['label' => 'Name', 'type' => 'text', 'required' => true],
                    'notes' => ['label' => 'Notes', 'type' => 'textarea'],
                ],
            ],
            'custom-fields' => [
                'label' => 'Custom Fields', 'model' => CustomField::class, 'item_type' => 'custom field',
                'fields' => [
                    'name' => ['label' => 'Name', 'type' => 'text', 'required' => true],
                    'element' => ['label' => 'Element Type', 'type' => 'select', 'options' => CustomField::ELEMENTS, 'required' => true],
                    'format' => ['label' => 'Format / Select Options (comma separated)', 'type' => 'text'],
                    'help_text' => ['label' => 'Help Text', 'type' => 'text'],
                    'fieldset_id' => ['label' => 'Fieldset', 'type' => 'select', 'source' => Fieldset::class],
                    'encrypted' => ['label' => 'Encrypted', 'type' => 'select', 'options' => [0 => 'No', 1 => 'Yes']],
                ],
            ],
            'maintenance-types' => [
                'label' => 'Maintenance Types', 'model' => MaintenanceType::class, 'item_type' => 'maintenance type',
                'fields' => [
                    'name' => ['label' => 'Name', 'type' => 'text', 'required' => true],
                    'color' => ['label' => 'Color', 'type' => 'color'],
                ],
            ],
            'depreciations' => [
                'label' => 'Depreciations', 'model' => Depreciation::class, 'item_type' => 'depreciation',
                'fields' => [
                    'name' => ['label' => 'Name', 'type' => 'text', 'required' => true],
                    'months' => ['label' => 'Months', 'type' => 'number', 'required' => true],
                ],
            ],
        ];
    }

    private function entity(string $entity): array
    {
        $config = static::config();
        abort_unless(isset($config[$entity]), 404);

        return $config[$entity];
    }

    private function selectOptions(array $field): array
    {
        if (isset($field['options'])) {
            return $field['options'];
        }
        if (isset($field['source'])) {
            $model = $field['source'];

            return $model::orderBy('name')->pluck('name', 'id')->all();
        }

        return [];
    }

    public function index(string $entity, Request $request): View
    {
        $cfg = $this->entity($entity);
        $model = $cfg['model'];
        $query = $model::query()->orderBy('name');
        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        return view('settings.index', [
            'entity' => $entity, 'cfg' => $cfg,
            'items' => $query->paginate(25)->withQueryString(),
        ]);
    }

    public function create(string $entity): View
    {
        $cfg = $this->entity($entity);
        $model = $cfg['model'];

        return view('settings.form', [
            'entity' => $entity, 'cfg' => $cfg, 'item' => new $model,
            'options' => $this->allOptions($cfg),
        ]);
    }

    public function store(string $entity, Request $request): RedirectResponse
    {
        $cfg = $this->entity($entity);
        $model = $cfg['model'];
        $item = $model::create($this->validateSettings($cfg, $request));
        ActionLog::record('create', $cfg['item_type'], $item);

        return redirect()->route('settings.index', $entity)->with('success', $cfg['label'].' entry created.');
    }

    public function edit(string $entity, int $id): View
    {
        $cfg = $this->entity($entity);
        $model = $cfg['model'];

        return view('settings.form', [
            'entity' => $entity, 'cfg' => $cfg, 'item' => $model::findOrFail($id),
            'options' => $this->allOptions($cfg),
        ]);
    }

    public function update(string $entity, int $id, Request $request): RedirectResponse
    {
        $cfg = $this->entity($entity);
        $model = $cfg['model'];
        $item = $model::findOrFail($id);
        $item->update($this->validateSettings($cfg, $request));
        ActionLog::record('update', $cfg['item_type'], $item);

        return redirect()->route('settings.index', $entity)->with('success', $cfg['label'].' entry updated.');
    }

    public function destroy(string $entity, int $id): RedirectResponse
    {
        $cfg = $this->entity($entity);
        $model = $cfg['model'];
        $item = $model::findOrFail($id);
        ActionLog::record('delete', $cfg['item_type'], $item->name);
        $item->delete();

        return redirect()->route('settings.index', $entity)->with('success', $cfg['label'].' entry deleted.');
    }

    private function allOptions(array $cfg): array
    {
        $options = [];
        foreach ($cfg['fields'] as $name => $field) {
            if ($field['type'] === 'select') {
                $options[$name] = $this->selectOptions($field);
            }
        }

        return $options;
    }

    private function validateSettings(array $cfg, Request $request): array
    {
        $rules = [];
        foreach ($cfg['fields'] as $name => $field) {
            $rule = [($field['required'] ?? false) ? 'required' : 'nullable'];
            $extra = match ($field['type']) {
                'number' => ['integer', 'min:0'],
                'email' => ['email', 'max:255'],
                'select' => [isset($field['source']) ? 'exists:'.(new $field['source'])->getTable().',id' : 'in:'.implode(',', array_keys($field['options'] ?? []))],
                default => ['string', 'max:1000'],
            };
            $rule = array_merge($rule, $extra);
            if ($field['type'] === 'textarea') {
                $rule = [($field['required'] ?? false) ? 'required' : 'nullable', 'string'];
            }
            $rules[$name] = $rule;
        }

        return $request->validate($rules);
    }
}
