<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Invoice extends Model
{
    protected $fillable = ['organisation_id', 'subscription_id', 'number', 'amount', 'currency', 'status', 'issued_at', 'due_at', 'pdf_path'];
    protected $hidden = ['pdf_path'];
    protected function casts(): array { return ['amount' => 'decimal:2', 'issued_at' => 'datetime', 'due_at' => 'datetime']; }
}
