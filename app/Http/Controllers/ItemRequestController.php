<?php

namespace App\Http\Controllers;

use App\Models\Accessory;
use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\AssetModel;
use App\Models\ItemRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

class ItemRequestController extends Controller
{
    /** Requestable items catalogue for the logged-in user. */
    public function requestable(): View
    {
        return view('account.requestable', [
            'models' => AssetModel::with(['manufacturer', 'category'])->where('requestable', true)->orderBy('name')->get(),
            'assets' => Asset::with(['model', 'status'])->where('requestable', true)->orderBy('asset_tag')->get(),
            'accessories' => Accessory::with('category')->where('requestable', true)->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'item_type' => ['required', 'in:model,asset,accessory'],
            'item_id' => ['required', 'integer'],
            'qty' => ['nullable', 'integer', 'min:1', 'max:100'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);
        $exists = match ($data['item_type']) {
            'model' => AssetModel::where('id', $data['item_id'])->where('requestable', true)->exists(),
            'asset' => Asset::where('id', $data['item_id'])->where('requestable', true)->exists(),
            'accessory' => Accessory::where('id', $data['item_id'])->where('requestable', true)->exists(),
        };
        if (! $exists) {
            return back()->with('error', 'That item is not requestable.');
        }
        $itemRequest = ItemRequest::create([
            'user_id' => auth()->id(),
            'item_type' => $data['item_type'],
            'item_id' => $data['item_id'],
            'qty' => $data['qty'] ?? 1,
            'note' => $data['note'] ?? null,
            'status' => 'pending',
        ]);
        ActionLog::record('request', $data['item_type'], $itemRequest->item(), auth()->user(), 'user', $data['note'] ?? null);

        return redirect()->route('account.requests.mine')->with('success', 'Request submitted.');
    }

    /** "My Requests" for the logged-in user. */
    public function mine(): View
    {
        $requests = ItemRequest::where('user_id', auth()->id())->latest()->paginate(25);

        return view('account.my-requests', compact('requests'));
    }

    /** Admin "Pending Requests" page. */
    public function adminIndex(Request $request): View
    {
        $query = ItemRequest::with('user')->latest();
        if (! $request->input('all')) {
            $query->where('status', 'pending');
        }

        return view('account.admin-requests', ['requests' => $query->paginate(25)->withQueryString()]);
    }

    /** Fulfil: mark fulfilled and jump to the right checkout screen with the requester preselected. */
    public function fulfill(ItemRequest $itemRequest): RedirectResponse
    {
        $itemRequest->update(['status' => 'fulfilled', 'fulfilled_by' => auth()->id()]);
        ActionLog::record('fulfil request', $itemRequest->item_type, $itemRequest->item(), $itemRequest->user, 'user');

        return match ($itemRequest->item_type) {
            'asset' => redirect()->route('assets.checkout.form', [$itemRequest->item_id, 'user' => $itemRequest->user_id])
                ->with('success', 'Request fulfilled — complete the checkout for '.$itemRequest->user->name.'.'),
            'model' => redirect()->route('assets.index', ['model_id' => $itemRequest->item_id])
                ->with('success', 'Request fulfilled — pick a deployable asset of this model and check it out to '.$itemRequest->user->name.'.'),
            default => redirect()->route('accessories.show', $itemRequest->item_id)
                ->with('success', 'Request fulfilled — check the accessory out to '.$itemRequest->user->name.'.'),
        };
    }

    public function cancel(ItemRequest $itemRequest): RedirectResponse
    {
        $itemRequest->update(['status' => 'cancelled', 'fulfilled_by' => auth()->id()]);
        ActionLog::record('cancel request', $itemRequest->item_type, $itemRequest->item(), $itemRequest->user, 'user');

        return back()->with('success', 'Request cancelled.');
    }
}
