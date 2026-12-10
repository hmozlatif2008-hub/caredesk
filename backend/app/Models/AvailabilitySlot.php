<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AvailabilitySlot extends Model
{
    protected $fillable = ['organisation_id', 'practitioner_id', 'weekday', 'starts_at', 'ends_at', 'valid_from', 'valid_until'];
    protected function casts(): array { return ['valid_from' => 'date', 'valid_until' => 'date']; }
    public function practitioner() { return $this->belongsTo(Practitioner::class); }
}
