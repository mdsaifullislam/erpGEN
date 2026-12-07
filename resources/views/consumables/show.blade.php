<x-app-layout>
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 class="text-2xl font-semibold text-gray-800">{{ $consumable->name }}</h1>
        <div class="flex gap-2 items-center">
            <a href="{{ route('consumables.edit', $consumable) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Edit</a>
            @include('partials.delete-form', ['action' => route('consumables.destroy', $consumable)])
        </div>
    </div>

    <div class="grid lg:grid-cols-3 gap-6">
        <div class="bg-white rounded shadow-sm p-6 h-fit">
            @if ($consumable->image)<img src="{{ asset('storage/'.$consumable->image) }}" class="max-h-40 rounded mb-4" alt="">@endif
            <dl class="space-y-3 text-sm">
                <div><dt class="text-gray-500">Item No</dt><dd class="font-medium">{{ $consumable->item_no ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Category</dt><dd class="font-medium">{{ $consumable->category?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Manufacturer</dt><dd class="font-medium">{{ $consumable->manufacturer?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Location</dt><dd class="font-medium">{{ $consumable->location?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Quantity Remaining</dt><dd class="font-medium">{{ $consumable->qty }}</dd></div>
                <div><dt class="text-gray-500">Purchase</dt><dd class="font-medium">{{ $consumable->purchase_date?->format('M d, Y') ?? '—' }} {{ $consumable->purchase_cost !== null ? '· $'.number_format((float) $consumable->purchase_cost, 2) : '' }}</dd></div>
                @if ($consumable->notes)<div><dt class="text-gray-500">Notes</dt><dd class="whitespace-pre-line">{{ $consumable->notes }}</dd></div>@endif
            </dl>

            <hr class="my-5">
            <h3 class="font-semibold mb-3 text-sm">Checkout Consumable</h3>
            <form method="POST" action="{{ route('consumables.checkout', $consumable) }}" class="space-y-3">
                @csrf
                @include('partials.select', ['name' => 'assigned_to', 'label' => 'Checkout to User', 'options' => $users->pluck('name', 'id'), 'required' => true])
                @include('partials.input', ['name' => 'note', 'label' => 'Note'])
                <button class="bg-[#e75480] hover:bg-[#d64373] text-white px-4 py-2 rounded text-sm w-full" @disabled($consumable->qty < 1)>Checkout (uses 1)</button>
                @if ($consumable->qty < 1)<p class="text-xs text-red-600">Out of stock.</p>@endif
            </form>
        </div>

        <div class="lg:col-span-2 bg-white rounded shadow-sm">
            <div class="px-4 py-3 border-b"><h2 class="font-semibold">Checkout History</h2></div>
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr><th class="px-4 py-2">User</th><th class="px-4 py-2">Date</th><th class="px-4 py-2">Note</th></tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($consumable->assignments->sortByDesc('created_at') as $assignment)
                        <tr>
                            <td class="px-4 py-2">{{ $assignment->user?->name }}</td>
                            <td class="px-4 py-2">{{ $assignment->created_at->format('M d, Y H:i') }}</td>
                            <td class="px-4 py-2">{{ $assignment->note ?? '—' }}</td>
                        </tr>
                    @empty
                        <tr><td colspan="3" class="px-4 py-8 text-center text-gray-400">Never checked out.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    </div>
</x-app-layout>
