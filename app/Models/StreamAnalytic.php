<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StreamAnalytic extends Model
{
    use HasFactory;

    protected $fillable = [
        'stream_id',
        'channel_id',
        'viewers_count',
        'chat_messages_count',
        'recorded_at',
    ];

    protected function casts(): array
    {
        return [
            'viewers_count' => 'integer',
            'chat_messages_count' => 'integer',
            'recorded_at' => 'datetime',
        ];
    }

    public function stream(): BelongsTo
    {
        return $this->belongsTo(Stream::class);
    }

    public function channel(): BelongsTo
    {
        return $this->belongsTo(Channel::class);
    }
}
