<x-app-layout>
    <x-slot name="title">Dashboard</x-slot>

    <h1 class="text-2xl font-semibold text-gray-800 mb-4">Dashboard</h1>

    {{-- Stat tiles --}}
    <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        @php
            $tileData = [
                ['Total Assets', $tiles['assets'], '#00c0ef', route('assets.index')],
                ['Total Licenses', $tiles['licenses'], '#00a65a', route('licenses.index')],
                ['Total Accessories', $tiles['accessories'], '#f39c12', route('accessories.index')],
                ['Total Consumables', $tiles['consumables'], '#dd4b39', route('consumables.index')],
                ['Total Components', $tiles['components'], '#605ca8', route('components.index')],
                ['Total Users', $tiles['users'], '#39cccc', route('people.index')],
            ];
        @endphp
        @foreach ($tileData as [$label, $count, $color, $url])
            <a href="{{ $url }}" class="block rounded shadow-sm text-white p-4 hover:opacity-90" style="background-color: {{ $color }}">
                <div class="text-3xl font-bold">{{ number_format($count) }}</div>
                <div class="text-sm mt-1">{{ $label }}</div>
            </a>
        @endforeach
    </div>

    <div class="grid lg:grid-cols-3 gap-6">
        <div class="lg:col-span-2 space-y-6">
            {{-- Recent assets --}}
            <div class="bg-white rounded shadow-sm">
                <div class="px-4 py-3 border-b flex justify-between items-center">
                    <h2 class="font-semibold">Recent Assets</h2>
                    <a href="{{ route('assets.index') }}" class="text-sm text-[#3c8dbc] hover:underline">View all</a>
                </div>
                <div class="overflow-x-auto">
                    <table class="min-w-full text-sm">
                        <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                            <tr><th class="px-4 py-2">Asset Tag</th><th class="px-4 py-2">Name</th><th class="px-4 py-2">Category</th><th class="px-4 py-2">Model</th><th class="px-4 py-2">Status</th><th class="px-4 py-2 text-right">Purchase Cost</th><th class="px-4 py-2">Checked Out To</th></tr>
                        </thead>
                        <tbody class="divide-y">
                            @forelse ($recentAssets as $asset)
                                <tr>
                                    <td class="px-4 py-2"><a class="text-[#3c8dbc] hover:underline" href="{{ route('assets.show', $asset) }}">{{ $asset->asset_tag }}</a></td>
                                    <td class="px-4 py-2">{{ $asset->name }}</td>
                                    <td class="px-4 py-2">{{ $asset->model?->category?->name ?? '—' }}</td>
                                    <td class="px-4 py-2">{{ $asset->model?->name ?? '—' }}</td>
                                    <td class="px-4 py-2">@include('partials.status-badge', ['status' => $asset->status])</td>
                                    <td class="px-4 py-2 text-right">{{ $asset->purchase_cost !== null ? '$'.number_format((float) $asset->purchase_cost, 2) : '—' }}</td>
                                    <td class="px-4 py-2">{{ $asset->assignee()?->name ?? '—' }}</td>
                                </tr>
                            @empty
                                <tr><td colspan="7" class="px-4 py-6 text-center text-gray-400">No assets yet.</td></tr>
                            @endforelse
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="grid md:grid-cols-2 gap-6">
                {{-- Recent licenses --}}
                <div class="bg-white rounded shadow-sm">
                    <div class="px-4 py-3 border-b"><h2 class="font-semibold">Recent Licenses</h2></div>
                    <ul class="divide-y text-sm">
                        @forelse ($recentLicenses as $license)
                            <li class="px-4 py-2 flex justify-between">
                                <a class="text-[#3c8dbc] hover:underline" href="{{ route('licenses.show', $license) }}">{{ $license->name }}</a>
                                <span class="text-gray-500">{{ $license->available_seats }} / {{ $license->seats }} seats free</span>
                            </li>
                        @empty
                            <li class="px-4 py-6 text-center text-gray-400">No licenses yet.</li>
                        @endforelse
                    </ul>
                </div>

                {{-- Recent users --}}
                <div class="bg-white rounded shadow-sm">
                    <div class="px-4 py-3 border-b"><h2 class="font-semibold">Recent Users</h2></div>
                    <ul class="divide-y text-sm">
                        @forelse ($recentUsers as $person)
                            <li class="px-4 py-2 flex justify-between">
                                <a class="text-[#3c8dbc] hover:underline" href="{{ route('people.show', $person) }}">{{ $person->name }}</a>
                                <span class="text-gray-500">{{ $person->department?->name ?? '' }}</span>
                            </li>
                        @empty
                            <li class="px-4 py-6 text-center text-gray-400">No users yet.</li>
                        @endforelse
                    </ul>
                </div>
            </div>

            {{-- Alerts summary --}}
            <div class="bg-white rounded shadow-sm p-4">
                <h2 class="font-semibold mb-3">Expired / Low / Out Of Stock / Due for Audit</h2>
                <div class="grid grid-cols-2 md:grid-cols-4 gap-3 text-center text-sm">
                    <a href="{{ route('licenses.index') }}" class="border rounded p-3 hover:bg-gray-50"><div class="text-2xl font-bold text-red-600">{{ $alerts['expired_licenses'] }}</div>Expired Licenses</a>
                    <a href="{{ route('licenses.index') }}" class="border rounded p-3 hover:bg-gray-50"><div class="text-2xl font-bold text-yellow-600">{{ $alerts['expiring_licenses'] }}</div>Licenses Expiring in 30 Days</a>
                    <div class="border rounded p-3"><div class="text-2xl font-bold text-yellow-600">{{ $alerts['low_accessories'] + $alerts['low_consumables'] + $alerts['low_components'] }}</div>Low Stock Items</div>
                    <div class="border rounded p-3"><div class="text-2xl font-bold text-red-600">{{ $alerts['out_of_stock'] }}</div>Out Of Stock</div>
                    <a href="{{ route('assets.index', ['audit_due' => 1]) }}" class="border rounded p-3 hover:bg-gray-50"><div class="text-2xl font-bold text-purple-600">{{ $alerts['audits_due'] }}</div>Due for Audit (30 days)</div>
                    <a href="{{ route('calendar') }}" class="border rounded p-3 hover:bg-gray-50"><div class="text-2xl font-bold text-[#3c8dbc]">→</div>View Calendar</a>
                </div>
                @if ($upcomingAudits->count())
                    <h3 class="font-semibold mt-4 mb-2 text-sm">Upcoming Audit Due</h3>
                    <ul class="divide-y text-sm">
                        @foreach ($upcomingAudits as $asset)
                            <li class="py-2 flex justify-between"><a class="text-[#3c8dbc] hover:underline" href="{{ route('assets.show', $asset) }}">{{ $asset->asset_tag }} — {{ $asset->name }}</a><span class="text-gray-500">{{ $asset->next_audit_date?->format('M d, Y') }}</span></li>
                        @endforeach
                    </ul>
                @endif
            </div>

            {{-- Asset acquisition by month --}}
            <div class="bg-white rounded shadow-sm p-4">
                <h2 class="font-semibold mb-3">Asset Acquisition by Month <span class="text-gray-400 text-xs font-normal">(count & purchase cost)</span></h2>
                @forelse ($acquisition as $row)
                    <div class="mb-2 text-sm">
                        <div class="flex justify-between"><span>{{ $row['label'] }}</span><span class="font-semibold">{{ $row['count'] }} assets · ${{ number_format($row['cost'], 2) }}</span></div>
                        <div class="h-2 bg-gray-200 rounded"><div class="h-2 bg-[#00a65a] rounded" style="width: {{ round($row['count'] / $maxAcquisition * 100) }}%"></div></div>
                    </div>
                @empty
                    <p class="text-gray-400 text-sm">No purchase data.</p>
                @endforelse
            </div>

            {{-- Breakdowns --}}
            <div class="grid md:grid-cols-2 gap-6">
                <div class="bg-white rounded shadow-sm p-4">
                    <h2 class="font-semibold mb-3">Assets by Category</h2>
                    @forelse ($assetsByCategory as $row)
                        <div class="mb-2 text-sm">
                            <div class="flex justify-between"><span>{{ $row['name'] }}</span><span class="font-semibold">{{ $row['count'] }}</span></div>
                            <div class="h-2 bg-gray-200 rounded"><div class="h-2 bg-[#3c8dbc] rounded" style="width: {{ round($row['count'] / $maxCategory * 100) }}%"></div></div>
                        </div>
                    @empty
                        <p class="text-gray-400 text-sm">No data.</p>
                    @endforelse
                </div>
                <div class="bg-white rounded shadow-sm p-4">
                    <h2 class="font-semibold mb-3">Assets by Status</h2>
                    @foreach ($assetsByStatus as $row)
                        <div class="mb-2 text-sm">
                            <div class="flex justify-between"><span>{{ $row['name'] }}</span><span class="font-semibold">{{ $row['count'] }}</span></div>
                            <div class="h-2 bg-gray-200 rounded"><div class="h-2 rounded" style="width: {{ round($row['count'] / $maxStatus * 100) }}%; background-color: {{ $row['color'] }}"></div></div>
                        </div>
                    @endforeach
                </div>
                <div class="bg-white rounded shadow-sm p-4">
                    <h2 class="font-semibold mb-3">Assets by Company</h2>
                    @forelse ($assetsByCompany as $row)
                        <div class="mb-2 text-sm">
                            <div class="flex justify-between"><span>{{ $row['name'] }}</span><span class="font-semibold">{{ $row['count'] }}</span></div>
                            <div class="h-2 bg-gray-200 rounded"><div class="h-2 bg-[#f39c12] rounded" style="width: {{ round($row['count'] / $maxCompany * 100) }}%"></div></div>
                        </div>
                    @empty
                        <p class="text-gray-400 text-sm">No data.</p>
                    @endforelse
                </div>
                <div class="bg-white rounded shadow-sm p-4">
                    <h2 class="font-semibold mb-3">Assets by Location</h2>
                    @forelse ($assetsByLocation as $row)
                        <div class="mb-2 text-sm">
                            <div class="flex justify-between"><span>{{ $row['name'] }}</span><span class="font-semibold">{{ $row['count'] }}</span></div>
                            <div class="h-2 bg-gray-200 rounded"><div class="h-2 bg-[#605ca8] rounded" style="width: {{ round($row['count'] / $maxLocation * 100) }}%"></div></div>
                        </div>
                    @empty
                        <p class="text-gray-400 text-sm">No data.</p>
                    @endforelse
                </div>
                <div class="bg-white rounded shadow-sm p-4">
                    <h2 class="font-semibold mb-3">Assets by Department <span class="text-gray-400 text-xs font-normal">(deployed to users)</span></h2>
                    @forelse ($assetsByDepartment as $row)
                        <div class="mb-2 text-sm">
                            <div class="flex justify-between"><span>{{ $row['name'] }}</span><span class="font-semibold">{{ $row['count'] }}</span></div>
                            <div class="h-2 bg-gray-200 rounded"><div class="h-2 bg-[#39cccc] rounded" style="width: {{ round($row['count'] / $maxDepartment * 100) }}%"></div></div>
                        </div>
                    @empty
                        <p class="text-gray-400 text-sm">No deployed assets.</p>
                    @endforelse
                </div>
            </div>
        </div>

        {{-- Recent activity --}}
        <div class="bg-white rounded shadow-sm h-fit">
            <div class="px-4 py-3 border-b flex justify-between items-center">
                <h2 class="font-semibold">Recent Activity</h2>
                <a href="{{ route('reports.activity') }}" class="text-sm text-[#3c8dbc] hover:underline">Full report</a>
            </div>
            <ul class="divide-y text-sm">
                @forelse ($recentActivity as $log)
                    <li class="px-4 py-3">
                        <div>{{ $log->describe() }}</div>
                        <div class="text-xs text-gray-400">{{ $log->created_at->diffForHumans() }} @if($log->note) · {{ $log->note }} @endif</div>
                    </li>
                @empty
                    <li class="px-4 py-6 text-center text-gray-400">No activity yet.</li>
                @endforelse
            </ul>
        </div>
    </div>
</x-app-layout>
