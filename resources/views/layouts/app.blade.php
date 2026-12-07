<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>{{ $title ?? 'erpGEN' }} — {{ \App\Support\Settings::get('site_name', 'erpGEN Asset Management') }}</title>
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=figtree:400,500,600,700&display=swap" rel="stylesheet" />
    @vite(['resources/css/app.css', 'resources/js/app.js'])
</head>
<body class="font-sans antialiased bg-[#ecf0f5] text-gray-800">
@php
    try {
        $lowAccessories = \App\Models\Accessory::whereNotNull('min_amt')->whereColumn('qty', '<=', 'min_amt')->count();
        $lowConsumables = \App\Models\Consumable::whereNotNull('min_amt')->whereColumn('qty', '<=', 'min_amt')->count();
        $lowComponents = \App\Models\Component::whereNotNull('min_amt')->whereColumn('qty', '<=', 'min_amt')->count();
        $lowStockCount = $lowAccessories + $lowConsumables + $lowComponents;
        $statusCounts = \App\Models\StatusLabel::withCount('assets')->get()->keyBy('type');
        $deployedCount = \App\Models\Asset::whereNotNull('assigned_to')->count();
        $myPendingAcceptances = auth()->check() ? \App\Models\AssetAcceptance::where('assigned_to', auth()->id())->where('status', 'pending')->count() : 0;
        $pendingRequestsCount = \App\Models\ItemRequest::where('status', 'pending')->count();
        $siteLogo = \App\Support\Settings::get('logo');
        $siteName = \App\Support\Settings::get('site_name', 'erpGEN Asset Management');
    } catch (\Throwable $e) {
        $lowStockCount = 0; $statusCounts = collect(); $deployedCount = 0; $myPendingAcceptances = 0; $pendingRequestsCount = 0; $siteLogo = null; $siteName = 'erpGEN Asset Management';
    }
    $nav = fn ($route, $params = []) => request()->routeIs($route) ? 'bg-[#1a2226] text-white border-l-4 border-[#3c8dbc]' : 'text-gray-300 hover:bg-[#1a2226] hover:text-white border-l-4 border-transparent';
