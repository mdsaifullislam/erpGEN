<x-app-layout>
    @include('partials.page-header', ['title' => 'Admin Settings'])
    <div class="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        @php
            $tiles = [
                ['branding', 'Branding', 'Site name, logo, login text'],
                ['general', 'General Settings', 'Per-page, EULA, audit interval, alert email'],
                ['security', 'Security', 'Password restrictions'],
                ['localization', 'Localization', 'Language & date display'],
                ['notifications', 'Notifications', 'Email alerts & low-stock thresholds'],
                ['asset-tags', 'Asset Tags', 'Auto-increment, prefix, zero-fill'],
                ['labels', 'Labels', 'Barcode & label settings'],
            ];
        @endphp
        @foreach ($tiles as [$slug, $title, $desc])
            <a href="{{ route('admin.section', $slug) }}" class="bg-white rounded shadow-sm p-5 hover:shadow block">
                <div class="font-semibold text-[#3c8dbc]">{{ $title }}</div>
                <div class="text-sm text-gray-500 mt-1">{{ $desc }}</div>
            </a>
        @endforeach
        <a href="{{ route('groups.index') }}" class="bg-white rounded shadow-sm p-5 hover:shadow block">
            <div class="font-semibold text-[#3c8dbc]">Groups</div>
            <div class="text-sm text-gray-500 mt-1">Permission groups for users</div>
        </a>
        <a href="{{ route('settings.index', 'fieldsets') }}" class="bg-white rounded shadow-sm p-5 hover:shadow block">
            <div class="font-semibold text-[#3c8dbc]">Custom Fields</div>
            <div class="text-sm text-gray-500 mt-1">Fieldsets & custom fields for asset models</div>
        </a>
        <a href="{{ route('admin.backup') }}" class="bg-white rounded shadow-sm p-5 hover:shadow block">
            <div class="font-semibold text-[#3c8dbc]">Backups &amp; Restore</div>
            <div class="text-sm text-gray-500 mt-1">Download a JSON backup of all main tables</div>
        </a>
        <a href="{{ route('account.api-tokens') }}" class="bg-white rounded shadow-sm p-5 hover:shadow block">
            <div class="font-semibold text-[#3c8dbc]">OAuth &amp; API</div>
            <div class="text-sm text-gray-500 mt-1">Personal API tokens for the REST API</div>
        </a>
        <a href="{{ route('reports.audit-log') }}" class="bg-white rounded shadow-sm p-5 hover:shadow block">
            <div class="font-semibold text-[#3c8dbc]">Audit Log</div>
            <div class="text-sm text-gray-500 mt-1">Full activity / audit trail</div>
        </a>
    </div>
</x-app-layout>
