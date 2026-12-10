<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Organisation;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use App\Services\AuditService;

class SettingsController extends Controller
{
    private const SECTIONS = ['clinic', 'general', 'language', 'security'];
    public function profile(Request $request) { return $this->show($request, 'profile'); }
    public function updateProfile(Request $request)
    {
        $user = $request->user();
        $data = $request->validate(['name' => ['required', 'string', 'max:120'], 'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)], 'phone' => ['nullable', 'string', 'max:32']]);
        $user->update($data); AuditService::record($user, 'user.profile_updated', $user);
        return response()->json(['data' => ['saved' => true]]);
    }
    public function show(Request $request, string $section)
    {
        abort_unless(in_array($section, [...self::SECTIONS, 'profile'], true), 404);
        $user = $request->user(); $organisation = $user->organisation;
        $data = match ($section) {
            'clinic' => ['name' => $organisation->name, 'email' => $organisation->email, 'phone' => $organisation->phone, 'address' => $organisation->settings['address'] ?? null],
            'profile' => ['name' => $user->name, 'email' => $user->email, 'phone' => $user->phone],
            'security' => ['authentication' => 'Sanctum session cookies', 'session_lifetime_minutes' => config('session.lifetime'), 'password_minimum_length' => 12, 'organisation_scoping' => true, 'two_factor_status' => 'Not configured'],
            default => (array) ($organisation->settings[$section] ?? []),
        };
        return response()->json(['data' => $data]);
    }
    public function update(Request $request, string $section)
    {
        abort_unless(in_array($section, [...self::SECTIONS, 'profile'], true), 404);
        abort_if($section === 'security', 405, 'Security status is managed by the application configuration.');
        $user = $request->user(); $organisation = $user->organisation;
        if ($section === 'clinic') {
            $data = $request->validate(['name' => ['required', 'string', 'max:160'], 'email' => ['nullable', 'email', 'max:255'], 'phone' => ['nullable', 'string', 'max:32'], 'address' => ['nullable', 'string', 'max:500']]);
            $organisation->update(collect($data)->except('address')->all()); $settings = $organisation->settings ?? []; $settings['address'] = $data['address'] ?? null; $organisation->update(['settings' => $settings]);
            AuditService::record($user, 'clinic.profile_updated', $organisation);
        } elseif ($section === 'profile') {
            $data = $request->validate(['name' => ['required', 'string', 'max:120'], 'email' => ['required', 'email', Rule::unique('users', 'email')->ignore($user->id)], 'phone' => ['nullable', 'string', 'max:32']]); $user->update($data); AuditService::record($user, 'user.profile_updated', $user);
        } else {
            $rules = match ($section) {
                'general' => ['date_format' => ['nullable', 'string', 'max:32'], 'timezone' => ['nullable', 'timezone'], 'appointment_buffer' => ['nullable', 'integer', 'min:0', 'max:120']],
                'language' => ['language' => ['nullable', 'string', 'max:12'], 'timezone' => ['nullable', 'timezone']],
                'security' => ['session_timeout' => ['nullable', 'integer', 'min:5', 'max:1440'], 'require_two_factor' => ['nullable', 'boolean']],
            };
            $data = $request->validate($rules); $settings = $organisation->settings ?? []; $settings[$section] = $data; $organisation->update(['settings' => $settings]); AuditService::record($user, 'settings.'.$section.'_updated', $organisation);
        }
        return response()->json(['data' => ['saved' => true]]);
    }
    public function users(Request $request)
    {
        return User::query()->where('organisation_id', $request->user()->organisation_id)->with('role:id,name')->orderBy('name')->get(['id', 'role_id', 'name', 'email', 'phone', 'is_active'])->map(fn ($user) => [...$user->toArray(), 'role' => $user->role?->name]);
    }
    public function roles(Request $request) { return Role::query()->where('organisation_id', $request->user()->organisation_id)->orderBy('name')->get(['id', 'name', 'slug', 'permissions']); }
    public function storeUser(Request $request)
    {
        $organisationId = $request->user()->organisation_id;
        $data = $request->validate(['name' => ['required', 'string', 'max:120'], 'email' => ['required', 'email', 'max:255', 'unique:users,email'], 'phone' => ['nullable', 'string', 'max:32'], 'password' => ['required', 'string', 'min:12'], 'role_id' => ['nullable', 'integer']]);
        if (! empty($data['role_id'])) abort_unless(Role::query()->where('organisation_id', $organisationId)->whereKey($data['role_id'])->exists(), 422);
        $user = User::create(['organisation_id' => $organisationId, 'role_id' => $data['role_id'] ?? null, 'name' => $data['name'], 'email' => $data['email'], 'phone' => $data['phone'] ?? null, 'password' => Hash::make($data['password'])]);
        AuditService::record($request->user(), 'team_member.created', $user);
        return response()->json(['data' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email]], 201);
    }
    public function updateUser(Request $request, int $id)
    {
        $organisationId = $request->user()->organisation_id;
        $user = User::query()->where('organisation_id', $organisationId)->findOrFail($id);
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['sometimes', 'nullable', 'string', 'max:32'],
            'role_id' => ['sometimes', 'nullable', 'integer'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        $changingOwnAccess = $user->is($request->user()) && (
            (array_key_exists('is_active', $data) && ! $data['is_active']) ||
            (array_key_exists('role_id', $data) && (int) ($data['role_id'] ?? 0) !== (int) $user->role_id)
        );
        abort_if($changingOwnAccess, 422, 'Ask another administrator to change your account access.');
        if (array_key_exists('role_id', $data) && $data['role_id'] !== null) {
            abort_unless(Role::query()->where('organisation_id', $organisationId)->whereKey($data['role_id'])->exists(), 422);
        }
        $user->update($data);
        AuditService::record($request->user(), 'team_member.updated', $user);

        return response()->json(['data' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'role_id' => $user->role_id, 'is_active' => $user->is_active]]);
    }
    public function storeRole(Request $request)
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:80'], 'permissions' => ['required', 'array'], 'permissions.*' => ['string', Rule::in(['patients.view', 'patients.manage', 'appointments.view', 'appointments.manage', 'calls.view', 'agents.manage', 'messages.view', 'messages.manage', 'settings.manage'])]]);
        $role = Role::create(['organisation_id' => $request->user()->organisation_id, 'name' => $data['name'], 'slug' => Str::slug($data['name']), 'permissions' => array_values(array_unique($data['permissions']))]);
        AuditService::record($request->user(), 'role.created', $role);
        return response()->json(['data' => $role], 201);
    }
    public function updateRole(Request $request, int $id)
    {
        $role = Role::query()->where('organisation_id', $request->user()->organisation_id)->findOrFail($id);
        abort_if($role->slug === 'owner', 403, 'The owner role cannot be edited.');
        $data = $request->validate(['name' => ['sometimes', 'string', 'max:80'], 'permissions' => ['sometimes', 'array'], 'permissions.*' => ['string', Rule::in(['patients.view', 'patients.manage', 'appointments.view', 'appointments.manage', 'calls.view', 'agents.manage', 'messages.view', 'messages.manage', 'settings.manage'])]]);
        if (isset($data['name'])) { $data['slug'] = Str::slug($data['name']); }
        $role->update($data); AuditService::record($request->user(), 'role.updated', $role); return response()->json(['data' => $role->refresh()]);
    }
}
