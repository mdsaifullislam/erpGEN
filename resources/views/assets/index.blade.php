<x-app-layout>
    @include('partials.page-header', ['title' => $title ?? 'All Assets', 'action' => route('assets.create'), 'actionLabel' => 'Create New Asset'])

    <div class="bg-white rounded shadow-sm">
        <form method="GET" class="p-4 border-b flex flex-wrap gap-3 items-end">
            <div class="flex-1 min-w-[200px]">
                <label class="block text-xs font-medium text-gray-500 mb-1">Search (tag, name, serial)</label>
                <input type="text" name="search" value="{{ request('search') }}" class="w-full rounded border-gray-300 text-sm focus:border-[#3c8dbc] focus:ring-[#3c8dbc]" placeholder="Search assets...">
            </div>
            <div>
                <label class="block text-xs font-medium text-gray-500 mb-1">Status</label>
                <select name="status_id" class="rounded border-gray-300 text-sm">
                    <option value="">All</option>
                    @foreach ($statuses as $s)<option value="{{ $s->id }}" @selected(request('status_id') == $s->id)>{{ $s->name }}</option>@endforeach
                </select>
            </div>
            <div>
                <label class="block text-xs font-medium text-gray-500 mb-1">Category</label>
                <select name="category_id" class="rounded border-gray-300 text-sm">
                    <option value="">All</option>
                    @foreach ($categories as $c)<option value="{{ $c->id }}" @selected(request('category_id') == $c->id)>{{ $c->name }}</option>@endforeach
                </select>
            </div>
            <div>
                <label class="block text-xs font-medium text-gray-500 mb-1">Model</label>
                <select name="model_id" class="rounded border-gray-300 text-sm">
                    <option value="">All</option>
                    @foreach ($models as $m)<option value="{{ $m->id }}" @selected(request('model_id') == $m->id)>{{ $m->name }}</option>@endforeach
                </select>
            </div>
            <div>
                <label class="block text-xs font-medium text-gray-500 mb-1">Location</label>
                <select name="location_id" class="rounded border-gray-300 text-sm">
                    <option value="">All</option>
                    @foreach ($locations as $l)<option value="{{ $l->id }}" @selected(request('location_id') == $l->id)>{{ $l->name }}</option>@endforeach
                </select>
            </div>
            @if (request('status_type'))<input type="hidden" name="status_type" value="{{ request('status_type') }}">@endif
            @if (request('deployed'))<input type="hidden" name="deployed" value="1">@endif
            @if (request('deleted'))<input type="hidden" name="deleted" value="1">@endif
            <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Filter</button>
            <a href="{{ route('assets.index') }}" class="text-sm text-gray-500 hover:underline py-2">Reset</a>
            <span class="flex-1"></span>
            <a href="{{ route('assets.export', request()->query()) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Export CSV</a>
            <a href="{{ route('import.index') }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Import</a>
            @if (request('deleted'))
                <a href="{{ route('assets.index') }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Back to Assets</a>
            @else
                <a href="{{ route('assets.index', ['deleted' => 1]) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50 text-red-600">Deleted Assets</a>
            @endif
        </form>

        {{-- Bulk actions bar --}}
        @unless (request('deleted'))
        <div class="px-4 py-3 border-b bg-gray-50 flex flex-wrap gap-2 items-center text-sm">
            <span class="text-gray-500 mr-1">With selected:</span>
            <button type="button" onclick="bulkSubmit('{{ route('assets.bulk-edit') }}', 'GET')" class="bg-white border px-3 py-1.5 rounded hover:bg-gray-100">Bulk Edit</button>
            <button type="button" onclick="bulkSubmit('{{ route('assets.bulk-checkout.form') }}', 'GET')" class="bg-white border px-3 py-1.5 rounded hover:bg-gray-100">Bulk Checkout</button>
            <button type="button" onclick="bulkSubmit('{{ route('labels.print') }}', 'GET')" class="bg-white border px-3 py-1.5 rounded hover:bg-gray-100">Print Labels</button>
            <button type="button" onclick="if(confirm('Delete the selected assets? They can be restored from Deleted Assets.')) bulkSubmit('{{ route('assets.bulk-delete') }}', 'POST')" class="bg-white border border-red-300 text-red-600 px-3 py-1.5 rounded hover:bg-red-50">Bulk Delete</button>
        </div>
        <script>
            function bulkSubmit(url, method) {
                const ids = [...document.querySelectorAll('.asset-check:checked')].map(c => c.value);
                if (!ids.length) { alert('Select at least one asset first.'); return; }
                const form = document.createElement('form');
                form.method = method; form.action = url;
                if (method === 'POST') {
                    const csrf = document.createElement('input');
                    csrf.type = 'hidden'; csrf.name = '_token'; csrf.value = '{{ csrf_token() }}';
                    form.appendChild(csrf);
                }
                ids.forEach(id => {
                    const input = document.createElement('input');
                    input.type = 'hidden'; input.name = 'asset_ids[]'; input.value = id;
                    form.appendChild(input);
                });
                document.body.appendChild(form);
                form.submit();
            }
        </script>
        @endunless

        <div class="overflow-x-auto">
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr>
                        <th class="px-4 py-3"><input type="checkbox" onclick="document.querySelectorAll('.asset-check').forEach(c => c.checked = this.checked)" class="rounded border-gray-300"></th>
                        <th class="px-4 py-3"></th>
                        <th class="px-4 py-3">Asset Tag</th><th class="px-4 py-3">Name</th><th class="px-4 py-3">Serial</th>
                        <th class="px-4 py-3">Model</th><th class="px-4 py-3">Category</th><th class="px-4 py-3">Status</th>
                        <th class="px-4 py-3">Location</th><th class="px-4 py-3">Checked Out To</th>
                        <th class="px-4 py-3 text-right">Purchase Cost</th><th class="px-4 py-3 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($assets as $asset)
                        <tr class="hover:bg-gray-50">
                            <td class="px-4 py-2"><input type="checkbox" name="asset_ids[]" value="{{ $asset->id }}" class="asset-check rounded border-gray-300"></td>
                            <td class="px-4 py-2">@if($asset->image)<img src="{{ asset('storage/'.$asset->image) }}" class="h-9 w-9 object-cover rounded" alt="">@endif</td>
                            <td class="px-4 py-2 font-medium"><a class="text-[#3c8dbc] hover:underline" href="{{ route('assets.show', $asset) }}">{{ $asset->asset_tag }}</a></td>
                            <td class="px-4 py-2">{{ $asset->name }}</td>
                            <td class="px-4 py-2">{{ $asset->serial ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $asset->model?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $asset->model?->category?->name ?? '—' }}</td>
                            <td class="px-4 py-2">@include('partials.status-badge', ['status' => $asset->status])</td>
                            <td class="px-4 py-2">{{ $asset->location?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $asset->assignee()?->name ?? '—' }}</td>
                            <td class="px-4 py-2 text-right">{{ $asset->purchase_cost !== null ? '$'.number_format((float) $asset->purchase_cost, 2) : '—' }}</td>
                            <td class="px-4 py-2 text-right whitespace-nowrap">
                                @if ($asset->trashed())
                                    <form method="POST" action="{{ route('assets.restore', $asset->id) }}" class="inline">@csrf<button class="text-green-600 hover:underline text-sm">Restore</button></form>
                                    <form method="POST" action="{{ route('assets.force-delete', $asset->id) }}" class="inline" onsubmit="return confirm('Permanently delete this asset?')">@csrf @method('DELETE')<button class="text-red-600 hover:underline text-sm ml-2">Delete Forever</button></form>
                                @else
                                    @if ($asset->assigned_to)
                                        <a href="{{ route('assets.checkin.form', $asset) }}" class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-xs px-2.5 py-1.5 rounded">Checkin</a>
                                    @elseif ($asset->available_for_checkout)
                                        <a href="{{ route('assets.checkout.form', $asset) }}" class="bg-[#e75480] hover:bg-[#d64373] text-white text-xs px-2.5 py-1.5 rounded">Checkout</a>
                                    @endif
                                    <a href="{{ route('assets.label', $asset) }}" class="text-[#3c8dbc] hover:underline text-sm ml-2">Label</a>
                                    <a href="{{ route('assets.edit', $asset) }}" class="text-[#3c8dbc] hover:underline text-sm ml-2">Edit</a>
                                    <form method="POST" action="{{ route('assets.clone', $asset) }}" class="inline">@csrf<button class="text-[#3c8dbc] hover:underline text-sm ml-2">Clone</button></form>
                                @endif
                            </td>
                        </tr>
                    @empty
                        <tr><td colspan="12" class="px-4 py-8 text-center text-gray-400">No assets found.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        <div class="p-4">{{ $assets->links() }}</div>
    </div>
</x-app-layout>
