<x-app-layout>
    @include('partials.page-header', ['title' => 'Pending Requests'])
    <div class="bg-white rounded shadow-sm">
        <div class="p-4 border-b flex gap-3 text-sm">
            <a href="{{ route('admin.requests') }}" class="text-[#3c8dbc] hover:underline">Pending only</a>
            <a href="{{ route('admin.requests', ['all' => 1]) }}" class="text-[#3c8dbc] hover:underline">All requests</a>
        </div>
        <table class="min-w-full text-sm">
            <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                <tr><th class="px-4 py-3">Requested By</th><th class="px-4 py-3">Item</th><th class="px-4 py-3">Type</th><th class="px-4 py-3">Qty</th><th class="px-4 py-3">Note</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody class="divide-y">
                @forelse ($requests as $r)
                    <tr>
                        <td class="px-4 py-2">{{ $r->user?->name }}</td>
                        <td class="px-4 py-2 font-medium">{{ $r->itemName() }}</td>
                        <td class="px-4 py-2">{{ ucfirst($r->item_type) }}</td>
                        <td class="px-4 py-2">{{ $r->qty }}</td>
                        <td class="px-4 py-2">{{ $r->note ?? '—' }}</td>
                        <td class="px-4 py-2">{{ ucfirst($r->status) }}</td>
                        <td class="px-4 py-2 text-right whitespace-nowrap">
                            @if ($r->status === 'pending')
                                <form method="POST" action="{{ route('admin.requests.fulfill', $r) }}" class="inline">@csrf<button class="bg-green-600 hover:bg-green-700 text-white text-xs px-3 py-1.5 rounded">Fulfil</button></form>
                                <form method="POST" action="{{ route('admin.requests.cancel', $r) }}" class="inline">@csrf<button class="bg-white border border-red-300 text-red-600 text-xs px-3 py-1.5 rounded">Cancel</button></form>
                            @else
                                <span class="text-gray-400 text-xs">by {{ $r->fulfiller?->name ?? '—' }}</span>
                            @endif
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="7" class="px-4 py-8 text-center text-gray-400">No requests.</td></tr>
                @endforelse
            </tbody>
        </table>
        <div class="p-4">{{ $requests->links() }}</div>
    </div>
</x-app-layout>
