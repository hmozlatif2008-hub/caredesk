<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PatientResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return ['id' => $this->id, 'name' => trim($this->first_name.' '.$this->last_name), 'first_name' => $this->first_name,
            'last_name' => $this->last_name, 'phone' => $this->phone, 'email' => $this->email,
            'date_of_birth' => $this->date_of_birth?->toDateString(), 'preferred_language' => $this->preferred_language,
            'created_at' => $this->created_at, 'appointments_count' => $this->whenCounted('appointments'),
            'appointments' => $this->whenLoaded('appointments', fn () => $this->appointments->map(fn ($appointment) => ['id' => $appointment->id, 'starts_at' => $appointment->starts_at, 'ends_at' => $appointment->ends_at, 'status' => $appointment->status, 'practitioner' => $appointment->practitioner?->name, 'type' => $appointment->consultationType?->name]))];
    }
}
