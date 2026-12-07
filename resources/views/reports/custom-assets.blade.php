<x-app-layout>
    @include('partials.page-header', ['title' => 'Custom Asset Report'])
    <div class="bg-white rounded shadow-sm">
        <form method="GET" class="p-4 border-b space-y-4">
            <div>
                <label class="block text-xs font-medium text-gray-500 mb-2">Columns</label>
                <div class="flex flex-wrap gap-x-4 gap-y-1">
                    @foreach ($allColumns as $key => $label)
                        <label class="flex items-center gap-1.5 text-sm"><input type="checkbox" name="columns[]" value="{{ $key }}" @checked(in_array($key, $columns)) class="rounded border-gray-300"> {{ $label }}</label>
                    @endforeach
                </div>
            </div>
            <div class="flex flex-wrap gap-3 items-end">
                <div>
                    <label class="block text-xs font-medium text-gray-500 mb-1">Status</label>
                    <select name="status_id" class="rounded border-gray-300 text-sm"><option value="">All</option>@foreach ($statuses as $s)<option value="{{ $s->id }}" @selected(request('status_id') == $s->id)>{{ $s->name }}</option>@endforeach</select>
                </div>
                <div>
                    <label class="block text-xs font-medium text-gray-500 mb-1">Category</label>
                    <select name="category_id" class="rounded border-gray-300 text-sm"><option value="">All</option>@foreach ($categories as $c)<option value="{{ $c->id }}" @selected(request('category_id') == $c->id)>{{ $c->name }}</option>@endforeach</select>
                </div>
                <div>
                    <label class="block text-xs font-medium text-gray-500 mb-1">Location</label>
                    <select name="location_id" class="rounded border-gray-300 text-sm"><option value="">All</option>@foreach ($locations as $l)<option value="{{ $l->id }}" @selected(request('location_id') == $l->id)>{{ $l->name }}</option>@endforeach</select>
                </div>
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Run Report</button>
                <button name="format" value="csv" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Download CSV</button>
            </div>
        </form>
        <div class="overflow-x-auto">
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr>@foreach ($columns as $col)<th class="px-4 py-3">{{ $allColumns[$col] ?? $col }}</th>@endforeach</tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($rows as $row)
                        <tr>@foreach ($columns as $col)<td class="px-4 py-2">{{ $row[$col] ?? '—' }}</td>@endforeach</tr>
                    @empty
                        <tr><td colspan="{{ count($columns) }}" class="px-4 py-8 text-center text-gray-400">No assets match.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    </div>
</x-app-layout>
