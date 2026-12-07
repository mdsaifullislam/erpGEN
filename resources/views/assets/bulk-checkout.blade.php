<x-app-layout>
    @include('partials.page-header', ['title' => 'Bulk Checkout'])
    <div class="bg-white rounded shadow-sm p-6 max-w-3xl">
        <p class="text-sm text-gray-500 mb-4">{{ $assets->count() }} assets selected: {{ $assets->pluck('asset_tag')->implode(', ') }}. Only assets that are Ready to Deploy will be checked out.</p>
        <form method="POST" action="{{ route('assets.bulk-checkout') }}">
            @csrf
            @foreach ($assets as $asset)<input type="hidden" name="asset_ids[]" value="{{ $asset->id }}">@endforeach
            <div class="grid md:grid-cols-2 gap-4">
                @include('partials.select', ['name' => 'assigned_to', 'label' => 'Checkout To User', 'options' => $users->pluck('name', 'id'), 'required' => true])
                @include('partials.input', ['name' => 'expected_checkin', 'label' => 'Expected Checkin', 'type' => 'date'])
                <div class="md:col-span-2">@include('partials.textarea', ['name' => 'note', 'label' => 'Note'])</div>
            </div>
            <div class="mt-6 flex gap-3">
                <button class="bg-[#e75480] hover:bg-[#d64373] text-white px-5 py-2 rounded text-sm">Checkout All</button>
                <a href="{{ route('assets.index') }}" class="px-3 py-2 text-sm text-gray-600 hover:underline">Cancel</a>
            </div>
        </form>
    </div>
</x-app-layout>
