<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Prediction extends Model
{
    protected $fillable = [
        'stream_id', 'channel_id', 'created_by_user_id', 'title', 'status', 'window_seconds',
        'locks_at', 'winning_outcome_id', 'resolved_at',
    ];

    protected function casts(): array
    {
        return [
            'window_seconds' => 'integer',
            'locks_at' => 'datetime',
            'resolved_at' => 'datetime',
            'winning_outcome_id' => 'integer',
        ];
    }

    public function outcomes(): HasMany
    {
        return $this->hasMany(PredictionOutcome::class)->orderBy('position');
    }

    public function entries(): HasMany
    {
        return $this->hasMany(PredictionEntry::class);
    }

    public function stream(): BelongsTo
    {
        return $this->belongsTo(Stream::class);
    }

    public function channel(): BelongsTo
    {
        return $this->belongsTo(Channel::class);
    }

    public function isTakingBets(): bool
    {
        return $this->status === 'active' && $this->locks_at->isFuture();
    }
}
