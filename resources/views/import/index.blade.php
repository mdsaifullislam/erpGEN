<x-app-layout>
    @include('partials.page-header', ['title' => 'Import'])
    @if (session('import_result'))
        @php $r = session('import_result'); @endphp
        <div class="mb-4 bg-blue-50 border border-blue-200 text-blue-800 px-4 py-3 rounded text-sm">
            <strong>{{ $r['type'] }} import finished:</strong> {{ $r['created'] }} created, {{ $r['skipped'] }} skipped.
            @if ($r['errors'])
                <ul class="list-disc list-inside mt-2">
                    @foreach (array_slice($r['errors'], 0, 20) as $e)<li>{{ $e }}</li>@endforeach
                </ul>
            @endif
        </div>
    @endif
    <div class="grid lg:grid-cols-2 gap-6">
        <div class="bg-white rounded shadow-sm p-6">
            <h2 class="font-semibold mb-2">Import Assets</h2>
            <p class="text-sm text-gray-500 mb-4">CSV with headers: <code>asset_tag, name, serial, model, status, category, manufacturer, location, purchase_cost, purchase_date</code>. Missing models, categories, manufacturers, statuses and locations are created automatically. Existing asset tags are skipped.</p>
            <a href="{{ route('import.sample', 'assets') }}" class="text-sm text-[#3c8dbc] hover:underline">Download sample CSV</a>
            <form method="POST" enctype="multipart/form-data" action="{{ route('import.assets') }}" class="mt-4 flex gap-2 items-center">
                @csrf
                <input type="file" name="csv" accept=".csv,.txt" required class="text-sm">
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Import Assets</button>
            </form>
        </div>
        <div class="bg-white rounded shadow-sm p-6">
            <h2 class="font-semibold mb-2">Import Users</h2>
            <p class="text-sm text-gray-500 mb-4">CSV with headers: <code>name, email, username, job_title, department, location</code> (optional: phone, employee_num, password — default password is “password”). Existing emails are skipped.</p>
            <a href="{{ route('import.sample', 'users') }}" class="text-sm text-[#3c8dbc] hover:underline">Download sample CSV</a>
            <form method="POST" enctype="multipart/form-data" action="{{ route('import.users') }}" class="mt-4 flex gap-2 items-center">
                @csrf
                <input type="file" name="csv" accept=".csv,.txt" required class="text-sm">
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Import Users</button>
            </form>
        </div>
    </div>
</x-app-layout>
