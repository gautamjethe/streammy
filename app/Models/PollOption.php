<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PollOption extends Model
{
    public $timestamps = false;

    protected $fillable = ['poll_id', 'label', 'votes_count', 'position'];

    protected function casts(): array
    {
        return ['votes_count' => 'integer', 'position' => 'integer'];
    }
}
