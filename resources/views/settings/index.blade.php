<x-app-layout>
    @include('partials.page-header', ['title' => $cfg['label'], 'action' => route('settings.create', $entity), 'actionLabel' => 'Create New'])
    <div class="bg-white rounded shadow-sm">
        <form method="GET" class="p-4 border-b flex gap-3">
            <input type="text" name="search" value="{{ request('search') }}" placeholder="Search..." class="flex-1 rounded border-gray-300 text-sm">
            <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Search</button>
        </form>
        <div class="overflow-x-auto">
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr>
                        @foreach ($cfg['fields'] as $field)
                            <th class="px-4 py-3">{{ $field['label'] }}</th>
                        @endforeach
                        <th class="px-4 py-3 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($items as $item)
                        <tr class="hover:bg-gray-50">
                            @foreach ($cfg['fields'] as $name => $field)
                                <td class="px-4 py-2">
                                    @php $val = $item->{$name}; @endphp
                                    @if ($field['type'] === 'color' && $val)
                                        <span class="inline-flex items-center gap-2"><span class="w-4 h-4 rounded" style="background-color: {{ $val }}"></span>{{ $val }}</span>
                                    @elseif ($field['type'] === 'select' && isset($field['source']))
                                        {{ $item->{str_replace('_id', '', $name)}?->name ?? '—' }}
                                    @elseif ($field['type'] === 'select')
                                        {{ $field['options'][$val] ?? $val ?? '—' }}
                                    @else
                                        {{ $val ?? '—' }}
                                    @endif
                                </td>
                            @endforeach
                            <td class="px-4 py-2 text-right whitespace-nowrap">
                                <a href="{{ route('settings.edit', [$entity, $item->id]) }}" class="text-[#3c8dbc] hover:underline">Edit</a>
                                @include('partials.delete-form', ['action' => route('settings.destroy', [$entity, $item->id])])
                            </td>
                        </tr>
                    @empty
                        <tr><td colspan="{{ count($cfg['fields']) + 1 }}" class="px-4 py-8 text-center text-gray-400">No entries yet.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        <div class="p-4">{{ $items->links() }}</div>
    </div>
</x-app-layout>
