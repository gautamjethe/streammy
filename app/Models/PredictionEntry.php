<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PredictionEntry extends Model
{
    protected $fillable = ['prediction_id', 'prediction_outcome_id', 'user_id', 'points', 'payout'];

    protected function casts(): array
    {
        return ['points' => 'integer', 'payout' => 'integer'];
    }
}
