<x-app-layout>
    @include('partials.page-header', ['title' => 'License Report'])
    <div class="bg-white rounded shadow-sm overflow-x-auto">
        <table class="min-w-full text-sm">
            <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                <tr><th class="px-4 py-3">License</th><th class="px-4 py-3">Manufacturer</th><th class="px-4 py-3">Category</th><th class="px-4 py-3 text-right">Total Seats</th><th class="px-4 py-3 text-right">Used</th><th class="px-4 py-3 text-right">Available</th><th class="px-4 py-3">Expires</th></tr>
            </thead>
            <tbody class="divide-y">
                @forelse ($licenses as $license)
                    <tr>
                        <td class="px-4 py-2 font-medium"><a class="text-[#3c8dbc] hover:underline" href="{{ route('licenses.show', $license) }}">{{ $license->name }}</a></td>
                        <td class="px-4 py-2">{{ $license->manufacturer?->name ?? '—' }}</td>
                        <td class="px-4 py-2">{{ $license->category?->name ?? '—' }}</td>
                        <td class="px-4 py-2 text-right">{{ $license->seats }}</td>
                        <td class="px-4 py-2 text-right">{{ $license->used_seats }}</td>
                        <td class="px-4 py-2 text-right font-semibold {{ $license->available_seats === 0 ? 'text-red-600' : 'text-green-600' }}">{{ $license->available_seats }}</td>
                        <td class="px-4 py-2">{{ $license->expiration_date?->format('M d, Y') ?? '—' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="7" class="px-4 py-8 text-center text-gray-400">No licenses.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
</x-app-layout>
