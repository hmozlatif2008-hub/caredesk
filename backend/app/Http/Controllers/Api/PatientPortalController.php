<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use Illuminate\Http\Request;

class PatientPortalController extends Controller
{
    public function show(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active && $user->account_type === 'patient' && $user->patient_id, 403, 'A patient account is required.');

        $patient = Patient::query()
            ->where('organisation_id', $user->organisation_id)
            ->whereKey($user->patient_id)
            ->firstOrFail();

        $appointments = $patient->appointments()
            ->with(['practitioner', 'consultationType'])
            ->orderByDesc('starts_at')
            ->limit(50)
            ->get()
            ->map(fn ($appointment) => [
                'id' => $appointment->id,
                'starts_at' => $appointment->starts_at,
                'ends_at' => $appointment->ends_at,
                'status' => $appointment->status,
                'practitioner' => $appointment->practitioner?->name,
                'consultation_type' => $appointment->consultationType?->name,
            ]);

        return response()->json(['data' => [
            'patient' => [
                'name' => $patient->name,
                'email' => $patient->email,
                'phone' => $patient->phone,
                'date_of_birth' => $patient->date_of_birth?->toDateString(),
                'clinic' => $patient->organisation->name,
            ],
            'appointments' => $appointments,
        ]]);
    }
}
