<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ConsultationType extends Model
{
    protected $fillable = ['organisation_id', 'name', 'duration_minutes', 'fee', 'is_active'];
    protected function casts(): array { return ['is_active' => 'boolean', 'fee' => 'decimal:2']; }
    public function appointments() { return $this->hasMany(Appointment::class); }
}
