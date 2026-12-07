<x-app-layout>
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 class="text-2xl font-semibold text-gray-800 flex items-center gap-3">@if($person->avatar)<img src="{{ asset('storage/'.$person->avatar) }}" class="h-10 w-10 rounded-full object-cover" alt="">@endif{{ $person->name }}</h1>
        <div class="flex gap-2 items-center">
            <a href="{{ route('people.edit', $person) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Edit</a>
            @include('partials.delete-form', ['action' => route('people.destroy', $person)])
        </div>
    </div>

    <div class="grid lg:grid-cols-3 gap-6">
        <div class="bg-white rounded shadow-sm p-6 h-fit">
            <dl class="space-y-3 text-sm">
                <div><dt class="text-gray-500">Username</dt><dd class="font-medium">{{ $person->username ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Email</dt><dd class="font-medium">{{ $person->email }}</dd></div>
                <div><dt class="text-gray-500">Job Title</dt><dd class="font-medium">{{ $person->job_title ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Employee No.</dt><dd class="font-medium">{{ $person->employee_num ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Phone</dt><dd class="font-medium">{{ $person->phone ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Role</dt><dd class="font-medium">{{ $person->role?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Permission Groups</dt><dd class="font-medium">{{ $person->groups->pluck('name')->implode(', ') ?: '—' }}</dd></div>
                <div><dt class="text-gray-500">Department</dt><dd class="font-medium">{{ $person->department?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Location</dt><dd class="font-medium">{{ $person->location?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Company</dt><dd class="font-medium">{{ $person->company?->name ?? '—' }}</dd></div>
                <div><dt class="text-gray-500">Status</dt><dd class="font-medium">{{ $person->activated ? 'Active' : 'Inactive' }}</dd></div>
                <div><dt class="text-gray-500">Created</dt><dd class="font-medium">{{ $person->created_at->format('M d, Y') }}</dd></div>
            </dl>
        </div>

        <div class="lg:col-span-2 space-y-6">
            <div class="bg-white rounded shadow-sm">
                <div class="px-4 py-3 border-b"><h2 class="font-semibold">Checked Out Assets ({{ $person->checkedOutAssets->count() }})</h2></div>
                <ul class="divide-y text-sm">
                    @forelse ($person->checkedOutAssets as $asset)
                        <li class="px-4 py-2 flex justify-between">
                            <a class="text-[#3c8dbc] hover:underline" href="{{ route('assets.show', $asset) }}">{{ $asset->asset_tag }} — {{ $asset->name }}</a>
                            <span class="text-gray-500">{{ $asset->model?->name }}</span>
                        </li>
                    @empty
                        <li class="px-4 py-6 text-center text-gray-400">No assets checked out.</li>
                    @endforelse
                </ul>
            </div>

            <div class="bg-white rounded shadow-sm">
                <div class="px-4 py-3 border-b"><h2 class="font-semibold">Licenses, Accessories & Consumables</h2></div>
                <ul class="divide-y text-sm">
                    @foreach ($person->licenseSeats as $seat)
                        <li class="px-4 py-2">License: <a class="text-[#3c8dbc] hover:underline" href="{{ route('licenses.show', $seat->license) }}">{{ $seat->license->name }}</a></li>
                    @endforeach
                    @foreach ($person->accessoryCheckouts as $checkout)
                        <li class="px-4 py-2">Accessory: <a class="text-[#3c8dbc] hover:underline" href="{{ route('accessories.show', $checkout->accessory) }}">{{ $checkout->accessory->name }}</a></li>
                    @endforeach
                    @if ($person->licenseSeats->isEmpty() && $person->accessoryCheckouts->isEmpty())
                        <li class="px-4 py-6 text-center text-gray-400">Nothing else checked out.</li>
                    @endif
                </ul>
            </div>

            <div class="bg-white rounded shadow-sm">
                <div class="px-4 py-3 border-b"><h2 class="font-semibold">Recent Activity by this User</h2></div>
                <ul class="divide-y text-sm">
                    @forelse ($history as $log)
                        <li class="px-4 py-2 flex justify-between"><span>{{ $log->describe() }}</span><span class="text-gray-400">{{ $log->created_at->diffForHumans() }}</span></li>
                    @empty
                        <li class="px-4 py-6 text-center text-gray-400">No activity.</li>
                    @endforelse
                </ul>
            </div>
        </div>
    </div>
</x-app-layout>
