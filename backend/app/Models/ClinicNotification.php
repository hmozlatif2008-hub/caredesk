<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClinicNotification extends Model
{
    protected $table = 'clinic_notifications';
    protected $fillable = ['organisation_id', 'user_id', 'title', 'body', 'type', 'read_at'];
    protected function casts(): array { return ['read_at' => 'datetime']; }
}
