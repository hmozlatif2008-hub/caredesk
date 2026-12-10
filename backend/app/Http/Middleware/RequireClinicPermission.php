<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireClinicPermission
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $permissions = $request->user()?->role?->permissions ?? [];
        $impliedPermission = [
            'patients.view' => 'patients.manage',
            'appointments.view' => 'appointments.manage',
            'messages.view' => 'messages.manage',
        ][$permission] ?? null;
        abort_unless(
            in_array('*', $permissions, true)
                || in_array($permission, $permissions, true)
                || ($impliedPermission && in_array($impliedPermission, $permissions, true)),
            403,
            'You do not have permission to perform this action.'
        );
        return $next($request);
    }
}
