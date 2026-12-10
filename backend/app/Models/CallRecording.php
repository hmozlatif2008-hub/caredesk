<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CallRecording extends Model
{
    protected $fillable = ['organisation_id', 'call_id', 'storage_disk', 'storage_path', 'duration_seconds', 'retention_until'];
    protected $hidden = ['storage_path'];
    public function call() { return $this->belongsTo(CallRecord::class, 'call_id'); }
}
