<?php

namespace App\Http\Controllers;

use App\Models\Asset;
use App\Models\License;
use Illuminate\Support\Carbon;
use Illuminate\View\View;

class CalendarController extends Controller
{
    /** Agenda of upcoming dated events: expected checkins, license & warranty expirations, audits. */
    public function index(): View
    {
        $events = collect();

        Asset::with(['model', 'assignedUser'])->whereNotNull('expected_checkin')->get()
            ->each(fn ($a) => $events->push($this->event($a->expected_checkin, 'Expected Checkin', $a->asset_tag.' — '.$a->name, 'Checked out to '.($a->assignee()?->name ?? '—'), route('assets.show', $a), '#3c8dbc')));

        License::whereNotNull('expiration_date')->get()
            ->each(fn ($l) => $events->push($this->event($l->expiration_date, 'License Expiration', $l->name, $l->seats.' seats', route('licenses.show', $l), '#dd4b39')));

        Asset::with('model')->whereNotNull('purchase_date')->whereNotNull('warranty_months')->get()
            ->each(function ($a) use ($events) {
                $expires = $a->warrantyExpires();
                if ($expires) {
                    $events->push($this->event($expires, 'Warranty Expiration', $a->asset_tag.' — '.$a->name, $a->warranty_months.' month warranty', route('assets.show', $a), '#f39c12'));
                }
            });

        Asset::with('model')->whereNotNull('next_audit_date')->get()
            ->each(fn ($a) => $events->push($this->event($a->next_audit_date, 'Audit Due', $a->asset_tag.' — '.$a->name, 'Last audit: '.($a->last_audit_date?->format('M d, Y') ?? 'never'), route('assets.show', $a), '#605ca8')));

        $events = $events->sortBy('date')->values();
        $grouped = $events->groupBy(fn ($e) => Carbon::parse($e['date'])->format('Y-m'));

        return view('calendar.index', compact('events', 'grouped'));
    }

    private function event($date, string $type, string $title, string $detail, string $url, string $color): array
    {
        return [
            'date' => $date instanceof Carbon ? $date->toDateString() : Carbon::parse($date)->toDateString(),
            'type' => $type, 'title' => $title, 'detail' => $detail, 'url' => $url, 'color' => $color,
        ];
    }
}
