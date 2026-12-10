<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Role extends Model
{
    protected $fillable = ['organisation_id', 'name', 'slug', 'permissions'];
    protected function casts(): array { return ['permissions' => 'array']; }
    public function organisation() { return $this->belongsTo(Organisation::class); }
    public function users() { return $this->hasMany(User::class); }
}
