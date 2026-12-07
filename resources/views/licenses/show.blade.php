<x-app-layout>
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 class="text-2xl font-semibold text-gray-800">{{ $license->name }}</h1>
        <div class="flex gap-2 items-center">
            <a href="{{ route('licenses.edit', $license) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Edit</a>
            @include('partials.delete-form', ['action' => route('licenses.destroy', $license)])
        </div>
    </div>

    <div class="grid lg:grid-cols-3 gap-6">
        <div class="bg-white rounded shadow-sm p-6 h-fit">
            <dl class="space-y-3 text-sm">
                <div><dt class="text-gray-500">Product Key</dt><dd class="font-mono text-xs break-all">{{ $license->product_key ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Manufacturer</dt><dd class="font-medium">{{ $license->manufacturer?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Category</dt><dd class="font-medium">{{ $license->category?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Supplier</dt><dd class="font-medium">{{ $license->supplier?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Seats</dt><dd class="font-medium">{{ $license->used_seats }} used / {{ $license->seats }} total · {{ $license->available_seats }} available</dd></div>
                <div><dt class="text-gray-500">Licensed To</dt><dd class="font-medium">{{ $license->licensed_to_name ?? '—' }} {{ $license->licensed_to_email ? '('.$license->licensed_to_email.')' : '' }}</dd></div>
                <div><dt class="text-gray-500">Purchase</dt><dd class="font-medium">{{ $license->purchase_date?->format('M d, Y') ?? '—' }} {{ $license->purchase_cost !== null ? '· $'.number_format((float) $license->purchase_cost, 2) : '' }}</dd></div>
                <div><dt class="text-gray-500">Expires</dt><dd class="font-medium">{{ $license->expiration_date?->format('M d, Y') ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Reassignable</dt><dd class="font-medium">{{ $license->reassignable ? 'Yes' : 'No' }}</dd></div>
                @if ($license->notes)<div><dt class="text-gray-500">Notes</dt><dd class="whitespace-pre-line">{{ $license->notes }}</dd></div>@endif
            </dl>
        </div>

        <div class="lg:col-span-2 bg-white rounded shadow-sm">
            <div class="px-4 py-3 border-b"><h2 class="font-semibold">License Seats</h2></div>
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr><th class="px-4 py-2">Seat</th><th class="px-4 py-2">Checked Out To</th><th class="px-4 py-2 text-right">Actions</th></tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($license->licenseSeats as $i => $seat)
                        <tr>
                            <td class="px-4 py-2">Seat {{ $i + 1 }}</td>
                            <td class="px-4 py-2">
                                @if ($seat->user) User: {{ $seat->user->name }}
                                @elseif ($seat->asset) Asset: <a class="text-[#3c8dbc] hover:underline" href="{{ route('assets.show', $seat->asset) }}">{{ $seat->asset->asset_tag }}</a>
                                @else <span class="text-green-600">Available</span> @endif
                            </td>
                            <td class="px-4 py-2 text-right">
                                @if ($seat->is_checked_out)
                                    <form method="POST" action="{{ route('licenses.seats.checkin', [$license, $seat]) }}" class="inline">
                                        @csrf
                                        <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-xs px-2.5 py-1.5 rounded">Checkin</button>
                                    </form>
                                @else
                                    <form method="POST" action="{{ route('licenses.seats.checkout', [$license, $seat]) }}" class="inline-flex gap-1 items-center" x-data="{ t: 'user' }">
                                        @csrf
                                        <select name="target_type" x-model="t" class="rounded border-gray-300 text-xs py-1.5">
                                            <option value="user">User</option><option value="asset">Asset</option>
                                        </select>
                                        <select name="target_id" x-show="t==='user'" x-bind:disabled="t!=='user'" class="rounded border-gray-300 text-xs py-1.5">
                                            @foreach ($users as $u)<option value="{{ $u->id }}">{{ $u->name }}</option>@endforeach
                                        </select>
                                        <select name="target_id" x-show="t==='asset'" x-bind:disabled="t!=='asset'" x-cloak class="rounded border-gray-300 text-xs py-1.5">
                                            @foreach ($assets as $a)<option value="{{ $a->id }}">{{ $a->asset_tag }}</option>@endforeach
                                        </select>
                                        <button class="bg-[#e75480] hover:bg-[#d64373] text-white text-xs px-2.5 py-1.5 rounded">Checkout</button>
                                    </form>
                                @endif
                            </td>
                        </tr>
                    @empty
                        <tr><td colspan="3" class="px-4 py-8 text-center text-gray-400">No seats. Edit the license to set a seat count.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    </div>
</x-app-layout>
