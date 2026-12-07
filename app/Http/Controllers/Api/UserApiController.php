<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActionLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UserApiController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = User::with(['department', 'location', 'company', 'role', 'groups']);
        if ($request->filled('search')) {
            $s = $request->input('search');
            $query->where(fn ($q) => $q->where('name', 'like', "%{$s}%")->orWhere('email', 'like', "%{$s}%")->orWhere('username', 'like', "%{$s}%"));
        }

        return response()->json($query->paginate(min(100, max(1, $request->integer('per_page', 25)))));
    }

    public function show(User $user): JsonResponse
    {
        return response()->json($user->load(['department', 'location', 'company', 'role', 'groups', 'checkedOutAssets']));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validateUser($request);
        $data['password'] = Hash::make($data['password']);
        $data['email_verified_at'] = now();
        $user = User::create($data);
        ActionLog::record('create', 'user', $user);

        return response()->json($user, 201);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        $data = $this->validateUser($request, $user);
        if (! empty($data['password'])) {
            $data['password'] = Hash::make($data['password']);
        } else {
            unset($data['password']);
        }
        $user->update($data);
        ActionLog::record('update', 'user', $user);

        return response()->json($user);
    }

    public function destroy(User $user): JsonResponse
    {
        ActionLog::record('delete', 'user', $user->name);
        $user->delete();

        return response()->json(['message' => 'User deleted (soft).']);
    }

    private function validateUser(Request $request, ?User $user = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'username' => ['nullable', 'string', 'max:255', Rule::unique('users', 'username')->ignore($user?->id)],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user?->id)],
            'password' => [$user ? 'nullable' : 'required', 'string', 'min:8'],
            'job_title' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:255'],
            'employee_num' => ['nullable', 'string', 'max:255'],
            'department_id' => ['nullable', 'exists:departments,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'company_id' => ['nullable', 'exists:companies,id'],
            'activated' => ['nullable', 'boolean'],
        ]);
    }
}
