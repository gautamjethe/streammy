<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Channel extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'name',
        'slug',
        'title',
        'description',
        'avatar_url',
        'banner_url',
        'is_live',
        'is_verified',
        'current_stream_id',
        'followers_count',
        'social_links',
        'chat_slow_mode',
        'chat_followers_only',
        'chat_subscribers_only',
        'chat_emotes_only',
        'points_enabled',
        'points_name',
        'points_per_interval',
        'overlay_token',
        'follower_goal_title',
        'follower_goal_target',
    ];

    protected $hidden = [
        'overlay_token',
    ];

    protected function casts(): array
    {
        return [
            'is_live' => 'boolean',
            'is_verified' => 'boolean',
            'social_links' => 'array',
            'chat_slow_mode' => 'integer',
            'chat_followers_only' => 'boolean',
            'chat_subscribers_only' => 'boolean',
            'chat_emotes_only' => 'boolean',
            'followers_count' => 'integer',
            'points_enabled' => 'boolean',
            'points_per_interval' => 'integer',
            'follower_goal_target' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function streamKey(): HasOne
    {
        return $this->hasOne(StreamKey::class);
    }

    public function streams(): HasMany
    {
        return $this->hasMany(Stream::class);
    }

    public function currentStream(): BelongsTo
    {
        return $this->belongsTo(Stream::class, 'current_stream_id');
    }

    public function recordings(): HasMany
    {
        return $this->hasMany(Recording::class);
    }

    public function followers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'followers', 'channel_id', 'user_id')
            ->withPivot('notifications_enabled')
            ->withTimestamps();
    }

    public function moderators(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'chat_moderators', 'channel_id', 'user_id')
            ->withTimestamps();
    }

    public function bans(): HasMany
    {
        return $this->hasMany(ChatBan::class);
    }

    public function schedules(): HasMany
    {
        return $this->hasMany(ChannelSchedule::class)->orderBy('day_of_week')->orderBy('start_time');
    }

    public function emotes(): HasMany
    {
        return $this->hasMany(ChannelEmote::class);
    }

    public function rewards(): HasMany
    {
        return $this->hasMany(ChannelReward::class);
    }

    /** Secret token for the OBS overlay URL, created on first use. */
    public function ensureOverlayToken(): string
    {
        if (! $this->overlay_token) {
            $this->forceFill(['overlay_token' => \Illuminate\Support\Str::random(32)])->save();
        }

        return $this->overlay_token;
    }

    /**
     * Owner, platform admins and the channel's own moderators may moderate chat and run polls/predictions.
     * Only the owner and admins may manage moderators or ban another moderator.
     */
    public function isOwnedOrAdministeredBy(?User $user): bool
    {
        return $user !== null && ($this->user_id === $user->id || $user->isAdmin());
    }

    public function isFollowedBy(?User $user): bool
    {
        if (! $user) {
            return false;
        }

        return $this->followers()->where('user_id', $user->id)->exists();
    }

    public function isModeratedBy(?User $user): bool
    {
        if (! $user) {
            return false;
        }

        if ($this->user_id === $user->id || $user->isAdmin()) {
            return true;
        }

        return $this->moderators()->where('user_id', $user->id)->exists();
    }
}
