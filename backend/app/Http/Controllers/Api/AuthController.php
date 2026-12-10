<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Organisation;
use App\Models\Patient;
use App\Models\Role;
use App\Models\User;
use App\Services\AuditService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $accountType = $request->validate(['account_type' => ['required', 'in:clinic_admin,patient']])['account_type'];
        $rules = [
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:12', 'confirmed'],
        ];
        if ($accountType === 'patient') {
            $rules += [
                'organisation_id' => ['required', 'integer', 'exists:organisations,id'],
                'first_name' => ['required', 'string', 'max:100'],
                'last_name' => ['required', 'string', 'max:100'],
                'phone' => ['required', 'string', 'max:32'],
                'date_of_birth' => ['nullable', 'date', 'before:today'],
            ];
        } else {
            $rules += [
                'name' => ['required', 'string', 'max:120'],
                'organisation_name' => ['required', 'string', 'max:160'],
            ];
        }
        $data = $request->validate($rules);
        $user = DB::transaction(function () use ($data, $accountType) {
            if ($accountType === 'patient') {
                $patient = Patient::create([
                    'organisation_id' => $data['organisation_id'],
                    'first_name' => $data['first_name'],
                    'last_name' => $data['last_name'],
                    'phone' => $data['phone'],
                    'email' => $data['email'],
                    'date_of_birth' => $data['date_of_birth'] ?? null,
                    'preferred_language' => 'fr',
                ]);

                return User::create([
                    'organisation_id' => $data['organisation_id'],
                    'account_type' => 'patient',
                    'patient_id' => $patient->id,
                    'name' => trim($data['first_name'].' '.$data['last_name']),
                    'email' => $data['email'],
                    'phone' => $data['phone'],
                    'password' => Hash::make($data['password']),
                ]);
            }

            $slug = Str::slug($data['organisation_name']);
            $organisation = Organisation::create(['name' => $data['organisation_name'], 'slug' => $slug.'-'.Str::lower(Str::random(5)), 'email' => $data['email']]);
            $role = Role::create(['organisation_id' => $organisation->id, 'name' => 'Owner', 'slug' => 'owner', 'permissions' => ['*']]);
            return User::create(['organisation_id' => $organisation->id, 'role_id' => $role->id, 'account_type' => 'clinic_admin', 'name' => $data['name'], 'email' => $data['email'], 'password' => Hash::make($data['password'])]);
        });
        Auth::login($user); $request->session()->regenerate();
        return response()->json(['data' => $this->userPayload($user)], 201);
    }

    public function clinics()
    {
        return response()->json(['data' => Organisation::query()->orderBy('name')->get(['id', 'name'])]);
    }

    public function login(Request $request)
    {
        $credentials = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string'], 'remember' => ['sometimes', 'boolean']]);
        if (! Auth::attempt(['email' => $credentials['email'], 'password' => $credentials['password'], 'is_active' => true], (bool) ($credentials['remember'] ?? false))) {
            throw ValidationException::withMessages(['email' => 'The provided credentials do not match our records.']);
        }
        if ($request->hasSession()) $request->session()->regenerate();
        return response()->json(['data' => $this->userPayload($request->user())]);
    }

    public function logout(Request $request)
    {
        Auth::logout(); $request->session()->invalidate(); $request->session()->regenerateToken();
        return response()->noContent();
    }

    public function changePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:12', 'confirmed'],
        ]);
        $user = $request->user();
        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'The current password is incorrect.']);
        }
        $user->forceFill(['password' => Hash::make($data['password'])])->save();
        if ($request->hasSession()) $request->session()->regenerate();
        AuditService::record($user, 'user.password_changed', $user);

        return response()->json(['data' => ['saved' => true]]);
    }

    public function user(Request $request) { return response()->json(['data' => $this->userPayload($request->user())]); }

    private function userPayload(User $user): array
    {
        return ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'phone' => $user->phone,
            'account_type' => $user->account_type ?? 'clinic_admin', 'patient_id' => $user->patient_id,
            'role' => $user->role?->name, 'permissions' => $user->role?->permissions ?? [],
            'organisation' => $user->organisation?->only(['id', 'name', 'slug', 'timezone', 'locale'])];
    }
}
