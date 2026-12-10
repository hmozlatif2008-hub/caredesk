<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Practitioner extends Model
{
    protected $fillable = ['organisation_id', 'name', 'email', 'phone', 'specialty', 'is_active', 'availability_configured'];
    protected function casts(): array { return ['is_active' => 'boolean', 'availability_configured' => 'boolean']; }
    public function organisation() { return $this->belongsTo(Organisation::class); }
    public function appointments() { return $this->hasMany(Appointment::class); }
    public function availabilitySlots() { return $this->hasMany(AvailabilitySlot::class); }
}
