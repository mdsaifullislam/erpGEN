<x-app-layout>
    @include('partials.page-header', ['title' => 'Requestable Items'])
    <p class="text-sm text-gray-500 mb-4">Request an item and an admin will arrange the checkout for you.</p>

    @php $sections = [
        ['Asset Models', $models, 'model'],
        ['Assets', $assets, 'asset'],
        ['Accessories', $accessories, 'accessory'],
    ]; @endphp
    @foreach ($sections as [$label, $collection, $type])
        <h2 class="font-semibold text-gray-700 mt-6 mb-3">{{ $label }}</h2>
        <div class="bg-white rounded shadow-sm">
            <table class="min-w-full text-sm">
                <tbody class="divide-y">
                    @forelse ($collection as $item)
                        <tr>
                            <td class="px-4 py-3 font-medium">{{ $type === 'asset' ? $item->asset_tag.' — ' : '' }}{{ $item->name }}</td>
                            <td class="px-4 py-3 text-gray-500">{{ $type === 'model' ? ($item->manufacturer?->name ?? '') : ($type === 'asset' ? ($item->model?->name ?? '') : ($item->category?->name ?? '')) }}</td>
                            <td class="px-4 py-3 text-right">
                                <form method="POST" action="{{ route('account.requests.store') }}" class="inline-flex gap-2 items-center">
                                    @csrf
                                    <input type="hidden" name="item_type" value="{{ $type }}">
                                    <input type="hidden" name="item_id" value="{{ $item->id }}">
                                    <input type="number" name="qty" value="1" min="1" class="w-16 rounded border-gray-300 text-sm">
                                    <input type="text" name="note" placeholder="Note (optional)" class="rounded border-gray-300 text-sm">
                                    <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-3 py-1.5 rounded">Request</button>
                                </form>
                            </td>
                        </tr>
                    @empty
                        <tr><td class="px-4 py-6 text-center text-gray-400">Nothing requestable in this section.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    @endforeach
</x-app-layout>
