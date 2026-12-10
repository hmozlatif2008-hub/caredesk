<?php

namespace App\Services;

use App\Models\Appointment;
use App\Models\Patient;
use App\Models\Practitioner;
use App\Models\ConsultationType;
use App\Models\Organisation;
use App\Models\AvailabilitySlot;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AppointmentService
{
    public function save(int $organisationId, array $data, ?Appointment $appointment = null): Appointment
    {
        return DB::transaction(function () use ($organisationId, $data, $appointment) {
            $practitioner = Practitioner::query()->where('organisation_id', $organisationId)
                ->whereKey($data['practitioner_id'])->lockForUpdate()->first();
            $patientExists = Patient::query()->where('organisation_id', $organisationId)->whereKey($data['patient_id'])->exists();
            if (! $practitioner || ! $patientExists) {
                throw ValidationException::withMessages(['patient_id' => 'Select a patient and practitioner from this clinic.']);
            }
            if (! empty($data['consultation_type_id']) && ! ConsultationType::query()->where('organisation_id', $organisationId)->whereKey($data['consultation_type_id'])->exists()) {
                throw ValidationException::withMessages(['consultation_type_id' => 'The consultation type is not part of this clinic.']);
            }

            $timezone = Organisation::query()->whereKey($organisationId)->value('timezone') ?: 'UTC';
            $start = \Illuminate\Support\Carbon::parse($data['starts_at'], $timezone)->utc();
            $end = $start->copy()->addMinutes((int) $data['duration_minutes']);
            $localStart = $start->copy()->timezone($timezone);
            $hasSchedule = $practitioner->availability_configured;
            if ($hasSchedule) {
                $insideAvailability = AvailabilitySlot::query()->where('organisation_id', $organisationId)->where('practitioner_id', $practitioner->id)
                    ->where('weekday', $localStart->dayOfWeek)->whereTime('starts_at', '<=', $localStart->format('H:i:s'))->whereTime('ends_at', '>=', $localStart->copy()->addMinutes((int) $data['duration_minutes'])->format('H:i:s'))
                    ->where(fn ($query) => $query->whereNull('valid_from')->orWhereDate('valid_from', '<=', $localStart->toDateString()))
                    ->where(fn ($query) => $query->whereNull('valid_until')->orWhereDate('valid_until', '>=', $localStart->toDateString()))->exists();
                if (! $insideAvailability) throw ValidationException::withMessages(['starts_at' => 'This practitioner is not available at the selected time.']);
            }
            $overlap = Appointment::query()->where('organisation_id', $organisationId)
                ->where('practitioner_id', $practitioner->id)
                ->whereNotIn('status', ['cancelled'])
                ->where('starts_at', '<', $end)->where('ends_at', '>', $start)
                ->when($appointment, fn ($query) => $query->where('id', '<>', $appointment->id))
                ->exists();
            if ($overlap) {
                throw ValidationException::withMessages(['starts_at' => 'This practitioner already has an appointment during that time.']);
            }

            $appointment ??= new Appointment();
            $appointment->fill([
                'organisation_id' => $organisationId,
                'patient_id' => (int) $data['patient_id'],
                'practitioner_id' => (int) $data['practitioner_id'],
                'consultation_type_id' => $data['consultation_type_id'] ?? null,
                'starts_at' => $start,
                'ends_at' => $end,
                'status' => $data['status'] ?? $appointment->status ?? 'scheduled',
                'notes' => $data['notes'] ?? null,
            ])->save();

            return $appointment->load(['patient', 'practitioner', 'consultationType']);
        });
    }
}
