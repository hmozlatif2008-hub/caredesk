<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class AuditService
{
    public static function record(User $user, string $action, ?Model $subject = null): void
    {
        AuditLog::create(['organisation_id' => $user->organisation_id, 'user_id' => $user->id, 'action' => $action,
            'subject_type' => $subject?->getMorphClass(), 'subject_id' => $subject?->getKey(),
            'ip_address' => app(Request::class)->ip(), 'metadata' => null, 'created_at' => now()]);
    }
}
