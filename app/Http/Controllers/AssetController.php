<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\AssetFile;
use App\Models\AssetModel;
use App\Models\Category;
use App\Models\Company;
use App\Models\CustomField;
use App\Models\Location;
use App\Models\StatusLabel;
use App\Models\Supplier;
use App\Models\User;
use App\Services\CheckoutService;
use App\Support\CsvExport;
use App\Support\Settings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AssetController extends Controller
{
    public function __construct(private CheckoutService $checkoutService) {}

    /** Shared, filterable asset query used by the list and the CSV export. */
    private function filteredQuery(Request $request)
    {
        $query = Asset::with(['model.category', 'model.manufacturer', 'status', 'location', 'assignedUser', 'assignedLocation', 'assignedAsset'])
            ->latest();

        if ($request->input('deleted')) {
            $query->onlyTrashed();
        }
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
        if ($request->input('audit_due')) {
            $query->whereNotNull('next_audit_date')->where('next_audit_date', '<=', now()->addDays(30));
        }

        return $query;
    }

    public function index(Request $request): View
    {
        $assets = $this->filteredQuery($request)->paginate(Settings::perPage())->withQueryString();

        return view('assets.index', [
            'assets' => $assets,
            'statuses' => StatusLabel::orderBy('name')->get(),
            'categories' => Category::where('type', 'asset')->orderBy('name')->get(),
            'models' => AssetModel::orderBy('name')->get(),
            'locations' => Location::orderBy('name')->get(),
            'companies' => Company::orderBy('name')->get(),
            'title' => $this->listTitle($request),
        ]);
    }

    private function listTitle(Request $request): string
    {
        if ($request->input('deleted')) {
            return 'Deleted Assets';
        }
        if ($request->input('deployed')) {
            return 'Deployed Assets';
        }
        if ($type = $request->input('status_type')) {
            return ucfirst($type === 'deployable' ? 'Ready to Deploy' : $type).' Assets';
        }

        return 'All Assets';
    }

    public function export(Request $request): StreamedResponse
    {
        $fields = CustomField::orderBy('name')->get();
        $headers = array_merge(
            ['Asset Tag', 'Name', 'Serial', 'Model', 'Category', 'Manufacturer', 'Status', 'Location', 'Company', 'Supplier', 'Purchase Date', 'Purchase Cost', 'Current Value', 'Order Number', 'Warranty (months)', 'Checked Out To', 'Last Audit', 'Next Audit'],
            $fields->pluck('name')->all()
        );
        $assets = $this->filteredQuery($request)->with('customFieldValues')->get();
        $rows = $assets->map(function ($a) use ($fields) {
            $base = [
                $a->asset_tag, $a->name, $a->serial, $a->model?->name, $a->model?->category?->name,
                $a->model?->manufacturer?->name, $a->status?->name, $a->location?->name, $a->company?->name,
                $a->supplier?->name, $a->purchase_date?->format('Y-m-d'), $a->purchase_cost,
                $a->depreciatedValue(), $a->order_number, $a->warranty_months, $a->assignee()?->name,
                $a->last_audit_date?->format('Y-m-d'), $a->next_audit_date?->format('Y-m-d'),
            ];
            foreach ($fields as $f) {
                $base[] = $a->customFieldValue($f);
            }

            return $base;
        });

        return CsvExport::download('assets.csv', $headers, $rows);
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
        $data['image'] = $this->storeImage($request);
        $data['requestable'] = $request->boolean('requestable');
        $asset = Asset::create($data);
        $asset->update(['archived' => $asset->status?->type === 'archived']);
        $this->syncCustomFields($request, $asset);
        ActionLog::record('create', 'asset', $asset);

        return redirect()->route('assets.show', $asset)->with('success', 'Asset created.');
    }

    public function show(Asset $asset): View
    {
        $asset->load(['model.category', 'model.manufacturer', 'model.depreciation', 'status', 'company', 'supplier', 'location', 'maintenances.supplier', 'components', 'licenseSeats.license', 'files.uploader', 'customFieldValues.customField', 'acceptances.user']);
        $history = ActionLog::where('item_type', 'asset')->where('item_id', $asset->id)
            ->orWhere(fn ($q) => $q->where('target_type', 'asset')->where('target_id', $asset->id))
            ->with('user')->latest()->paginate(25);

        return view('assets.show', compact('asset', 'history'));
    }

    public function edit(Asset $asset): View
    {
        return view('assets.edit', ['asset' => $asset, 'nextTag' => $asset->asset_tag] + $this->formData($asset));
    }

    public function update(Request $request, Asset $asset): RedirectResponse
    {
        $data = $this->validateAsset($request, $asset);
        if ($request->hasFile('image')) {
            $data['image'] = $this->storeImage($request);
        }
        $data['requestable'] = $request->boolean('requestable');
        $asset->update($data);
        $asset->update(['archived' => $asset->status?->type === 'archived']);
        $this->syncCustomFields($request, $asset);
        ActionLog::record('update', 'asset', $asset);

        return redirect()->route('assets.show', $asset)->with('success', 'Asset updated.');
    }

    public function destroy(Asset $asset): RedirectResponse
    {
        ActionLog::record('delete', 'asset', $asset->asset_tag.' '.$asset->name);
        $asset->delete();

        return redirect()->route('assets.index')->with('success', 'Asset deleted (can be restored from Deleted Assets).');
    }

    public function restore(int $id): RedirectResponse
    {
        $asset = Asset::onlyTrashed()->findOrFail($id);
        $asset->restore();
        ActionLog::record('restore', 'asset', $asset);

        return redirect()->route('assets.index', ['deleted' => 1])->with('success', 'Asset restored.');
    }

    public function forceDelete(int $id): RedirectResponse
    {
        $asset = Asset::onlyTrashed()->findOrFail($id);
        ActionLog::record('force delete', 'asset', $asset->asset_tag.' '.$asset->name);
        $asset->forceDelete();

        return redirect()->route('assets.index', ['deleted' => 1])->with('success', 'Asset permanently deleted.');
    }

    /** Duplicate an asset with a fresh asset tag. */
    public function clone(Asset $asset): RedirectResponse
    {
        $copy = $asset->replicate(['asset_tag', 'assigned_type', 'assigned_to', 'checkout_counter', 'last_checkout', 'last_checkin', 'expected_checkin']);
        $copy->asset_tag = Asset::nextAssetTag();
        $copy->checkout_counter = 0;
        if ($copy->status?->type === 'undeployable') {
            $copy->status_id = StatusLabel::where('type', 'deployable')->value('id') ?? $copy->status_id;
        }
        $copy->save();
        foreach ($asset->customFieldValues as $value) {
            $copy->customFieldValues()->create(['custom_field_id' => $value->custom_field_id, 'value' => $value->value]);
        }
        ActionLog::record('clone', 'asset', $copy, $asset, 'asset');

        return redirect()->route('assets.edit', $copy)->with('success', 'Asset cloned as '.$copy->asset_tag.'. Review and save.');
    }

    // ---------- Bulk operations ----------

    public function bulkEdit(Request $request)
    {
        $ids = $this->bulkIds($request);
        if (empty($ids)) {
            return redirect()->route('assets.index')->with('error', 'Select at least one asset first.');
        }

        return view('assets.bulk-edit', [
            'assets' => Asset::whereIn('id', $ids)->orderBy('asset_tag')->get(),
            'statuses' => StatusLabel::orderBy('name')->get(),
            'locations' => Location::orderBy('name')->get(),
            'companies' => Company::orderBy('name')->get(),
            'suppliers' => Supplier::orderBy('name')->get(),
        ]);
    }

    public function bulkUpdate(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'asset_ids' => ['required', 'array'],
            'status_id' => ['nullable', 'exists:status_labels,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'company_id' => ['nullable', 'exists:companies,id'],
            'supplier_id' => ['nullable', 'exists:suppliers,id'],
        ]);
        $updates = array_filter([
            'status_id' => $data['status_id'] ?? null,
            'location_id' => $data['location_id'] ?? null,
            'company_id' => $data['company_id'] ?? null,
            'supplier_id' => $data['supplier_id'] ?? null,
        ], fn ($v) => $v !== null);
        $count = 0;
        foreach (Asset::whereIn('id', $data['asset_ids'])->get() as $asset) {
            if ($updates) {
                $asset->update($updates);
                $asset->update(['archived' => $asset->status?->type === 'archived']);
            }
            ActionLog::record('bulk update', 'asset', $asset);
            $count++;
        }

        return redirect()->route('assets.index')->with('success', "Bulk edit applied to {$count} assets.");
    }

    public function bulkCheckoutForm(Request $request)
    {
        $ids = $this->bulkIds($request);
        if (empty($ids)) {
            return redirect()->route('assets.index')->with('error', 'Select at least one asset first.');
        }

        return view('assets.bulk-checkout', [
            'assets' => Asset::whereIn('id', $ids)->orderBy('asset_tag')->get(),
            'users' => User::orderBy('name')->get(),
        ]);
    }

    public function bulkCheckout(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'asset_ids' => ['required', 'array'],
            'assigned_to' => ['required', 'exists:users,id'],
            'expected_checkin' => ['nullable', 'date'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);
        $user = User::findOrFail($data['assigned_to']);
        $done = 0;
        $skipped = 0;
        foreach (Asset::whereIn('id', $data['asset_ids'])->get() as $asset) {
            if ($asset->available_for_checkout) {
                $this->checkoutService->checkout($asset, 'user', $user, $data['expected_checkin'] ?? null, $data['note'] ?? null);
                $done++;
            } else {
                $skipped++;
            }
        }

        return redirect()->route('assets.index')->with('success', "Checked out {$done} assets to {$user->name}.".($skipped ? " {$skipped} skipped (not deployable)." : ''));
    }

    public function bulkDelete(Request $request): RedirectResponse
    {
        $ids = $this->bulkIds($request);
        $count = 0;
        foreach (Asset::whereIn('id', $ids)->get() as $asset) {
            ActionLog::record('delete', 'asset', $asset->asset_tag.' '.$asset->name);
            $asset->delete();
            $count++;
        }

        return redirect()->route('assets.index')->with('success', "Deleted {$count} assets (restorable from Deleted Assets).");
    }

    private function bulkIds(Request $request): array
    {
        $ids = $request->input('asset_ids', $request->input('ids', []));
        if (is_string($ids)) {
            $ids = explode(',', $ids);
        }

        return collect($ids)->map(fn ($i) => (int) $i)->filter()->values()->all();
    }

    // ---------- Audit ----------

    public function audit(Asset $asset): RedirectResponse
    {
        $months = Settings::int('audit_interval_months', 12);
        $asset->update([
            'last_audit_date' => now()->toDateString(),
            'next_audit_date' => now()->addMonths($months)->toDateString(),
        ]);
        ActionLog::record('audit', 'asset', $asset);

        return back()->with('success', 'Asset audited. Next audit due '.$asset->next_audit_date->format('M d, Y').'.');
    }

    // ---------- Files ----------

    public function uploadFile(Request $request, Asset $asset): RedirectResponse
    {
        $data = $request->validate([
            'attachment' => ['required', 'file', 'max:10240'],
            'name' => ['nullable', 'string', 'max:255'],
        ]);
        $file = $data['attachment'];
        $path = $file->store('assets/'.$asset->id.'/files', 'public');
        AssetFile::create([
            'asset_id' => $asset->id,
            'name' => $data['name'] ?? $file->getClientOriginalName(),
            'file_path' => $path,
            'uploaded_by' => auth()->id(),
        ]);
        ActionLog::record('upload file', 'asset', $asset);

        return back()->with('success', 'File uploaded.');
    }

    public function downloadFile(Asset $asset, AssetFile $file)
    {
        abort_unless($file->asset_id === $asset->id, 404);

        return Storage::disk('public')->download($file->file_path, $file->name);
    }

    public function deleteFile(Asset $asset, AssetFile $file): RedirectResponse
    {
        abort_unless($file->asset_id === $asset->id, 404);
        Storage::disk('public')->delete($file->file_path);
        $file->delete();
        ActionLog::record('delete file', 'asset', $asset);

        return back()->with('success', 'File deleted.');
    }

    // ---------- Checkout / checkin ----------

    public function checkoutForm(Asset $asset, Request $request): View
    {
        return view('assets.checkout', [
            'asset' => $asset,
            'users' => User::orderBy('name')->get(),
            'locations' => Location::orderBy('name')->get(),
            'assets' => Asset::whereNull('assigned_to')->where('id', '!=', $asset->id)->orderBy('asset_tag')->get(),
            'preselectUser' => $request->input('user'),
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
        $target = $this->checkoutService->resolveTarget($data['checkout_to_type'], (int) $data['assigned_to']);
        $this->checkoutService->checkout($asset, $data['checkout_to_type'], $target, $data['expected_checkin'] ?? null, $data['note'] ?? null, $data['status_id'] ?? null);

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
        $this->checkoutService->checkin($asset, $data['status_id'] ?? null, $data['location_id'] ?? null, $data['note'] ?? null);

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

    // ---------- Helpers ----------

    private function storeImage(Request $request): ?string
    {
        if ($request->hasFile('image')) {
            return $request->file('image')->store('assets/images', 'public');
        }

        return null;
    }

    private function syncCustomFields(Request $request, Asset $asset): void
    {
        $values = $request->input('custom_fields', []);
        if (! is_array($values)) {
            return;
        }
        foreach ($values as $fieldId => $value) {
            $asset->customFieldValues()->updateOrCreate(
                ['custom_field_id' => (int) $fieldId],
                ['value' => is_array($value) ? implode(',', $value) : $value]
            );
        }
    }

    private function validateAsset(Request $request, ?Asset $asset = null): array
    {
        $data = $request->validate([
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
            'image' => ['nullable', 'image', 'max:5120'],
        ]);
        unset($data['image']); // handled separately via storeImage()

        return $data;
    }

    private function formData(?Asset $asset = null): array
    {
        return [
            'models' => AssetModel::with(['manufacturer', 'category'])->orderBy('name')->get(),
            'statuses' => StatusLabel::orderBy('name')->get(),
            'companies' => Company::orderBy('name')->get(),
            'suppliers' => Supplier::orderBy('name')->get(),
            'locations' => Location::orderBy('name')->get(),
            'customFields' => $asset?->applicableCustomFields() ?? CustomField::orderBy('name')->get(),
        ];
    }
}
