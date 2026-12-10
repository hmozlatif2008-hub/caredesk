<?php

namespace App\Services;

use App\Models\Appointment;

class AppointmentAssistantService
{
    public function __construct(private AppointmentService $appointments) {}

    /** Called only after a patient confirms a slot; all normal tenant and overlap checks still apply. */
    public function bookConfirmedSlot(int $organisationId, array $validatedAppointment): Appointment
    {
        return $this->appointments->save($organisationId, $validatedAppointment);
    }
}
