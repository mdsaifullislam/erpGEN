<x-app-layout>
    @include('partials.page-header', ['title' => 'API Tokens'])
    <div class="grid lg:grid-cols-2 gap-6">
        <div class="bg-white rounded shadow-sm p-6 h-fit">
            <h2 class="font-semibold mb-3">Create Token</h2>
            @if ($plainTextToken)
                <div class="bg-yellow-50 border border-yellow-300 rounded p-3 mb-4 text-sm">
                    <p class="font-medium mb-1">Your new token (copy it now — shown only once):</p>
                    <code class="break-all">{{ $plainTextToken }}</code>
                </div>
            @endif
            <form method="POST" action="{{ route('account.api-tokens.store') }}" class="flex gap-2">
                @csrf
                <input type="text" name="name" required placeholder="Token name (e.g. Inventory script)" class="flex-1 rounded border-gray-300 text-sm">
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Create</button>
            </form>
            <p class="text-xs text-gray-400 mt-3">Use the token as <code>Authorization: Bearer &lt;token&gt;</code> against <code>/api/v1/…</code> — see the README for the endpoint list.</p>
        </div>
        <div class="bg-white rounded shadow-sm p-6">
            <h2 class="font-semibold mb-3">Your Tokens</h2>
            <ul class="divide-y text-sm">
                @forelse ($tokens as $token)
                    <li class="py-3 flex justify-between items-center">
                        <div><span class="font-medium">{{ $token->name }}</span>
                            <div class="text-xs text-gray-400">Created {{ $token->created_at->format('M d, Y') }} · Last used {{ $token->last_used_at?->format('M d, Y H:i') ?? 'never' }}</div></div>
                        <form method="POST" action="{{ route('account.api-tokens.destroy', $token->id) }}" onsubmit="return confirm('Revoke this token?')">@csrf @method('DELETE')<button class="text-red-600 hover:underline text-sm">Revoke</button></form>
                    </li>
                @empty
                    <li class="py-6 text-center text-gray-400">No tokens yet.</li>
                @endforelse
            </ul>
        </div>
    </div>
</x-app-layout>
