<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ChatBan extends Model
{
    use HasFactory;

    protected $fillable = [
        'channel_id',
        'user_id',
        'banned_by_user_id',
        'reason',
        'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
        ];
    }

    public function channel(): BelongsTo
    {
        return $this->belongsTo(Channel::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function bannedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'banned_by_user_id');
    }

    public function isTimeout(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isFuture();
    }

    public function isPermanent(): bool
    {
        return $this->expires_at === null;
    }
}
