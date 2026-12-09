<?php

namespace App\Models;

use App\Support\Realtime;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

class Stream extends Model
{
    use HasFactory;

    protected $fillable = [
        'unique_id',
        'channel_id',
        'category_id',
        'title',
        'description',
        'thumbnail_url',
        'language',
        'tags',
        'visibility',
        'is_live',
        'recording_enabled',
        'current_viewers',
        'peak_viewers',
        'total_views',
        'started_at',
        'ended_at',
        'scheduled_for',
        'is_scheduled',
        'live_notified_at',
    ];

    protected static function booted(): void
    {
        static::creating(function (Stream $stream) {
            if (empty($stream->unique_id)) {
                $stream->unique_id = Str::lower(Str::random(8));
            }
        });

        // A stream can be created already live (OBS published with no prepared stream)
        static::created(function (Stream $stream) {
            if ($stream->is_live) {
                $stream->handleWentLive();
            }
        });

        static::updated(function (Stream $stream) {
            // When a broadcast ends, tell everyone in the chat room so it turns read-only immediately
            if ($stream->wasChanged('ended_at') && $stream->ended_at) {
                Realtime::send(new \App\Events\StreamChatClosed($stream->id));
                rescue(fn () => app(\App\Services\StreamInteractions::class)->onStreamEnded($stream));
            }

            if ($stream->wasChanged('is_live') && $stream->is_live) {
                $stream->handleWentLive();
            } elseif ($stream->is_live && $stream->wasChanged('category_id')) {
                // Category changed mid-broadcast: start a new chapter for the past broadcast
                $stream->startChapter(now());
            }
        });
    }

    /**
     * Ensure unique_id is always an 8-character alphanumeric slug.
     */
    public function getUniqueIdAttribute(?string $value): string
    {
        if (empty($value)) {
            $generated = Str::lower(Str::random(8));
            $this->attributes['unique_id'] = $generated;
            if ($this->exists) {
                $this->newQuery()->where('id', $this->id)->update(['unique_id' => $generated]);
            }
            return $generated;
        }

        return $value;
    }

    protected function casts(): array
    {
        return [
            'tags' => 'array',
            'is_live' => 'boolean',
            'recording_enabled' => 'boolean',
            'current_viewers' => 'integer',
            'peak_viewers' => 'integer',
            'total_views' => 'integer',
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
            'scheduled_for' => 'datetime',
            'is_scheduled' => 'boolean',
            'live_notified_at' => 'datetime',
        ];
    }

    /** First chapter + go-live alerts for followers. */
    protected function handleWentLive(): void
    {
        if (! $this->chapters()->exists()) {
            $this->startChapter($this->started_at ?? now());
        }

        \App\Jobs\NotifyFollowersOfLiveStream::dispatch($this->id)->afterCommit();
    }

    public function startChapter(\DateTimeInterface $at): StreamChapter
    {
        // Not the cached relation: the category may have just changed
        $category = $this->category_id ? Category::find($this->category_id) : null;

        return $this->chapters()->create([
            'category_id' => $this->category_id,
            'title' => $category?->name ?? 'Just Chatting',
            'started_at' => $at,
        ]);
    }

    public function chapters(): HasMany
    {
        return $this->hasMany(StreamChapter::class)->orderBy('started_at');
    }

    public function channel(): BelongsTo
    {
        return $this->belongsTo(Channel::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function recordings(): HasMany
    {
        return $this->hasMany(Recording::class);
    }

    public function chatMessages(): HasMany
    {
        return $this->hasMany(ChatMessage::class);
    }

    /** The broadcast has finished, so its chat is read-only. */
    public function hasEnded(): bool
    {
        return (bool) $this->ended_at && ! $this->is_live;
    }

    public function viewerSessions(): HasMany
    {
        return $this->hasMany(ViewerSession::class);
    }

    public function analytics(): HasMany
    {
        return $this->hasMany(StreamAnalytic::class);
    }

    /**
     * Get the 4 HLS quality stream URLs for this channel:
     * 1080p, 720p, 480p, 360p
     */
    public function getStreamUrlsAttribute(): array
    {
        $hlsBase = rtrim(config('services.mediamtx.hls_base_url', 'https://stream.example.com'), '/');
        $slug = $this->channel->slug ?? 'stream';

        return [
            '1080p' => "{$hlsBase}/{$slug}_1080/index.m3u8",
            '720p' => "{$hlsBase}/{$slug}_720/index.m3u8",
            '480p' => "{$hlsBase}/{$slug}_480/index.m3u8",
            '360p' => "{$hlsBase}/{$slug}_360/index.m3u8",
        ];
    }
}
