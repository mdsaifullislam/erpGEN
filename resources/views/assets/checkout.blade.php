<x-app-layout>
    @include('partials.page-header', ['title' => 'Checkout Asset — '.$asset->asset_tag])
    <div class="bg-white rounded shadow-sm p-6 max-w-2xl">
        <p class="text-sm text-gray-600 mb-4">Checking out <strong>{{ $asset->name }}</strong> ({{ $asset->model?->name }}). Current status: @include('partials.status-badge', ['status' => $asset->status])</p>
        <form method="POST" action="{{ route('assets.checkout', $asset) }}" x-data="{ type: 'user' }">
            @csrf
            <div class="space-y-4">
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">Checkout To</label>
                    <select name="checkout_to_type" x-model="type" class="w-full rounded border-gray-300 text-sm">
                        <option value="user">User</option>
                        <option value="location">Location</option>
                        <option value="asset">Asset</option>
                    </select>
                </div>
                <div x-show="type==='user'">
                    <label class="block text-sm font-medium text-gray-700 mb-1">User</label>
                    <select name="assigned_to" x-bind:disabled="type!=='user'" class="w-full rounded border-gray-300 text-sm">
                        @foreach ($users as $u)<option value="{{ $u->id }}" @selected((string) ($preselectUser ?? '') === (string) $u->id)>{{ $u->name }} ({{ $u->email }})</option>@endforeach
                    </select>
                </div>
                <div x-show="type==='location'" x-cloak>
                    <label class="block text-sm font-medium text-gray-700 mb-1">Location</label>
                    <select name="assigned_to" x-bind:disabled="type!=='location'" class="w-full rounded border-gray-300 text-sm">
                        @foreach ($locations as $l)<option value="{{ $l->id }}">{{ $l->name }}</option>@endforeach
                    </select>
                </div>
                <div x-show="type==='asset'" x-cloak>
                    <label class="block text-sm font-medium text-gray-700 mb-1">Asset</label>
                    <select name="assigned_to" x-bind:disabled="type!=='asset'" class="w-full rounded border-gray-300 text-sm">
                        @foreach ($assets as $a)<option value="{{ $a->id }}">{{ $a->asset_tag }} — {{ $a->name }}</option>@endforeach
                    </select>
                </div>
                @include('partials.input', ['name' => 'expected_checkin', 'label' => 'Expected Checkin Date', 'type' => 'date'])
                @include('partials.textarea', ['name' => 'note', 'label' => 'Checkout Note'])
            </div>
            <div class="mt-6 flex gap-3">
                <button class="bg-[#e75480] hover:bg-[#d64373] text-white px-5 py-2 rounded text-sm">Checkout</button>
                <a href="{{ route('assets.show', $asset) }}" class="px-3 py-2 text-sm text-gray-600 hover:underline">Cancel</a>
            </div>
        </form>
    </div>
</x-app-layout>
