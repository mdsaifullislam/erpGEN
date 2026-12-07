<div class="grid md:grid-cols-2 gap-4">
    @include('partials.input', ['name' => 'name', 'label' => 'Kit Name', 'value' => $kit->name, 'required' => true])
    @include('partials.select', ['name' => 'category_id', 'label' => 'Category', 'options' => $categories->pluck('name', 'id'), 'selected' => $kit->category_id])
    <div class="md:col-span-2">@include('partials.textarea', ['name' => 'notes', 'label' => 'Notes', 'value' => $kit->notes])</div>
</div>

<h3 class="font-semibold text-gray-700 mt-6 mb-2">Kit Contents</h3>
<p class="text-sm text-gray-400 mb-4">Set a quantity for each item to include it in the kit. Leave at 0 to exclude.</p>
@php
    $existing = $kit->exists ? $kit->items->groupBy('item_type')->map(fn ($g) => $g->pluck('qty', 'item_id')) : collect();
    $groups = [
        ['Asset Models', 'model', $models],
        ['Licenses (seats)', 'license', $licenses],
        ['Accessories', 'accessory', $accessories],
        ['Consumables', 'consumable', $consumables],
        ['Components', 'component', $components],
    ];
@endphp
<div class="grid md:grid-cols-2 gap-6">
    @foreach ($groups as [$label, $type, $collection])
        <div>
            <h4 class="text-sm font-semibold text-gray-600 mb-2">{{ $label }}</h4>
            <div class="space-y-2 max-h-56 overflow-y-auto border rounded p-3">
                @forelse ($collection as $entry)
                    <div class="flex items-center justify-between gap-3 text-sm">
                        <span>{{ $entry->name }}</span>
                        <input type="number" min="0" name="items[{{ $type }}][{{ $entry->id }}]" value="{{ old('items.'.$type.'.'.$entry->id, $existing[$type][$entry->id] ?? 0) }}" class="w-20 rounded border-gray-300 text-sm">
                    </div>
                @empty
                    <p class="text-sm text-gray-400">None available.</p>
                @endforelse
            </div>
        </div>
    @endforeach
</div>
