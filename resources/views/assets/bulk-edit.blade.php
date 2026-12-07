<x-app-layout>
    @include('partials.page-header', ['title' => 'Bulk Edit Assets'])
    <div class="bg-white rounded shadow-sm p-6 max-w-3xl">
        <p class="text-sm text-gray-500 mb-4">Applying changes to {{ $assets->count() }} assets: {{ $assets->pluck('asset_tag')->implode(', ') }}. Leave a field empty to keep current values.</p>
        <form method="POST" action="{{ route('assets.bulk-update') }}">
            @csrf
            @foreach ($assets as $asset)<input type="hidden" name="asset_ids[]" value="{{ $asset->id }}">@endforeach
            <div class="grid md:grid-cols-2 gap-4">
                @include('partials.select', ['name' => 'status_id', 'label' => 'Status', 'options' => $statuses->pluck('name', 'id')])
                @include('partials.select', ['name' => 'location_id', 'label' => 'Location', 'options' => $locations->pluck('name', 'id')])
                @include('partials.select', ['name' => 'company_id', 'label' => 'Company', 'options' => $companies->pluck('name', 'id')])
                @include('partials.select', ['name' => 'supplier_id', 'label' => 'Supplier', 'options' => $suppliers->pluck('name', 'id')])
            </div>
            <div class="mt-6 flex gap-3">
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white px-5 py-2 rounded text-sm">Apply to {{ $assets->count() }} Assets</button>
                <a href="{{ route('assets.index') }}" class="px-3 py-2 text-sm text-gray-600 hover:underline">Cancel</a>
            </div>
        </form>
    </div>
</x-app-layout>
