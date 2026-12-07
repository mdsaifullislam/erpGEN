<x-app-layout>
    @include('partials.page-header', ['title' => 'My Requests'])
    <div class="bg-white rounded shadow-sm">
        <table class="min-w-full text-sm">
            <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                <tr><th class="px-4 py-3">Item</th><th class="px-4 py-3">Type</th><th class="px-4 py-3">Qty</th><th class="px-4 py-3">Note</th><th class="px-4 py-3">Status</th><th class="px-4 py-3">Requested</th></tr>
            </thead>
            <tbody class="divide-y">
                @forelse ($requests as $r)
                    <tr>
                        <td class="px-4 py-2 font-medium">{{ $r->itemName() }}</td>
                        <td class="px-4 py-2">{{ ucfirst($r->item_type) }}</td>
                        <td class="px-4 py-2">{{ $r->qty }}</td>
                        <td class="px-4 py-2">{{ $r->note ?? '—' }}</td>
                        <td class="px-4 py-2"><span class="px-2 py-0.5 rounded-full text-xs font-semibold {{ $r->status === 'fulfilled' ? 'bg-green-100 text-green-700' : ($r->status === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700') }}">{{ ucfirst($r->status) }}</span></td>
                        <td class="px-4 py-2">{{ $r->created_at->format('M d, Y') }}</td>
                    </tr>
                @empty
                    <tr><td colspan="6" class="px-4 py-8 text-center text-gray-400">You have not requested anything yet. Browse <a class="text-[#3c8dbc] hover:underline" href="{{ route('account.requestable') }}">Requestable Items</a>.</td></tr>
                @endforelse
            </tbody>
        </table>
        <div class="p-4">{{ $requests->links() }}</div>
    </div>
</x-app-layout>
