<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\Company;
use App\Models\Department;
use App\Models\Location;
use App\Models\Group;
use App\Models\Role;
use App\Support\Settings;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PeopleController extends Controller
{
    public function index(Request $request): View
    {
        $query = User::with(['department', 'location', 'role', 'groups'])->withCount('checkedOutAssets')->orderBy('name');
        if ($request->input('deleted')) {
            $query->onlyTrashed();
        }
        if ($search = $request->input('search')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")
                ->orWhere('username', 'like', "%{$search}%"));
        }

        return view('people.index', ['people' => $query->paginate(25)->withQueryString()]);
    }

    public function export(Request $request): StreamedResponse
    {
        $query = User::with(['department', 'location', 'company', 'role'])->withCount('checkedOutAssets')->orderBy('name');
        if ($search = $request->input('search')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")
                ->orWhere('username', 'like', "%{$search}%"));
        }
        $rows = $query->get()->map(fn ($u) => [
            $u->name, $u->username, $u->email, $u->job_title, $u->employee_num, $u->phone,
            $u->department?->name, $u->location?->name, $u->company?->name, $u->role?->name,
            $u->checked_out_assets_count, $u->activated ? 'Yes' : 'No',
        ]);

        return \App\Support\CsvExport::download('people.csv', ['Name', 'Username', 'Email', 'Job Title', 'Employee No', 'Phone', 'Department', 'Location', 'Company', 'Role', 'Assets Checked Out', 'Activated'], $rows);
    }

    public function create(): View
    {
        return view('people.create', ['person' => new User] + $this->formData());
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validatePerson($request);
        $groupIds = $data['groups'] ?? [];
        unset($data['groups']);
        $data['password'] = Hash::make($data['password']);
        $data['email_verified_at'] = now();
        if ($request->hasFile('avatar')) {
            $data['avatar'] = $request->file('avatar')->store('users/avatars', 'public');
        }
        $person = User::create($data);
        $person->groups()->sync($groupIds);
        ActionLog::record('create', 'user', $person);

        return redirect()->route('people.show', $person)->with('success', 'Person created.');
    }

    public function show(User $person): View
    {
        $person->load(['department', 'location', 'company', 'role', 'groups', 'checkedOutAssets.model', 'licenseSeats.license', 'accessoryCheckouts.accessory', 'consumableAssignments.consumable']);
        $history = ActionLog::where('user_id', $person->id)->latest()->take(25)->get();

        return view('people.show', compact('person', 'history'));
    }

    public function edit(User $person): View
    {
        return view('people.edit', ['person' => $person] + $this->formData());
    }

    public function update(Request $request, User $person): RedirectResponse
    {
        $data = $this->validatePerson($request, $person);
        $groupIds = $data['groups'] ?? [];
        unset($data['groups']);
        if ($request->hasFile('avatar')) {
            $data['avatar'] = $request->file('avatar')->store('users/avatars', 'public');
        }
        if (! empty($data['password'])) {
            $data['password'] = Hash::make($data['password']);
        } else {
            unset($data['password']);
        }
        $person->update($data);
        $person->groups()->sync($groupIds);
        ActionLog::record('update', 'user', $person);

        return redirect()->route('people.show', $person)->with('success', 'Person updated.');
    }

    public function destroy(User $person): RedirectResponse
    {
        if ($person->id === auth()->id()) {
            return back()->with('error', 'You cannot delete your own account.');
        }
        ActionLog::record('delete', 'user', $person->name);
        $person->delete();

        return redirect()->route('people.index')->with('success', 'Person deleted (can be restored from Deleted People).');
    }

    public function restore(int $id): RedirectResponse
    {
        $person = User::onlyTrashed()->findOrFail($id);
        $person->restore();
        ActionLog::record('restore', 'user', $person);

        return redirect()->route('people.index', ['deleted' => 1])->with('success', 'Person restored.');
    }

    public function forceDelete(int $id): RedirectResponse
    {
        $person = User::onlyTrashed()->findOrFail($id);
        if ($person->id === auth()->id()) {
            return back()->with('error', 'You cannot permanently delete your own account.');
        }
        ActionLog::record('force delete', 'user', $person->name);
        $person->forceDelete();

        return redirect()->route('people.index', ['deleted' => 1])->with('success', 'Person permanently deleted.');
    }

    private function validatePerson(Request $request, ?User $person = null): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'username' => ['nullable', 'string', 'max:255', Rule::unique('users', 'username')->ignore($person?->id)],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($person?->id)],
            'password' => [$person ? 'nullable' : 'required', 'string', 'min:'.max(4, Settings::int('password_min_length', 8))],
            'job_title' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:255'],
            'employee_num' => ['nullable', 'string', 'max:255'],
            'role_id' => ['nullable', 'exists:roles,id'],
            'department_id' => ['nullable', 'exists:departments,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'company_id' => ['nullable', 'exists:companies,id'],
            'manager_id' => ['nullable', 'exists:users,id'],
            'activated' => ['nullable', 'boolean'],
            'avatar' => ['nullable', 'image', 'max:5120'],
            'groups' => ['nullable', 'array'],
            'groups.*' => ['exists:groups,id'],
        ]);
        unset($data['avatar']);
        $data['activated'] = $request->boolean('activated', $person ? $person->activated : true);

        return $data;
    }

    private function formData(): array
    {
        return [
            'roles' => Role::orderBy('name')->get(),
            'departments' => Department::orderBy('name')->get(),
            'locations' => Location::orderBy('name')->get(),
            'companies' => Company::orderBy('name')->get(),
            'managers' => User::orderBy('name')->get(),
            'groups' => Group::orderBy('name')->get(),
        ];
    }
}
