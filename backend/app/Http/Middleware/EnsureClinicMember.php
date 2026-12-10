<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use App\Models\User;
use Symfony\Component\HttpFoundation\Response;

class EnsureClinicMember
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        abort_unless($user, 401, 'Authentication is required.');
        $user = User::query()->with('role')->findOrFail($user->getKey());
        $request->setUserResolver(fn () => $user);
        abort_unless((bool) $user->getAttribute('is_active'), 403, 'This account is inactive.');
        abort_unless($user->getAttribute('account_type') !== 'patient', 403, 'A clinic team account is required.');
        abort_unless($user->getAttribute('organisation_id'), 403, 'An active clinic membership is required.');
        return $next($request);
    }
}
