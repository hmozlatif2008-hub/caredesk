<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AppointmentRequest extends FormRequest
{
    public function authorize(): bool { return $this->user()?->organisation_id !== null; }
    public function rules(): array
    {
        return [
            'patient_id' => ['required', 'integer'],
            'practitioner_id' => ['required', 'integer'],
            'consultation_type_id' => ['nullable', 'integer'],
            'starts_at' => ['required', 'date', 'after_or_equal:now'],
            'duration_minutes' => ['required', 'integer', 'min:10', 'max:240'],
            'status' => ['sometimes', Rule::in(['scheduled', 'confirmed', 'completed', 'cancelled'])],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
