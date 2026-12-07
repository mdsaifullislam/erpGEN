<x-app-layout>
    @include('partials.page-header', ['title' => 'Calendar'])
    <p class="text-sm text-gray-500 mb-4">Expected checkins, license expirations, warranty expirations and upcoming audits, grouped by month.</p>
    @forelse ($grouped as $month => $monthEvents)
        <h2 class="font-semibold text-gray-700 mt-6 mb-3">{{ \Illuminate\Support\Carbon::createFromFormat('Y-m', $month)->format('F Y') }}</h2>
        <div class="bg-white rounded shadow-sm">
            <ul class="divide-y text-sm">
                @foreach ($monthEvents as $event)
                    <li class="px-4 py-3 flex items-center gap-4">
                        <div class="w-14 shrink-0 text-center">
                            <div class="text-xl font-bold" style="color: {{ $event['color'] }}">{{ \Illuminate\Support\Carbon::parse($event['date'])->format('d') }}</div>
                            <div class="text-xs text-gray-400">{{ \Illuminate\Support\Carbon::parse($event['date'])->format('D') }}</div>
                        </div>
                        <span class="px-2 py-0.5 rounded-full text-xs font-semibold text-white" style="background-color: {{ $event['color'] }}">{{ $event['type'] }}</span>
                        <div class="flex-1">
                            <a class="text-[#3c8dbc] hover:underline font-medium" href="{{ $event['url'] }}">{{ $event['title'] }}</a>
                            <div class="text-gray-500">{{ $event['detail'] }}</div>
                        </div>
                        <div class="text-gray-400 whitespace-nowrap">{{ \App\Support\Settings::formatDate($event['date']) }}</div>
                    </li>
                @endforeach
            </ul>
        </div>
    @empty
        <div class="bg-white rounded shadow-sm p-8 text-center text-gray-400">No dated events yet.</div>
    @endforelse
</x-app-layout>
