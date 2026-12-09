<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A custom emote: viewers type its code in this channel's chat and see the image. */
class ChannelEmote extends Model
{
    public const MAX_PER_CHANNEL = 50;

    /** Letters and digits only, 2-32 characters (so it never collides with punctuation or @mentions). */
    public const CODE_PATTERN = '/^[A-Za-z0-9]{2,32}$/';

    protected $fillable = ['channel_id', 'code', 'image_path'];

    protected $appends = ['url'];

    protected $hidden = ['image_path', 'created_at', 'updated_at', 'channel_id'];

    public function channel(): BelongsTo
    {
        return $this->belongsTo(Channel::class);
    }

    /** Site-relative, so it works on any domain (and inside the overlay and embed pages) */
    public function getUrlAttribute(): string
    {
        return '/storage/'.ltrim($this->image_path, '/');
    }

    /** @return array<int, array{id: int, code: string, url: string}> */
    public static function forChannel(int $channelId): array
    {
        return self::where('channel_id', $channelId)->orderBy('code')->get(['id', 'code', 'image_path'])
            ->map(fn (self $e) => ['id' => $e->id, 'code' => $e->code, 'url' => $e->url])
            ->all();
    }
}