@endphp
<div class="min-h-screen flex flex-col">
    {{-- ===== Top bar ===== --}}
    <header class="bg-[#3c8dbc] text-white flex items-center gap-3 px-4 h-[50px] sticky top-0 z-40 shadow">
        <a href="{{ route('dashboard') }}" class="flex items-center gap-2 font-bold text-lg whitespace-nowrap">
            @if ($siteLogo)
                <img src="{{ asset('storage/'.$siteLogo) }}" class="h-8 rounded bg-white p-0.5" alt="">
            @else
                <span class="bg-white text-[#3c8dbc] rounded px-1.5 py-0.5 text-sm font-black">eG</span>
            @endif
            <span class="hidden sm:inline">{{ $siteName }}</span>
        </a>

        {{-- Asset tag lookup --}}
        <form method="GET" action="{{ route('assets.lookup') }}" class="hidden md:flex items-center ml-4">
            <input type="text" name="tag" placeholder="Lookup by Asset Tag" class="h-9 w-56 rounded-l border-0 px-3 text-sm text-gray-800 focus:ring-2 focus:ring-blue-300" />
            <button class="h-9 px-3 bg-[#367fa9] rounded-r hover:bg-[#2f6d92]" title="Lookup">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
            </button>
        </form>

        <div class="flex-1"></div>

        {{-- Create New --}}
        <div class="relative" x-data="{ open: false }">
            <button @click="open = !open" class="bg-[#367fa9] hover:bg-[#2f6d92] text-sm px-3 py-1.5 rounded flex items-center gap-1">
                Create New
                <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path d="M5.3 7.3a1 1 0 011.4 0L10 10.6l3.3-3.3a1 1 0 111.4 1.4l-4 4a1 1 0 01-1.4 0l-4-4a1 1 0 010-1.4z"/></svg>
            </button>
            <div x-show="open" @click.outside="open = false" x-cloak class="absolute right-0 mt-2 w-48 bg-white text-gray-700 rounded shadow-lg py-1 text-sm z-50">
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('assets.create') }}">Asset</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('licenses.create') }}">License</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('accessories.create') }}">Accessory</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('consumables.create') }}">Consumable</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('components.create') }}">Component</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('kits.create') }}">Predefined Kit</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('people.create') }}">User</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('maintenances.create') }}">Maintenance</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('settings.create', 'maintenance-types') }}">Maintenance Type</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('import.index') }}">Import</a>
            </div>
        </div>

        {{-- Low stock alerts --}}
        <a href="{{ route('reports.activity') }}" class="relative p-2 hover:bg-[#367fa9] rounded" title="Low stock alerts: {{ $lowStockCount }}">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2a2 2 0 0 1-.6 1.4L4 17h5m6 0v1a3 3 0 1 1-6 0v-1m6 0H9"/></svg>
            @if($lowStockCount > 0)
                <span class="absolute top-0.5 right-0.5 bg-red-500 text-[10px] leading-none px-1 py-0.5 rounded-full">{{ $lowStockCount }}</span>
            @endif
        </a>

        {{-- Admin settings gear --}}
        <a href="{{ route('admin.index') }}" class="p-2 hover:bg-[#367fa9] rounded" title="Admin Settings">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.9-2.9l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.9-2.9l.1.1a1.7 1.7 0 0 0 1.9.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0-.3 1.9v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.4 1z"/></svg>
        </a>

        {{-- User dropdown --}}
        <div class="relative" x-data="{ open: false }">
            <button @click="open = !open" class="flex items-center gap-2 hover:bg-[#367fa9] rounded px-2 py-1.5">
                @if (auth()->user()->avatar)
                    <img src="{{ asset('storage/'.auth()->user()->avatar) }}" class="w-7 h-7 rounded-full object-cover" alt="">
                @else
                    <span class="w-7 h-7 rounded-full bg-white text-[#3c8dbc] font-bold flex items-center justify-center text-sm">{{ strtoupper(substr(auth()->user()->name, 0, 1)) }}</span>
                @endif
                <span class="text-sm hidden sm:inline">{{ auth()->user()->name }}</span>
            </button>
            <div x-show="open" @click.outside="open = false" x-cloak class="absolute right-0 mt-2 w-56 bg-white text-gray-700 rounded shadow-lg py-1 text-sm z-50">
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('people.show', auth()->user()) }}">View Assigned Items</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('account.requests.mine') }}">My Requests</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('account.accept') }}">Accept Items @if($myPendingAcceptances) <span class="bg-yellow-500 text-white text-xs px-1.5 rounded-full">{{ $myPendingAcceptances }}</span> @endif</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('account.requestable') }}">Requestable Items</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('account.api-tokens') }}">Manage API Keys</a>
                <a class="block px-4 py-2 hover:bg-gray-100" href="{{ route('profile.edit') }}">Edit Profile</a>
                <form method="POST" action="{{ route('logout') }}">
                    @csrf
                    <button class="block w-full text-left px-4 py-2 hover:bg-gray-100">Sign Out</button>
                </form>
            </div>
        </div>
    </header>

    <div class="flex flex-1 items-stretch">
        {{-- ===== Sidebar ===== --}}
        <aside class="w-56 shrink-0 bg-[#222d32] text-sm hidden md:block">
            <nav class="py-3 space-y-0.5">
                <a href="{{ route('dashboard') }}" class="block px-4 py-2 {{ $nav('dashboard') }}">Dashboard</a>

                <p class="px-4 pt-3 pb-1 text-[11px] uppercase tracking-wider text-gray-500">Assets</p>
                <a href="{{ route('assets.index') }}" class="block px-4 py-2 {{ $nav('assets.index') }}">List All</a>
                <a href="{{ route('assets.index', ['deployed' => 1]) }}" class="block px-4 py-2 text-gray-300 hover:bg-[#1a2226] hover:text-white border-l-4 border-transparent">Deployed</a>
                <a href="{{ route('assets.index', ['status_type' => 'deployable']) }}" class="block px-4 py-2 text-gray-300 hover:bg-[#1a2226] hover:text-white border-l-4 border-transparent">Ready to Deploy</a>
                <a href="{{ route('assets.index', ['status_type' => 'pending']) }}" class="block px-4 py-2 text-gray-300 hover:bg-[#1a2226] hover:text-white border-l-4 border-transparent">Pending</a>
                <a href="{{ route('assets.index', ['status_type' => 'archived']) }}" class="block px-4 py-2 text-gray-300 hover:bg-[#1a2226] hover:text-white border-l-4 border-transparent">Archived</a>
                <a href="{{ route('assets.index', ['audit_due' => 1]) }}" class="block px-4 py-2 text-gray-300 hover:bg-[#1a2226] hover:text-white border-l-4 border-transparent">Audit Due</a>
                <a href="{{ route('assets.index', ['deleted' => 1]) }}" class="block px-4 py-2 text-gray-300 hover:bg-[#1a2226] hover:text-white border-l-4 border-transparent">Deleted</a>
                <a href="{{ route('maintenances.index') }}" class="block px-4 py-2 {{ $nav('maintenances.*') }}">Maintenances</a>

                <p class="px-4 pt-3 pb-1 text-[11px] uppercase tracking-wider text-gray-500">Inventory</p>
                <a href="{{ route('licenses.index') }}" class="block px-4 py-2 {{ $nav('licenses.*') }}">Licenses</a>
                <a href="{{ route('accessories.index') }}" class="block px-4 py-2 {{ $nav('accessories.*') }}">Accessories</a>
                <a href="{{ route('consumables.index') }}" class="block px-4 py-2 {{ $nav('consumables.*') }}">Consumables</a>
                <a href="{{ route('components.index') }}" class="block px-4 py-2 {{ $nav('components.*') }}">Components</a>
                <a href="{{ route('kits.index') }}" class="block px-4 py-2 {{ $nav('kits.*') }}">Predefined Kits</a>
                <a href="{{ route('people.index') }}" class="block px-4 py-2 {{ $nav('people.*') }}">People</a>

                <p class="px-4 pt-3 pb-1 text-[11px] uppercase tracking-wider text-gray-500">My Account</p>
                <a href="{{ route('account.accept') }}" class="block px-4 py-2 {{ $nav('account.accept') }}">Unaccepted Items @if($myPendingAcceptances)<span class="bg-yellow-500 text-white text-xs px-1.5 rounded">{{ $myPendingAcceptances }}</span>@endif</a>
                <a href="{{ route('account.requestable') }}" class="block px-4 py-2 {{ $nav('account.requestable') }}">Requestable Items</a>
                <a href="{{ route('account.requests.mine') }}" class="block px-4 py-2 {{ $nav('account.requests.mine') }}">My Requests</a>
                @if (auth()->user()->hasPermission('admin'))
                    <a href="{{ route('admin.requests') }}" class="block px-4 py-2 {{ $nav('admin.requests') }}">Pending Requests @if($pendingRequestsCount)<span class="bg-red-500 text-white text-xs px-1.5 rounded">{{ $pendingRequestsCount }}</span>@endif</a>
                @endif
                <a href="{{ route('calendar') }}" class="block px-4 py-2 {{ $nav('calendar') }}">Calendar</a>
                <a href="{{ route('import.index') }}" class="block px-4 py-2 {{ $nav('import.*') }}">Import</a>

                <p class="px-4 pt-3 pb-1 text-[11px] uppercase tracking-wider text-gray-500">Settings</p>
                <a href="{{ route('admin.index') }}" class="block px-4 py-2 {{ $nav('admin.*') }}">Admin Settings</a>
                @foreach (['status-labels' => 'Status Labels', 'asset-models' => 'Asset Models', 'categories' => 'Categories', 'manufacturers' => 'Manufacturers', 'suppliers' => 'Suppliers', 'departments' => 'Departments', 'locations' => 'Locations', 'companies' => 'Companies', 'depreciations' => 'Depreciations', 'fieldsets' => 'Custom Fieldsets', 'custom-fields' => 'Custom Fields', 'maintenance-types' => 'Maintenance Types'] as $slug => $label)
                    <a href="{{ route('settings.index', $slug) }}" class="block px-4 py-1.5 text-gray-300 hover:bg-[#1a2226] hover:text-white border-l-4 {{ request()->route('entity') === $slug ? 'border-[#3c8dbc] bg-[#1a2226] text-white' : 'border-transparent' }}">{{ $label }}</a>
                @endforeach

                <p class="px-4 pt-3 pb-1 text-[11px] uppercase tracking-wider text-gray-500">Reports</p>
                <a href="{{ route('reports.activity') }}" class="block px-4 py-2 {{ $nav('reports.activity') }}">Activity Report</a>
                <a href="{{ route('reports.depreciation') }}" class="block px-4 py-2 {{ $nav('reports.depreciation') }}">Depreciation Report</a>
                <a href="{{ route('reports.licenses') }}" class="block px-4 py-2 {{ $nav('reports.licenses') }}">License Report</a>
                <a href="{{ route('reports.custom-assets') }}" class="block px-4 py-2 {{ $nav('reports.custom-assets') }}">Custom Asset Report</a>
                <a href="{{ route('reports.accessories') }}" class="block px-4 py-2 {{ $nav('reports.accessories') }}">Accessory Report</a>
                <a href="{{ route('reports.maintenances') }}" class="block px-4 py-2 {{ $nav('reports.maintenances') }}">Asset Maintenance Report</a>
                <a href="{{ route('reports.audit-log') }}" class="block px-4 py-2 {{ $nav('reports.audit-log') }}">Audit Log</a>
                <a href="{{ route('groups.index') }}" class="block px-4 py-2 {{ $nav('groups.*') }}">Groups</a>

                <div class="px-4 pt-4 pb-2">
                    <p class="text-[11px] uppercase tracking-wider text-gray-500 pb-2">Asset Status</p>
                    <div class="space-y-1.5 text-gray-300">
                        <div class="flex justify-between"><span>Ready to Deploy</span><span class="bg-green-600 text-white text-xs px-1.5 rounded">{{ $statusCounts['deployable']->assets_count ?? 0 }}</span></div>
                        <div class="flex justify-between"><span>Deployed</span><span class="bg-blue-600 text-white text-xs px-1.5 rounded">{{ $deployedCount }}</span></div>
                        <div class="flex justify-between"><span>Undeployable</span><span class="bg-yellow-600 text-white text-xs px-1.5 rounded">{{ $statusCounts['undeployable']->assets_count ?? 0 }}</span></div>
                        <div class="flex justify-between"><span>Archived</span><span class="bg-gray-600 text-white text-xs px-1.5 rounded">{{ $statusCounts['archived']->assets_count ?? 0 }}</span></div>
                    </div>
                </div>
            </nav>
        </aside>

        {{-- ===== Content ===== --}}
        <main class="flex-1 min-w-0 p-4 lg:p-6">
            @isset($header)
                <div class="mb-4">{{ $header }}</div>
            @endisset

            @if (session('success'))
                <div class="mb-4 bg-green-100 border border-green-300 text-green-800 px-4 py-3 rounded">{{ session('success') }}</div>
            @endif
            @if (session('error'))
                <div class="mb-4 bg-red-100 border border-red-300 text-red-800 px-4 py-3 rounded">{{ session('error') }}</div>
            @endif
            @if ($errors->any())
                <div class="mb-4 bg-red-100 border border-red-300 text-red-800 px-4 py-3 rounded">
                    <ul class="list-disc list-inside text-sm">
                        @foreach ($errors->all() as $error)<li>{{ $error }}</li>@endforeach
                    </ul>
                </div>
            @endif

            {{ $slot }}
        </main>
    </div>

    <footer class="bg-white border-t text-xs text-gray-500 px-6 py-3 flex justify-between">
        <span><strong>{{ $siteName }}</strong> — IT asset tracking for your organisation.</span>
        <span>Powered by Laravel</span>
    </footer>
</div>
</body>
</html>
