<?php

namespace App\Services;

use App\Events\StreamRoomEvent;
use App\Models\Channel;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Support\Facades\Cache;

/**
 * Follower alerts and the follower goal for the OBS overlays.
 * Alerts are kept in a short list in the cache (so overlays without WebSockets still see them by polling)
 * and pushed live to the stream's room. Following, unfollowing and following again within a day alerts once.
 */
class OverlayAlerts
{
    public const KEEP = 10;

    public const REFOLLOW_QUIET_HOURS = 24;

    public static function followed(Channel $channel, User $follower): void
    {
        self::goalChanged($channel);

        if (! Cache::add("follow-alert:{$channel->id}:{$follower->id}", 1, now()->addHours(self::REFOLLOW_QUIET_HOURS))) {
            return;
        }

        $alert = [
            'id' => (int) Cache::increment("follow-alert-seq:{$channel->id}"),
            'type' => 'follow',
            'user' => $follower->username,
            'at' => now()->toIso8601String(),
        ];

        Cache::lock("follow-alerts-lock:{$channel->id}", 5)->block(3, function () use ($channel, $alert) {
            $list = Cache::get(self::listKey($channel->id), []);
            $list[] = $alert;
            Cache::put(self::listKey($channel->id), array_slice($list, -self::KEEP), now()->addDay());
        });

        if ($streamId = self::liveStreamId($channel)) {
            StreamRoomEvent::send($streamId, 'follower.new', $alert);
        }
    }

    public static function goalChanged(Channel $channel): void
    {
        if ($streamId = self::liveStreamId($channel)) {
            StreamRoomEvent::send($streamId, 'goal.updated', ['goal' => self::goal($channel->fresh())]);
        }
    }

    /** @return array<int, array<string, mixed>> newest last */
    public static function recentAlerts(Channel $channel): array
    {
        return Cache::get(self::listKey($channel->id), []);
    }

    /** @return array{title: string, target: int, current: int}|null */
    public static function goal(?Channel $channel): ?array
    {
        if (! $channel || ! $channel->follower_goal_target) {
            return null;
        }

        return [
            'title' => $channel->follower_goal_title ?: 'Follower goal',
            'target' => (int) $channel->follower_goal_target,
            'current' => (int) $channel->followers_count,
        ];
    }

    private static function listKey(int $channelId): string
    {
        return "follow-alerts:{$channelId}";
    }

    private static function liveStreamId(Channel $channel): ?int
    {
        return Stream::where('channel_id', $channel->id)->where('is_live', true)->latest('started_at')->value('id');
    }
}
