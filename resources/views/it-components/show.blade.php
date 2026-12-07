<x-app-layout>
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 class="text-2xl font-semibold text-gray-800">{{ $component->name }}</h1>
        <div class="flex gap-2 items-center">
            <a href="{{ route('components.edit', $component) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Edit</a>
            @include('partials.delete-form', ['action' => route('components.destroy', $component)])
        </div>
    </div>

    <div class="grid lg:grid-cols-3 gap-6">
        <div class="bg-white rounded shadow-sm p-6 h-fit">
            <dl class="space-y-3 text-sm">
                <div><dt class="text-gray-500">Serial</dt><dd class="font-medium">{{ $component->serial ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Category</dt><dd class="font-medium">{{ $component->category?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Location</dt><dd class="font-medium">{{ $component->location?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Quantity</dt><dd class="font-medium">{{ $component->qty }} total · {{ $component->assigned_qty }} assigned · {{ $component->remaining }} remaining</dd></div>
                <div><dt class="text-gray-500">Purchase</dt><dd class="font-medium">{{ $component->purchase_date?->format('M d, Y') ?? '—' }} {{ $component->purchase_cost !== null ? '· $'.number_format((float) $component->purchase_cost, 2) : '' }}</dd></div>
                @if ($component->notes)<div><dt class="text-gray-500">Notes</dt><dd class="whitespace-pre-line">{{ $component->notes }}</dd></div>@endif
            </dl>

            <hr class="my-5">
            <h3 class="font-semibold mb-3 text-sm">Assign to Asset</h3>
            <form method="POST" action="{{ route('components.assign', $component) }}" class="space-y-3">
                @csrf
                @include('partials.select', ['name' => 'asset_id', 'label' => 'Asset', 'options' => $assets->mapWithKeys(fn ($a) => [$a->id => $a->asset_tag.' — '.($a->name ?? $a->model?->name)]), 'required' => true])
                @include('partials.input', ['name' => 'assigned_qty', 'label' => 'Quantity', 'type' => 'number', 'min' => '1', 'value' => 1, 'required' => true])
                <button class="bg-[#e75480] hover:bg-[#d64373] text-white px-4 py-2 rounded text-sm w-full" @disabled($component->remaining < 1)>Assign</button>
                @if ($component->remaining < 1)<p class="text-xs text-red-600">No remaining quantity.</p>@endif
            </form>
        </div>

        <div class="lg:col-span-2 bg-white rounded shadow-sm">
            <div class="px-4 py-3 border-b"><h2 class="font-semibold">Assigned Assets</h2></div>
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr><th class="px-4 py-2">Asset Tag</th><th class="px-4 py-2">Asset</th><th class="px-4 py-2">Qty</th><th class="px-4 py-2 text-right">Actions</th></tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($component->assets as $asset)
                        <tr>
                            <td class="px-4 py-2"><a class="text-[#3c8dbc] hover:underline" href="{{ route('assets.show', $asset) }}">{{ $asset->asset_tag }}</a></td>
                            <td class="px-4 py-2">{{ $asset->name }}</td>
                            <td class="px-4 py-2">{{ $asset->pivot->assigned_qty }}</td>
                            <td class="px-4 py-2 text-right">
                                <form method="POST" action="{{ route('components.unassign', [$component, $asset]) }}" class="inline" onsubmit="return confirm('Unassign this component from the asset?')">
                                    @csrf @method('DELETE')
                                    <button class="text-red-600 hover:underline text-sm">Unassign</button>
                                </form>
                            </td>
                        </tr>
                    @empty
                        <tr><td colspan="4" class="px-4 py-8 text-center text-gray-400">Not assigned to any assets.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    </div>
</x-app-layout>
