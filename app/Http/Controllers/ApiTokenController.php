<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

class ApiTokenController extends Controller
{
    public function index(): View
    {
        return view('account.api-tokens', [
            'tokens' => auth()->user()->tokens()->latest()->get(),
            'plainTextToken' => session('plainTextToken'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:255']]);
        $token = auth()->user()->createToken($data['name']);

        return redirect()->route('account.api-tokens')
            ->with('plainTextToken', $token->plainTextToken)
            ->with('success', 'API token created. Copy it now — it will not be shown again.');
    }

    public function destroy(int $id): RedirectResponse
    {
        auth()->user()->tokens()->where('id', $id)->delete();

        return back()->with('success', 'API token revoked.');
    }
}
