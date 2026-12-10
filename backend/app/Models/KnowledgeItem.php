<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class KnowledgeItem extends Model
{
    protected $table = 'knowledge_base';
    protected $fillable = ['organisation_id', 'agent_id', 'title', 'category', 'content', 'is_approved', 'approved_by'];
    protected function casts(): array { return ['is_approved' => 'boolean']; }
    public function agent() { return $this->belongsTo(Agent::class); }
}
