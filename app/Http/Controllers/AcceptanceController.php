<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\AssetAcceptance;
use App\Services\CheckoutService;
use App\Support\Settings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

class AcceptanceController extends Controller
{
    public function __construct(private CheckoutService $checkoutService) {}

    /** "Unaccepted Items" — the logged-in user's pending acceptances. */
    public function index(): View
    {
        $acceptances = AssetAcceptance::with(['asset.model.category', 'asset.status'])
            ->where('assigned_to', auth()->id())
            ->latest()->paginate(25);

        return view('account.accept', [
            'acceptances' => $acceptances,
            'defaultEula' => Settings::get('default_eula'),
        ]);
    }

    public function accept(Request $request, AssetAcceptance $acceptance): RedirectResponse
    {
        abort_unless($acceptance->assigned_to === auth()->id(), 403);
        if ($acceptance->status !== 'pending') {
            return back()->with('error', 'This item was already '.$acceptance->status.'.');
        }
        $data = $request->validate([
            'signature' => ['required', 'string', 'max:255'],
        ]);
        $acceptance->update([
            'status' => 'accepted',
            'signature' => $data['signature'],
            'accepted_at' => now(),
        ]);
        ActionLog::record('accept', 'asset', $acceptance->asset, auth()->user(), 'user', 'Signed: '.$data['signature']);

        return back()->with('success', 'You accepted '.$acceptance->asset->asset_tag.'.');
    }

    public function decline(Request $request, AssetAcceptance $acceptance): RedirectResponse
    {
        abort_unless($acceptance->assigned_to === auth()->id(), 403);
        if ($acceptance->status !== 'pending') {
            return back()->with('error', 'This item was already '.$acceptance->status.'.');
        }
        $data = $request->validate(['note' => ['nullable', 'string', 'max:1000']]);
        $acceptance->update(['status' => 'declined', 'note' => $data['note'] ?? null]);
        ActionLog::record('decline', 'asset', $acceptance->asset, auth()->user(), 'user', $data['note'] ?? null);

        // Declining returns the asset to stock.
        $asset = $acceptance->asset;
        if ($asset && $asset->assigned_to === auth()->id() && $asset->assigned_type === 'user') {
            $this->checkoutService->checkin($asset, null, null, 'Acceptance declined by user');
        }

        return back()->with('success', 'You declined '.$acceptance->asset->asset_tag.' — the asset has been checked back in.');
    }
}
