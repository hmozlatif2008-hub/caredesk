<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AppointmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return ['id' => $this->id, 'patient_id' => $this->patient_id, 'practitioner_id' => $this->practitioner_id,
            'consultation_type_id' => $this->consultation_type_id, 'starts_at' => $this->starts_at, 'ends_at' => $this->ends_at,
            'duration_minutes' => $this->starts_at && $this->ends_at ? $this->starts_at->diffInMinutes($this->ends_at) : null,
            'status' => $this->status, 'patient' => $this->whenLoaded('patient', fn () => ['id' => $this->patient->id, 'name' => trim($this->patient->first_name.' '.$this->patient->last_name)]),
            'practitioner' => $this->whenLoaded('practitioner', fn () => ['id' => $this->practitioner->id, 'name' => $this->practitioner->name]),
            'consultation_type' => $this->whenLoaded('consultationType', fn () => ['id' => $this->consultationType->id, 'name' => $this->consultationType->name]),
            'created_at' => $this->created_at];
    }
}
