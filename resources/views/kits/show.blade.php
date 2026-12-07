<x-app-layout>
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 class="text-2xl font-semibold text-gray-800">{{ $kit->name }}</h1>
        <div class="flex gap-2">
            <a href="{{ route('kits.edit', $kit) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Edit</a>
            @include('partials.delete-form', ['action' => route('kits.destroy', $kit)])
        </div>
    </div>

    <div class="grid lg:grid-cols-3 gap-6">
        <div class="bg-white rounded shadow-sm p-6 lg:col-span-2">
            <h2 class="font-semibold mb-3">Kit Contents</h2>
            <ul class="divide-y text-sm">
                @forelse ($kit->items as $item)
                    <li class="py-2 flex justify-between"><span>{{ $item->itemName() }}</span><span class="text-gray-500">{{ ucfirst($item->item_type) }} × {{ $item->qty }}</span></li>
                @empty
                    <li class="py-6 text-center text-gray-400">This kit has no contents yet.</li>
                @endforelse
            </ul>
            @if ($kit->notes)<p class="text-sm text-gray-500 mt-4 whitespace-pre-line">{{ $kit->notes }}</p>@endif
        </div>

        <div class="bg-white rounded shadow-sm p-6 h-fit">
            <h2 class="font-semibold mb-3">Checkout Kit</h2>
            <form method="POST" action="{{ route('kits.checkout', $kit) }}" class="space-y-4">
                @csrf
                @include('partials.select', ['name' => 'assigned_to', 'label' => 'Checkout To User', 'options' => $users->pluck('name', 'id'), 'required' => true])
                @include('partials.input', ['name' => 'expected_checkin', 'label' => 'Expected Checkin', 'type' => 'date'])
                @include('partials.textarea', ['name' => 'note', 'label' => 'Note'])
                <button class="w-full bg-[#e75480] hover:bg-[#d64373] text-white px-4 py-2 rounded text-sm">Checkout Kit to User</button>
            </form>
            <p class="text-xs text-gray-400 mt-3">Deploys real assets matching the kit's models, license seats, accessories and consumables. Shortages are reported after checkout.</p>
        </div>
    </div>
</x-app-layout>
