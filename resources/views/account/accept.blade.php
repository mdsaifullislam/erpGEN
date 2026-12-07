<x-app-layout>
    @include('partials.page-header', ['title' => 'Unaccepted Items'])
    <p class="text-sm text-gray-500 mb-4">Items checked out to you that require your acceptance. Accepting confirms you received the item and agree to the terms; declining returns it to stock.</p>
    <div class="space-y-4">
        @forelse ($acceptances as $acceptance)
            <div class="bg-white rounded shadow-sm p-5">
                <div class="flex flex-wrap justify-between gap-3">
                    <div>
                        <a class="text-[#3c8dbc] hover:underline font-semibold" href="{{ route('assets.show', $acceptance->asset) }}">{{ $acceptance->asset->asset_tag }} — {{ $acceptance->asset->name }}</a>
                        <div class="text-sm text-gray-500">{{ $acceptance->asset->model?->name }} · Status: <span class="font-medium">{{ ucfirst($acceptance->status) }}</span> · {{ $acceptance->created_at->format('M d, Y') }}</div>
                    </div>
                    @if ($acceptance->status === 'accepted')
                        <span class="text-sm text-green-600">Signed by “{{ $acceptance->signature }}” on {{ $acceptance->accepted_at?->format('M d, Y') }}</span>
                    @elseif ($acceptance->status === 'declined')
                        <span class="text-sm text-red-600">Declined{{ $acceptance->note ? ' — '.$acceptance->note : '' }}</span>
                    @endif
                </div>
                @if ($acceptance->status === 'pending')
                    <div class="mt-4 bg-gray-50 border rounded p-4 text-sm whitespace-pre-line">{{ $acceptance->asset->model?->category?->eula_text ?: $defaultEula }}</div>
                    <div class="mt-4 flex flex-wrap gap-6">
                        <form method="POST" action="{{ route('account.accept.store', $acceptance) }}" class="flex gap-2 items-end">
                            @csrf
                            <div>
                                <label class="block text-xs font-medium text-gray-500 mb-1">Type your full name to sign &amp; accept</label>
                                <input type="text" name="signature" required class="rounded border-gray-300 text-sm" placeholder="Your full name">
                            </div>
                            <button class="bg-green-600 hover:bg-green-700 text-white text-sm px-4 py-2 rounded">Accept</button>
                        </form>
                        <form method="POST" action="{{ route('account.accept.decline', $acceptance) }}" class="flex gap-2 items-end" onsubmit="return confirm('Decline this item? It will be checked back in.')">
                            @csrf
                            <div>
                                <label class="block text-xs font-medium text-gray-500 mb-1">Reason (optional)</label>
                                <input type="text" name="note" class="rounded border-gray-300 text-sm">
                            </div>
                            <button class="bg-white border border-red-300 text-red-600 text-sm px-4 py-2 rounded hover:bg-red-50">Decline</button>
                        </form>
                    </div>
                @endif
            </div>
        @empty
            <div class="bg-white rounded shadow-sm p-8 text-center text-gray-400">No items awaiting your acceptance.</div>
        @endforelse
    </div>
    <div class="mt-4">{{ $acceptances->links() }}</div>
</x-app-layout>
