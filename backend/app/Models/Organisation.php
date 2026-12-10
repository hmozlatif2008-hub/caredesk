<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Organisation extends Model
{
    protected $fillable = ['name', 'slug', 'email', 'phone', 'timezone', 'locale', 'settings'];
    protected function casts(): array { return ['settings' => 'array']; }
    public function users(): HasMany { return $this->hasMany(User::class); }
    public function patients(): HasMany { return $this->hasMany(Patient::class); }
    public function appointments(): HasMany { return $this->hasMany(Appointment::class); }
    public function agents(): HasMany { return $this->hasMany(Agent::class); }
    public function calls(): HasMany { return $this->hasMany(CallRecord::class, 'organisation_id'); }
    public function roles(): HasMany { return $this->hasMany(Role::class); }
}
