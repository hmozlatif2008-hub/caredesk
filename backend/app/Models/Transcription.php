<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Transcription extends Model
{
    protected $fillable = ['organisation_id', 'call_id', 'language', 'content', 'source'];
    protected $hidden = ['content'];
    public function call() { return $this->belongsTo(CallRecord::class, 'call_id'); }
}
