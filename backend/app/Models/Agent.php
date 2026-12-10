<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Agent extends Model
{
    protected $fillable = ['organisation_id', 'name', 'language', 'voice', 'tone', 'status', 'transfer_number', 'working_hours'];
    protected function casts(): array { return ['working_hours' => 'array']; }
    public function organisation() { return $this->belongsTo(Organisation::class); }
    public function configuration() { return $this->hasOne(AgentConfiguration::class); }
    public function knowledgeItems() { return $this->hasMany(KnowledgeItem::class); }
    public function calls() { return $this->hasMany(CallRecord::class); }
}
