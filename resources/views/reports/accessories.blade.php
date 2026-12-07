<x-app-layout>
    @include('partials.page-header', ['title' => 'Accessory Report'])
    <div class="bg-white rounded shadow-sm">
        <table class="min-w-full text-sm">
            <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                <tr><th class="px-4 py-3">Accessory</th><th class="px-4 py-3">Category</th><th class="px-4 py-3">Total Qty</th><th class="px-4 py-3">Checked Out</th><th class="px-4 py-3">Remaining</th><th class="px-4 py-3">Total Checkouts</th><th class="px-4 py-3">Currently With</th></tr>
            </thead>
            <tbody class="divide-y">
                @forelse ($accessories as $accessory)
                    <tr>
                        <td class="px-4 py-2 font-medium"><a class="text-[#3c8dbc] hover:underline" href="{{ route('accessories.show', $accessory) }}">{{ $accessory->name }}</a></td>
                        <td class="px-4 py-2">{{ $accessory->category?->name ?? '—' }}</td>
                        <td class="px-4 py-2">{{ $accessory->qty }}</td>
                        <td class="px-4 py-2">{{ $accessory->active_checkouts }}</td>
                        <td class="px-4 py-2">{{ $accessory->remaining }}</td>
                        <td class="px-4 py-2">{{ $accessory->total_checkouts }}</td>
                        <td class="px-4 py-2">{{ $accessory->checkouts->whereNull('checked_in_at')->map(fn ($c) => $c->user?->name)->filter()->implode(', ') ?: '—' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="7" class="px-4 py-8 text-center text-gray-400">No accessories yet.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
</x-app-layout>
