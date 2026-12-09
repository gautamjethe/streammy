<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class ChatMessage extends Model
{
    use HasFactory;

    protected $fillable = [
        'stream_id',
        'channel_id',
        'user_id',
        'reply_to_id',
        'message',
        'badge',
        'is_highlighted',
        'is_deleted',
        'deleted_by_user_id',
    ];

    protected $hidden = ['parent'];

    protected $appends = ['reply_to'];

    protected function casts(): array
    {
        return [
            'is_deleted' => 'boolean',
            'is_highlighted' => 'boolean',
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

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** The message this one replies to (serialized as the small "reply_to" summary, never in full) */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'reply_to_id');
    }

    /** Summary of the parent shown above a reply; null when it isn't a reply or the parent is gone. */
    public function getReplyToAttribute(): ?array
    {
        if (! $this->reply_to_id) {
            return null;
        }
        $parent = $this->parent;
        if (! $parent) {
            return null;
        }
        $parent->loadMissing('user:id,username');

        return [
            'id' => $parent->id,
            'user_id' => $parent->user_id,
            'username' => $parent->user?->username,
            'message' => $parent->is_deleted ? null : Str::limit($parent->message, 80),
        ];
    }

    public function deletedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'deleted_by_user_id');
    }
}
