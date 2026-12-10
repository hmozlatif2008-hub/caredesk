<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CallResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return ['id' => $this->id, 'caller_name' => $this->caller_name, 'phone_number' => $this->phone_number,
            'direction' => $this->direction, 'status' => $this->status, 'started_at' => $this->started_at,
            'duration_seconds' => $this->duration_seconds, 'summary' => $this->summary,
            'patient' => $this->whenLoaded('patient', fn () => $this->patient ? ['id' => $this->patient->id, 'name' => trim($this->patient->first_name.' '.$this->patient->last_name)] : null),
            'agent' => $this->whenLoaded('agent', fn () => $this->agent ? ['id' => $this->agent->id, 'name' => $this->agent->name] : null),
            'transcription' => $this->whenLoaded('transcription', fn () => $this->transcription ? ['language' => $this->transcription->language, 'content' => $this->transcription->content] : null),
            'recording' => $this->whenLoaded('recording', fn () => $this->recording ? ['url' => route('calls.recording', $this->id)] : null)];
    }
}
