<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AgentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return ['id' => $this->id, 'name' => $this->name, 'language' => $this->language, 'voice' => $this->voice,
            'tone' => $this->tone, 'status' => $this->status, 'transfer_number' => $this->transfer_number,
            'working_hours' => $this->working_hours, 'welcome_message' => $this->whenLoaded('configuration', $this->configuration?->welcome_message),
            'closing_message' => $this->whenLoaded('configuration', $this->configuration?->closing_message), 'created_at' => $this->created_at];
    }
}
