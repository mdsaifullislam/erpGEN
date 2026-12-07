<x-app-layout>
    @include('partials.page-header', ['title' => 'Checkin Asset — '.$asset->asset_tag])
    <div class="bg-white rounded shadow-sm p-6 max-w-2xl">
        <p class="text-sm text-gray-600 mb-4">Checking in <strong>{{ $asset->name }}</strong> from <strong>{{ $asset->assignee()?->name ?? '—' }}</strong>.</p>
        <form method="POST" action="{{ route('assets.checkin', $asset) }}">
            @csrf
            <div class="space-y-4">
                @include('partials.select', ['name' => 'status_id', 'label' => 'New Status', 'options' => $statuses->pluck('name', 'id'), 'selected' => ''])
                @include('partials.textarea', ['name' => 'note', 'label' => 'Checkin Note'])
            </div>
            <div class="mt-6 flex gap-3">
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white px-5 py-2 rounded text-sm">Checkin</button>
                <a href="{{ route('assets.show', $asset) }}" class="px-3 py-2 text-sm text-gray-600 hover:underline">Cancel</a>
            </div>
        </form>
    </div>
</x-app-layout>
