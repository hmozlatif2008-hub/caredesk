<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClinicMessage extends Model
{
    protected $table = 'messages';
    protected $fillable = ['organisation_id', 'patient_id', 'channel', 'subject', 'body', 'direction', 'delivery_status', 'read_at'];
    protected $hidden = ['body'];
    protected function casts(): array { return ['read_at' => 'datetime']; }
    public function patient() { return $this->belongsTo(Patient::class); }
}
