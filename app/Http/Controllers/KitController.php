<?php

namespace App\Http\Controllers;

use App\Models\Accessory;
use App\Models\AccessoryCheckout;
use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\AssetModel;
use App\Models\Category;
use App\Models\Component;
use App\Models\Consumable;
use App\Models\ConsumableAssignment;
use App\Models\Kit;
use App\Models\License;
use App\Models\User;
use App\Services\CheckoutService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\View\View;

class KitController extends Controller
{
    public function __construct(private CheckoutService $checkoutService) {}

    public function index(Request $request): View
    {
        $query = Kit::with(['category', 'items'])->latest();
        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        return view('kits.index', ['kits' => $query->paginate(25)->withQueryString()]);
    }

    public function create(): View
    {
        return view('kits.create', ['kit' => new Kit] + $this->formData());
    }

    public function store(Request $request): RedirectResponse
    {
        $kit = Kit::create($this->validateKit($request));
        $this->syncItems($request, $kit);
        ActionLog::record('create', 'kit', $kit);

        return redirect()->route('kits.show', $kit)->with('success', 'Predefined kit created.');
    }

    public function show(Kit $kit): View
    {
        $kit->load('items');

        return view('kits.show', [
            'kit' => $kit,
            'users' => User::orderBy('name')->get(),
        ]);
    }

    public function edit(Kit $kit): View
    {
        $kit->load('items');

        return view('kits.edit', ['kit' => $kit] + $this->formData());
    }

    public function update(Request $request, Kit $kit): RedirectResponse
    {
        $kit->update($this->validateKit($request));
        $this->syncItems($request, $kit);
        ActionLog::record('update', 'kit', $kit);

        return redirect()->route('kits.show', $kit)->with('success', 'Predefined kit updated.');
    }

    public function destroy(Kit $kit): RedirectResponse
    {
        ActionLog::record('delete', 'kit', $kit->name);
        $kit->delete();

        return redirect()->route('kits.index')->with('success', 'Predefined kit deleted.');
    }

