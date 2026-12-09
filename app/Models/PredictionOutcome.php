<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PredictionOutcome extends Model
{
    public $timestamps = false;

    protected $fillable = ['prediction_id', 'label', 'total_points', 'users_count', 'position'];

    protected function casts(): array
    {
        return ['total_points' => 'integer', 'users_count' => 'integer', 'position' => 'integer'];
    }
}
