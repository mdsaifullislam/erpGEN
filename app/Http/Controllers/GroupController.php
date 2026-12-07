<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\Group;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

class GroupController extends Controller
{
    public function index(): View
    {
        return view('groups.index', ['groups' => Group::withCount('users')->orderBy('name')->paginate(25)]);
    }

    public function create(): View
    {
        return view('groups.form', ['group' => new Group, 'permissions' => Group::PERMISSIONS]);
    }

    public function store(Request $request): RedirectResponse
    {
        $group = Group::create($this->validateGroup($request));
        ActionLog::record('create', 'group', $group);

        return redirect()->route('groups.index')->with('success', 'Group created.');
    }

    public function edit(Group $group): View
    {
        return view('groups.form', ['group' => $group, 'permissions' => Group::PERMISSIONS]);
    }

    public function update(Request $request, Group $group): RedirectResponse
    {
        $group->update($this->validateGroup($request));
        ActionLog::record('update', 'group', $group);

        return redirect()->route('groups.index')->with('success', 'Group updated.');
    }

    public function destroy(Group $group): RedirectResponse
    {
        ActionLog::record('delete', 'group', $group->name);
        $group->delete();

        return redirect()->route('groups.index')->with('success', 'Group deleted.');
    }

    private function validateGroup(Request $request): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string'],
        ]);
        $data['permissions'] = array_values(array_intersect($data['permissions'] ?? [], array_merge(Group::PERMISSIONS, ['*'])));

        return $data;
    }
}
