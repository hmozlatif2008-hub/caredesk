<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Subscription extends Model
{
    protected $fillable = ['organisation_id', 'plan_id', 'status', 'seats', 'starts_at', 'renews_at', 'provider', 'provider_reference'];
    protected $hidden = ['provider_reference'];
    protected function casts(): array { return ['starts_at' => 'datetime', 'renews_at' => 'datetime']; }
    public function plan() { return $this->belongsTo(SubscriptionPlan::class, 'plan_id'); }
}
