<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CallRecord extends Model
{
    protected $table = 'calls';
    protected $fillable = ['organisation_id', 'patient_id', 'agent_id', 'caller_name', 'phone_number', 'direction', 'status', 'started_at', 'duration_seconds', 'summary'];
    protected function casts(): array { return ['started_at' => 'immutable_datetime']; }
    protected $hidden = ['summary'];
    public function patient() { return $this->belongsTo(Patient::class); }
    public function agent() { return $this->belongsTo(Agent::class); }
    public function transcription() { return $this->hasOne(Transcription::class, 'call_id'); }
    public function recording() { return $this->hasOne(CallRecording::class, 'call_id'); }
}
