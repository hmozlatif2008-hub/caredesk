<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AgentConfiguration extends Model
{
    protected $fillable = ['organisation_id', 'agent_id', 'welcome_message', 'closing_message', 'settings'];
    protected function casts(): array { return ['settings' => 'array']; }
    public function agent() { return $this->belongsTo(Agent::class); }
}
