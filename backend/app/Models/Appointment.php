<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Appointment extends Model
{
    protected $fillable = ['organisation_id', 'patient_id', 'practitioner_id', 'consultation_type_id', 'starts_at', 'ends_at', 'status', 'notes'];
    protected function casts(): array { return ['starts_at' => 'immutable_datetime', 'ends_at' => 'immutable_datetime']; }
    protected $hidden = ['notes'];
    public function organisation() { return $this->belongsTo(Organisation::class); }
    public function patient() { return $this->belongsTo(Patient::class); }
    public function practitioner() { return $this->belongsTo(Practitioner::class); }
    public function consultationType() { return $this->belongsTo(ConsultationType::class); }
}
