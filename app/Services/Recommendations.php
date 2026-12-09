<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Stream;
use App\Models\User;
use App\Models\ViewerSession;
use Illuminate\Support\Collection;

/**
 * "You might like": live streams picked from what this viewer actually watches.
 *
 * Scores come from the last 60 days of watch time per category and per channel, plus the categories
 * of channels they follow. Channels they already follow are left out (they have their own row),
 * and so is their own channel.
 */
class Recommendations
{
    public const LOOKBACK_DAYS = 60;

    /** @return Collection<int, Stream> each with a "recommendation_reason" attribute */
    public function forUser(User $user, int $limit = 8): Collection
    {
        $followedIds = $user->following()->pluck('channels.id')->map(fn ($id) => (int) $id)->all();

        [$categoryScores, $channelScores] = $this->affinity($user, $followedIds);
        if (! $categoryScores && ! $channelScores) {
            return collect();
        }

        $excludeChannels = array_merge($followedIds, $user->channel ? [$user->channel->id] : []);

        $candidates = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->whereNotIn('channel_id', $excludeChannels ?: [0])
            ->where(fn ($q) => $q->whereIn('category_id', array_keys($categoryScores) ?: [0])
                ->orWhereIn('channel_id', array_keys($channelScores) ?: [0]))
            ->with(['channel.user', 'category'])
            ->limit(200)
            ->get();

        $categoryNames = Category::whereIn('id', array_keys($categoryScores))->pluck('name', 'id');
        $maxCategory = max($categoryScores ?: [1]);
        $maxChannel = max($channelScores ?: [1]);

        return $candidates
            ->map(function (Stream $stream) use ($categoryScores, $channelScores, $maxCategory, $maxChannel, $categoryNames) {
                $categoryScore = ($categoryScores[$stream->category_id] ?? 0) / $maxCategory;
                $channelScore = ($channelScores[$stream->channel_id] ?? 0) / $maxChannel;
                // Popularity only breaks ties between equally relevant streams
                $stream->setAttribute('_score', $categoryScore + 1.5 * $channelScore + 0.05 * log(1 + $stream->current_viewers));

                $stream->setAttribute('recommendation_reason', $channelScore >= $categoryScore && $channelScore > 0
                    ? 'You watched '.$stream->channel?->name.' before'
                    : 'Because you watch '.($categoryNames[$stream->category_id] ?? 'similar streams'));

                return $stream;
            })
            ->sortByDesc('_score')
            ->take($limit)
            ->each(fn (Stream $s) => $s->offsetUnset('_score'))
            ->values();
    }

    /**
     * @param  array<int, int>  $followedIds
     * @return array{0: array<int, float>, 1: array<int, float>} category id => score, channel id => score
     */
    private function affinity(User $user, array $followedIds): array
    {
        $categoryScores = [];
        $channelScores = [];

        ViewerSession::where('viewer_sessions.user_id', $user->id)
            ->where('viewer_sessions.created_at', '>=', now()->subDays(self::LOOKBACK_DAYS))
            ->join('streams', 'streams.id', '=', 'viewer_sessions.stream_id')
            ->orderByDesc('viewer_sessions.id')
            ->limit(2000)
            ->get(['streams.category_id', 'streams.channel_id', 'viewer_sessions.watch_seconds'])
            ->each(function ($row) use (&$categoryScores, &$channelScores, $user) {
                // Opening a stream counts a little; actually watching it counts much more (in minutes)
                $weight = 1 + min(240, $row->watch_seconds / 60);
                if ($row->category_id) {
                    $categoryScores[$row->category_id] = ($categoryScores[$row->category_id] ?? 0) + $weight;
                }
                if ($row->channel_id !== $user->channel?->id) {
                    $channelScores[$row->channel_id] = ($channelScores[$row->channel_id] ?? 0) + $weight;
                }
            });

        // Categories the followed channels stream in
        if ($followedIds) {
            Stream::whereIn('channel_id', $followedIds)
                ->whereNotNull('category_id')
                ->where('created_at', '>=', now()->subDays(self::LOOKBACK_DAYS))
                ->limit(500)
                ->pluck('category_id')
                ->each(function ($categoryId) use (&$categoryScores) {
                    $categoryScores[$categoryId] = ($categoryScores[$categoryId] ?? 0) + 5;
                });
        }

        return [$categoryScores, $channelScores];
    }
}
