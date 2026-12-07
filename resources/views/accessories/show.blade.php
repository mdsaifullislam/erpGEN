<x-app-layout>
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 class="text-2xl font-semibold text-gray-800">{{ $accessory->name }}</h1>
        <div class="flex gap-2 items-center">
            <a href="{{ route('accessories.edit', $accessory) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Edit</a>
            @include('partials.delete-form', ['action' => route('accessories.destroy', $accessory)])
        </div>
    </div>

    <div class="grid lg:grid-cols-3 gap-6">
        <div class="bg-white rounded shadow-sm p-6 h-fit">
            @if ($accessory->image)<img src="{{ asset('storage/'.$accessory->image) }}" class="max-h-40 rounded mb-4" alt="">@endif
            <dl class="space-y-3 text-sm">
                <div><dt class="text-gray-500">Category</dt><dd class="font-medium">{{ $accessory->category?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Manufacturer</dt><dd class="font-medium">{{ $accessory->manufacturer?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Model Number</dt><dd class="font-medium">{{ $accessory->model_number ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Location</dt><dd class="font-medium">{{ $accessory->location?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Quantity</dt><dd class="font-medium">{{ $accessory->qty }} total · {{ $accessory->remaining }} remaining</dd></div>
                <div><dt class="text-gray-500">Purchase</dt><dd class="font-medium">{{ $accessory->purchase_date?->format('M d, Y') ?? '—' }} {{ $accessory->purchase_cost !== null ? '· $'.number_format((float) $accessory->purchase_cost, 2) : '' }}</dd></div>
                @if ($accessory->notes)<div><dt class="text-gray-500">Notes</dt><dd class="whitespace-pre-line">{{ $accessory->notes }}</dd></div>@endif
            </dl>

            <hr class="my-5">
            <h3 class="font-semibold mb-3 text-sm">Checkout Accessory</h3>
            <form method="POST" action="{{ route('accessories.checkout', $accessory) }}" class="space-y-3">
                @csrf
                @include('partials.select', ['name' => 'assigned_to', 'label' => 'Checkout to User', 'options' => $users->pluck('name', 'id'), 'required' => true])
                @include('partials.input', ['name' => 'note', 'label' => 'Note'])
                <button class="bg-[#e75480] hover:bg-[#d64373] text-white px-4 py-2 rounded text-sm w-full" @disabled($accessory->remaining < 1)>Checkout</button>
                @if ($accessory->remaining < 1)<p class="text-xs text-red-600">No remaining quantity.</p>@endif
            </form>
        </div>

        <div class="lg:col-span-2 bg-white rounded shadow-sm">
            <div class="px-4 py-3 border-b"><h2 class="font-semibold">Checkout History</h2></div>
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr><th class="px-4 py-2">User</th><th class="px-4 py-2">Checked Out</th><th class="px-4 py-2">Checked In</th><th class="px-4 py-2">Note</th><th class="px-4 py-2 text-right">Actions</th></tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($accessory->checkouts->sortByDesc('created_at') as $checkout)
                        <tr>
                            <td class="px-4 py-2">{{ $checkout->user?->name }}</td>
                            <td class="px-4 py-2">{{ $checkout->created_at->format('M d, Y H:i') }}</td>
                            <td class="px-4 py-2">{{ $checkout->checked_in_at?->format('M d, Y H:i') ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $checkout->note ?? '—' }}</td>
                            <td class="px-4 py-2 text-right">
                                @unless ($checkout->checked_in_at)
                                    <form method="POST" action="{{ route('accessories.checkin', [$accessory, $checkout]) }}" class="inline">@csrf<button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-xs px-2.5 py-1.5 rounded">Checkin</button></form>
                                @endunless
                            </td>
                        </tr>
                    @empty
                        <tr><td colspan="5" class="px-4 py-8 text-center text-gray-400">Never checked out.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    </div>
</x-app-layout>
