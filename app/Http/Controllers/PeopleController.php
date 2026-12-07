<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\Company;
use App\Models\Department;
use App\Models\Location;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

class PeopleController extends Controller
{
    public function index(Request $request): View
    {
        $query = User::with(['department', 'location', 'role'])->withCount('checkedOutAssets')->orderBy('name');
        if ($search = $request->input('search')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")
                ->orWhere('username', 'like', "%{$search}%"));
        }

        return view('people.index', ['people' => $query->paginate(25)->withQueryString()]);
    }

    public function create(): View
    {
        return view('people.create', ['person' => new User] + $this->formData());
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validatePerson($request);
        $data['password'] = Hash::make($data['password']);
        $data['email_verified_at'] = now();
        $person = User::create($data);
        ActionLog::record('create', 'user', $person);

        return redirect()->route('people.show', $person)->with('success', 'Person created.');
    }

    public function show(User $person): View
    {
        $person->load(['department', 'location', 'company', 'role', 'checkedOutAssets.model', 'licenseSeats.license', 'accessoryCheckouts.accessory']);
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
        if (! empty($data['password'])) {
            $data['password'] = Hash::make($data['password']);
        } else {
            unset($data['password']);
        }
        $person->update($data);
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

        return redirect()->route('people.index')->with('success', 'Person deleted.');
    }

    private function validatePerson(Request $request, ?User $person = null): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'username' => ['nullable', 'string', 'max:255', Rule::unique('users', 'username')->ignore($person?->id)],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($person?->id)],
            'password' => [$person ? 'nullable' : 'required', 'string', 'min:8'],
            'job_title' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:255'],
            'employee_num' => ['nullable', 'string', 'max:255'],
            'role_id' => ['nullable', 'exists:roles,id'],
            'department_id' => ['nullable', 'exists:departments,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'company_id' => ['nullable', 'exists:companies,id'],
            'manager_id' => ['nullable', 'exists:users,id'],
            'activated' => ['nullable', 'boolean'],
        ]);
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
        ];
    }
}
