<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Patient extends Model
{
    use SoftDeletes;
    protected $fillable = ['organisation_id', 'first_name', 'last_name', 'phone', 'email', 'date_of_birth', 'preferred_language'];
    protected function casts(): array { return ['date_of_birth' => 'date']; }
    public function organisation() { return $this->belongsTo(Organisation::class); }
    public function appointments() { return $this->hasMany(Appointment::class); }
    public function calls() { return $this->hasMany(CallRecord::class, 'patient_id'); }
    public function getNameAttribute(): string { return trim($this->first_name.' '.$this->last_name); }
}