    /**
     * One-click kit checkout: deploys real assets matching the kit's models,
     * license seats, accessories and consumables to the chosen user.
     */
    public function checkout(Request $request, Kit $kit): RedirectResponse
    {
        $data = $request->validate([
            'assigned_to' => ['required', 'exists:users,id'],
            'expected_checkin' => ['nullable', 'date'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);
        $user = User::findOrFail($data['assigned_to']);
        $kit->load('items');
        $done = [];
        $missing = [];
        $firstAsset = null;

        foreach ($kit->items as $item) {
            switch ($item->item_type) {
                case 'model':
                    $assets = Asset::where('model_id', $item->item_id)
                        ->whereNull('assigned_to')->where('archived', false)
                        ->whereHas('status', fn ($q) => $q->where('type', 'deployable'))
                        ->orderBy('asset_tag')->take($item->qty)->get();
                    foreach ($assets as $asset) {
                        $this->checkoutService->checkout($asset, 'user', $user, $data['expected_checkin'] ?? null, $data['note'] ?? ('Kit: '.$kit->name));
                        $done[] = 'Asset '.$asset->asset_tag;
                        $firstAsset ??= $asset;
                    }
                    if ($assets->count() < $item->qty) {
                        $missing[] = ($item->qty - $assets->count()).' × '.$item->itemName().' (no deployable asset available)';
                    }
                    break;

                case 'license':
                    $license = License::find($item->item_id);
                    if (! $license) {
                        break;
                    }
                    $seats = $license->licenseSeats()->whereNull('assigned_to')->whereNull('asset_id')->take($item->qty)->get();
                    foreach ($seats as $seat) {
                        $seat->update(['assigned_to' => $user->id]);
                        ActionLog::record('checkout', 'license', $license, $user, 'user', 'Kit: '.$kit->name);
                        $done[] = 'License seat: '.$license->name;
                    }
                    if ($seats->count() < $item->qty) {
                        $missing[] = ($item->qty - $seats->count()).' × '.$license->name.' seat (none free)';
                    }
                    break;

                case 'accessory':
                    $accessory = Accessory::find($item->item_id);
                    if (! $accessory) {
                        break;
                    }
                    $qty = min($item->qty, $accessory->remaining);
                    for ($i = 0; $i < $qty; $i++) {
                        AccessoryCheckout::create(['accessory_id' => $accessory->id, 'assigned_to' => $user->id, 'created_by' => auth()->id(), 'note' => 'Kit: '.$kit->name]);
                    }
                    if ($qty > 0) {
                        ActionLog::record('checkout', 'accessory', $accessory, $user, 'user', 'Kit: '.$kit->name.' ×'.$qty);
                        $done[] = $qty.' × '.$accessory->name;
                    }
                    if ($qty < $item->qty) {
                        $missing[] = ($item->qty - $qty).' × '.$accessory->name.' (out of stock)';
                    }
                    break;

                case 'consumable':
                    $consumable = Consumable::find($item->item_id);
                    if (! $consumable) {
                        break;
                    }
                    $qty = min($item->qty, $consumable->qty);
                    for ($i = 0; $i < $qty; $i++) {
                        ConsumableAssignment::create(['consumable_id' => $consumable->id, 'assigned_to' => $user->id, 'created_by' => auth()->id(), 'note' => 'Kit: '.$kit->name]);
                    }
                    if ($qty > 0) {
                        $consumable->decrement('qty', $qty);
                        ActionLog::record('checkout', 'consumable', $consumable, $user, 'user', 'Kit: '.$kit->name.' ×'.$qty);
                        $done[] = $qty.' × '.$consumable->name;
                    }
                    if ($qty < $item->qty) {
                        $missing[] = ($item->qty - $qty).' × '.$consumable->name.' (out of stock)';
                    }
                    break;

                case 'component':
                    $component = Component::find($item->item_id);
                    if (! $component) {
                        break;
                    }
                    if ($firstAsset && $item->qty <= $component->remaining) {
                        $existing = DB::table('component_assets')->where('component_id', $component->id)->where('asset_id', $firstAsset->id)->first();
                        if ($existing) {
                            DB::table('component_assets')->where('id', $existing->id)->update(['assigned_qty' => $existing->assigned_qty + $item->qty, 'updated_at' => now()]);
                        } else {
                            $component->assets()->attach($firstAsset->id, ['assigned_qty' => $item->qty, 'created_by' => auth()->id()]);
                        }
                        ActionLog::record('assign', 'component', $component, $firstAsset, 'asset', 'Kit: '.$kit->name);
                        $done[] = $item->qty.' × '.$component->name.' (into asset '.$firstAsset->asset_tag.')';
                    } else {
                        $missing[] = $item->qty.' × '.$component->name.' (needs a checked-out asset in the kit / insufficient stock)';
                    }
                    break;
            }
        }

        ActionLog::record('checkout', 'kit', $kit, $user, 'user', implode('; ', $done));

        $message = 'Kit "'.$kit->name.'" checked out to '.$user->name.': '.(count($done) ? implode(', ', $done) : 'nothing could be fulfilled').'.';
        if ($missing) {
            return redirect()->route('kits.show', $kit)->with('error', $message.' Missing: '.implode('; ', $missing));
        }

        return redirect()->route('kits.show', $kit)->with('success', $message);
    }

    private function validateKit(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category_id' => ['nullable', 'exists:categories,id'],
            'notes' => ['nullable', 'string'],
        ]);
    }

    /** Kit contents arrive as items[type][item_id] = qty. */
    private function syncItems(Request $request, Kit $kit): void
    {
        $kit->items()->delete();
        foreach ((array) $request->input('items', []) as $type => $entries) {
            foreach ((array) $entries as $itemId => $qty) {
                $qty = (int) $qty;
                if ($qty > 0) {
                    $kit->items()->create(['item_type' => $type, 'item_id' => (int) $itemId, 'qty' => $qty]);
                }
            }
        }
    }

    private function formData(): array
    {
        return [
            'categories' => Category::where('type', 'asset')->orderBy('name')->get(),
            'models' => AssetModel::orderBy('name')->get(),
            'licenses' => License::orderBy('name')->get(),
            'accessories' => Accessory::orderBy('name')->get(),
            'consumables' => Consumable::orderBy('name')->get(),
            'components' => Component::orderBy('name')->get(),
        ];
    }
}
