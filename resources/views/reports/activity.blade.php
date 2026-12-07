<x-app-layout>
    @include('partials.page-header', ['title' => $title ?? 'Activity Report'])
    <div class="bg-white rounded shadow-sm">
        <form method="GET" class="p-4 border-b flex flex-wrap gap-3 items-end">
            <div>
                <label class="block text-xs font-medium text-gray-500 mb-1">Action</label>
                <select name="action_type" class="rounded border-gray-300 text-sm">
                    <option value="">All</option>
                    @foreach ($actionTypes as $t)<option value="{{ $t }}" @selected(request('action_type') === $t)>{{ ucfirst($t) }}</option>@endforeach
                </select>
            </div>
            <div>
                <label class="block text-xs font-medium text-gray-500 mb-1">Item Type</label>
                <select name="item_type" class="rounded border-gray-300 text-sm">
                    <option value="">All</option>
                    @foreach ($itemTypes as $t)<option value="{{ $t }}" @selected(request('item_type') === $t)>{{ ucfirst($t) }}</option>@endforeach
                </select>
            </div>
            <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Filter</button>
        </form>
        <table class="min-w-full text-sm">
            <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                <tr><th class="px-4 py-3">Date</th><th class="px-4 py-3">User</th><th class="px-4 py-3">Action</th><th class="px-4 py-3">Item</th><th class="px-4 py-3">Target</th><th class="px-4 py-3">Note</th></tr>
            </thead>
            <tbody class="divide-y">
                @forelse ($logs as $log)
                    <tr>
                        <td class="px-4 py-2 whitespace-nowrap">{{ $log->created_at->format('M d, Y H:i') }}</td>
                        <td class="px-4 py-2">{{ $log->user?->name ?? 'System' }}</td>
                        <td class="px-4 py-2"><span class="px-2 py-0.5 rounded-full text-xs font-semibold {{ match($log->action_type) { 'checkout' => 'bg-pink-100 text-pink-700', 'checkin' => 'bg-blue-100 text-blue-700', 'create' => 'bg-green-100 text-green-700', 'delete' => 'bg-red-100 text-red-700', default => 'bg-gray-100 text-gray-700' } }}">{{ ucfirst($log->action_type) }}</span></td>
                        <td class="px-4 py-2">{{ ucfirst($log->item_type) }}: {{ $log->item_name ?? '#'.$log->item_id }}</td>
                        <td class="px-4 py-2">{{ $log->target_name ?? '—' }}</td>
                        <td class="px-4 py-2">{{ $log->note ?? '—' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="6" class="px-4 py-8 text-center text-gray-400">No activity logged.</td></tr>
                @endforelse
            </tbody>
        </table>
        <div class="p-4">{{ $logs->links() }}</div>
    </div>
</x-app-layout>
