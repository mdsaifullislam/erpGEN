<x-app-layout>
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 class="text-2xl font-semibold text-gray-800">{{ $asset->name ?: $asset->asset_tag }} <span class="text-gray-400 text-lg">({{ $asset->asset_tag }})</span></h1>
        <div class="flex gap-2">
            @if ($asset->assigned_to)
                <a href="{{ route('assets.checkin.form', $asset) }}" class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Checkin</a>
            @elseif ($asset->available_for_checkout)
                <a href="{{ route('assets.checkout.form', $asset) }}" class="bg-[#e75480] hover:bg-[#d64373] text-white text-sm px-4 py-2 rounded">Checkout</a>
            @endif
            <form method="POST" action="{{ route('assets.audit', $asset) }}">@csrf<button class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Audit Asset</button></form>
            <a href="{{ route('assets.label', $asset) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Print Label</a>
            <form method="POST" action="{{ route('assets.clone', $asset) }}">@csrf<button class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Clone</button></form>
            <a href="{{ route('maintenances.create', ['asset_id' => $asset->id]) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Add Maintenance</a>
            <a href="{{ route('assets.edit', $asset) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Edit</a>
            @include('partials.delete-form', ['action' => route('assets.destroy', $asset)])
        </div>
    </div>

    <div class="grid lg:grid-cols-3 gap-6" x-data="{ tab: 'details' }">
        <div class="lg:col-span-2 space-y-6">
            <div class="bg-white rounded shadow-sm">
                <div class="border-b flex text-sm">
                    <button @click="tab='details'" :class="tab==='details' ? 'border-b-2 border-[#3c8dbc] text-[#3c8dbc] font-semibold' : 'text-gray-500'" class="px-4 py-3">Details</button>
                    <button @click="tab='history'" :class="tab==='history' ? 'border-b-2 border-[#3c8dbc] text-[#3c8dbc] font-semibold' : 'text-gray-500'" class="px-4 py-3">History</button>
                    <button @click="tab='maintenances'" :class="tab==='maintenances' ? 'border-b-2 border-[#3c8dbc] text-[#3c8dbc] font-semibold' : 'text-gray-500'" class="px-4 py-3">Maintenances ({{ $asset->maintenances->count() }})</button>
                    <button @click="tab='components'" :class="tab==='components' ? 'border-b-2 border-[#3c8dbc] text-[#3c8dbc] font-semibold' : 'text-gray-500'" class="px-4 py-3">Components ({{ $asset->components->count() }})</button>
                    <button @click="tab='licenses'" :class="tab==='licenses' ? 'border-b-2 border-[#3c8dbc] text-[#3c8dbc] font-semibold' : 'text-gray-500'" class="px-4 py-3">Licenses ({{ $asset->licenseSeats->count() }})</button>
                    <button @click="tab='files'" :class="tab==='files' ? 'border-b-2 border-[#3c8dbc] text-[#3c8dbc] font-semibold' : 'text-gray-500'" class="px-4 py-3">Files ({{ $asset->files->count() }})</button>
                </div>

                <div x-show="tab==='details'" class="p-6">
                    <dl class="grid md:grid-cols-2 gap-x-8 gap-y-3 text-sm">
                        <div><dt class="text-gray-500">Asset Tag</dt><dd class="font-medium">{{ $asset->asset_tag }}</dd></div>
                        <div><dt class="text-gray-500">Serial</dt><dd class="font-medium">{{ $asset->serial ?? '—' }}</dd></div>
                        <div><dt class="text-gray-500">Model</dt><dd class="font-medium">{{ $asset->model?->displayName() ?? '—' }}</dd></div>
                        <div><dt class="text-gray-500">Category</dt><dd class="font-medium">{{ $asset->model?->category?->name ?? '—' }}</dd></div>
                        <div><dt class="text-gray-500">Status</dt><dd>@include('partials.status-badge', ['status' => $asset->status])</dd></div>
                        <div><dt class="text-gray-500">Checked Out To</dt><dd class="font-medium">{{ $asset->assignee()?->name ?? '—' }} @if($asset->assigned_type) <span class="text-gray-400">({{ $asset->assigned_type }})</span>@endif</dd></div>
                        <div><dt class="text-gray-500">Default Location</dt><dd class="font-medium">{{ $asset->location?->name ?? '—' }}</dd></div>
                        <div><dt class="text-gray-500">Company</dt><dd class="font-medium">{{ $asset->company?->name ?? '—' }}</dd></div>
                        <div><dt class="text-gray-500">Supplier</dt><dd class="font-medium">{{ $asset->supplier?->name ?? '—' }}</dd></div>
                        <div><dt class="text-gray-500">Purchase Date</dt><dd class="font-medium">{{ $asset->purchase_date?->format('M d, Y') ?? '—' }}</dd></div>
                        <div><dt class="text-gray-500">Purchase Cost</dt><dd class="font-medium">{{ $asset->purchase_cost !== null ? '$'.number_format((float) $asset->purchase_cost, 2) : '—' }}</dd></div>
                        <div><dt class="text-gray-500">Current Value (depreciated)</dt><dd class="font-medium">{{ $asset->depreciatedValue() !== null ? '$'.number_format($asset->depreciatedValue(), 2) : '—' }}</dd></div>
                        <div><dt class="text-gray-500">Order Number</dt><dd class="font-medium">{{ $asset->order_number ?? '—' }}</dd></div>
                        <div><dt class="text-gray-500">Warranty</dt><dd class="font-medium">{{ $asset->warranty_months ? $asset->warranty_months.' months' : '—' }}</dd></div>
                        <div><dt class="text-gray-500">Checkout Count</dt><dd class="font-medium">{{ $asset->checkout_counter }}</dd></div>
                        <div><dt class="text-gray-500">Last Checkout</dt><dd class="font-medium">{{ $asset->last_checkout?->format('M d, Y H:i') ?? '—' }}</dd></div>
                        <div><dt class="text-gray-500">Last Checkin</dt><dd class="font-medium">{{ $asset->last_checkin?->format('M d, Y H:i') ?? '—' }}</dd></div>
                        <div><dt class="text-gray-500">Expected Checkin</dt><dd class="font-medium">{{ $asset->expected_checkin?->format('M d, Y') ?? '—' }}</dd></div>
                        <div><dt class="text-gray-500">Next Audit</dt><dd class="font-medium">{{ $asset->next_audit_date?->format('M d, Y') ?? '—' }}</dd></div>
                        <div><dt class="text-gray-500">Last Audit</dt><dd class="font-medium">{{ $asset->last_audit_date?->format('M d, Y') ?? '—' }}</dd></div>
                        @foreach ($asset->customFieldValues as $cfv)
                            <div><dt class="text-gray-500">{{ $cfv->customField->name }}</dt><dd class="font-medium">{{ $cfv->value ?? '—' }}</dd></div>
                        @endforeach
                        @if ($asset->acceptances->count())
                            <div class="md:col-span-2"><dt class="text-gray-500">Acceptance</dt>
                                <dd class="font-medium">
                                    @foreach ($asset->acceptances->sortByDesc('created_at')->take(3) as $acc)
                                        <span class="inline-block px-2 py-0.5 rounded-full text-xs {{ $acc->status === 'accepted' ? 'bg-green-100 text-green-700' : ($acc->status === 'declined' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700') }}">{{ ucfirst($acc->status) }}</span>
                                        by {{ $acc->user?->name }} @if($acc->signature) · signed “{{ $acc->signature }}” @endif
                                        <span class="text-gray-400">{{ $acc->created_at->format('M d, Y') }}</span><br>
                                    @endforeach
                                </dd>
                            </div>
                        @endif
                        @if ($asset->notes)
                            <div class="md:col-span-2"><dt class="text-gray-500">Notes</dt><dd class="font-medium whitespace-pre-line">{{ $asset->notes }}</dd></div>
                        @endif
                    </dl>
                </div>

                <div x-show="tab==='history'" x-cloak class="p-0">
                    <ul class="divide-y text-sm">
                        @forelse ($history as $log)
                            <li class="px-6 py-3 flex justify-between gap-4">
                                <div>{{ $log->describe() }} @if($log->note)<span class="text-gray-400">— {{ $log->note }}</span>@endif</div>
                                <div class="text-gray-400 whitespace-nowrap">{{ $log->created_at->format('M d, Y H:i') }}</div>
                            </li>
                        @empty
                            <li class="px-6 py-8 text-center text-gray-400">No history yet.</li>
                        @endforelse
                    </ul>
                    <div class="p-4">{{ $history->links() }}</div>
                </div>

                <div x-show="tab==='maintenances'" x-cloak class="p-0">
                    <ul class="divide-y text-sm">
                        @forelse ($asset->maintenances as $m)
                            <li class="px-6 py-3 flex justify-between">
                                <div><span class="font-medium">{{ $m->title }}</span> <span class="text-gray-400">({{ $m->type }})</span></div>
                                <div class="text-gray-500">{{ $m->start_date?->format('M d, Y') }} → {{ $m->completion_date?->format('M d, Y') ?? 'in progress' }} · {{ $m->cost !== null ? '$'.number_format((float) $m->cost, 2) : '' }}</div>
                            </li>
                        @empty
                            <li class="px-6 py-8 text-center text-gray-400">No maintenances recorded.</li>
                        @endforelse
                    </ul>
                </div>

                <div x-show="tab==='components'" x-cloak class="p-0">
                    <ul class="divide-y text-sm">
                        @forelse ($asset->components as $component)
                            <li class="px-6 py-3 flex justify-between">
                                <a class="text-[#3c8dbc] hover:underline" href="{{ route('components.show', $component) }}">{{ $component->name }}</a>
                                <span class="text-gray-500">Qty: {{ $component->pivot->assigned_qty }}</span>
                            </li>
                        @empty
                            <li class="px-6 py-8 text-center text-gray-400">No components assigned.</li>
                        @endforelse
                    </ul>
                </div>

                <div x-show="tab==='files'" x-cloak class="p-6">
                    <form method="POST" enctype="multipart/form-data" action="{{ route('assets.files.store', $asset) }}" class="flex flex-wrap gap-3 items-end mb-4">
                        @csrf
                        <div><label class="block text-xs font-medium text-gray-500 mb-1">File</label><input type="file" name="attachment" required class="text-sm"></div>
                        <div><label class="block text-xs font-medium text-gray-500 mb-1">Display Name (optional)</label><input type="text" name="name" class="rounded border-gray-300 text-sm"></div>
                        <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Upload</button>
                    </form>
                    <ul class="divide-y text-sm">
                        @forelse ($asset->files as $file)
                            <li class="py-3 flex justify-between items-center">
                                <div><a class="text-[#3c8dbc] hover:underline" href="{{ route('assets.files.download', [$asset, $file]) }}">{{ $file->name }}</a>
                                    <span class="text-gray-400 text-xs">· uploaded by {{ $file->uploader?->name ?? '—' }} · {{ $file->created_at->format('M d, Y') }}</span></div>
                                <form method="POST" action="{{ route('assets.files.destroy', [$asset, $file]) }}" onsubmit="return confirm('Delete this file?')">@csrf @method('DELETE')<button class="text-red-600 hover:underline text-sm">Delete</button></form>
                            </li>
                        @empty
                            <li class="py-6 text-center text-gray-400">No files attached yet.</li>
                        @endforelse
                    </ul>
                </div>

                <div x-show="tab==='licenses'" x-cloak class="p-0">
                    <ul class="divide-y text-sm">
                        @forelse ($asset->licenseSeats as $seat)
                            <li class="px-6 py-3">
                                <a class="text-[#3c8dbc] hover:underline" href="{{ route('licenses.show', $seat->license) }}">{{ $seat->license->name }}</a>
                            </li>
                        @empty
                            <li class="px-6 py-8 text-center text-gray-400">No license seats assigned.</li>
                        @endforelse
                    </ul>
                </div>
            </div>
        </div>

        <div class="bg-white rounded shadow-sm p-6 h-fit text-center">
            @if ($asset->image)
                <img src="{{ asset('storage/'.$asset->image) }}" class="mx-auto max-h-48 rounded mb-3" alt="">
            @else
                <div class="text-5xl mb-2">💻</div>
            @endif
            <div class="font-semibold">{{ $asset->model?->name ?? 'Asset' }}</div>
            <div class="text-sm text-gray-500">{{ $asset->model?->manufacturer?->name }}</div>
            <div class="mt-3">@include('partials.status-badge', ['status' => $asset->status])</div>
        </div>
    </div>
</x-app-layout>
