<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Channel;
use App\Models\Stream;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SearchController extends Controller
{
    /**
     * Return live suggestions as the user types in the search bar.
     */
    public function suggestions(Request $request): JsonResponse
    {
        $query = trim($request->query('q', ''));

        if (strlen($query) < 1) {
            return response()->json([
                'query' => '',
                'streams' => [],
                'channels' => [],
                'categories' => [],
                'tags' => [],
            ]);
        }

        // 1. Live streams matching title, category, or streamer name
        $streams = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->where(function ($q) use ($query) {
                $q->where('title', 'like', "%{$query}%")
                  ->orWhereHas('channel', fn ($cq) => $cq->where('name', 'like', "%{$query}%")->orWhere('slug', 'like', "%{$query}%"))
                  ->orWhereHas('category', fn ($kq) => $kq->where('name', 'like', "%{$query}%"))
                  ->orWhere(fn ($tq) => BrowseController::whereHasTag($tq, $query));
            })
            ->with(['channel:id,name,slug,avatar_url', 'category:id,name,slug'])
            ->orderByDesc('current_viewers')
            ->limit(5)
            ->get(['id', 'unique_id', 'channel_id', 'category_id', 'title', 'thumbnail_url', 'current_viewers', 'is_live']);

        // 2. Channels matching name or slug
        $channels = Channel::where('name', 'like', "%{$query}%")
            ->orWhere('slug', 'like', "%{$query}%")
            ->orderByDesc('followers_count')
            ->limit(4)
            ->get(['id', 'name', 'slug', 'avatar_url', 'is_live', 'is_verified', 'followers_count']);

        // 3. Categories matching name or slug
        $categories = Category::where('is_visible', true)
            ->where(function ($q) use ($query) {
                $q->where('name', 'like', "%{$query}%")
                  ->orWhere('slug', 'like', "%{$query}%");
            })
            ->orderByDesc('total_viewers')
            ->limit(4)
            ->get(['id', 'name', 'slug', 'thumbnail_url', 'live_channels_count', 'total_viewers']);

        // 4. Tags on live streams that match (click -> Browse filtered by that tag)
        $needle = mb_strtolower($query);
        $tags = collect(BrowseController::liveFacets()[1])
            ->filter(fn ($t) => str_contains(mb_strtolower($t['tag']), $needle))
            ->take(5)
            ->values();

        return response()->json([
            'query' => $query,
            'streams' => $streams,
            'channels' => $channels,
            'categories' => $categories,
            'tags' => $tags,
        ]);
    }

    /**
     * Return real-time notifications for live streams, followed creators, and platform alerts.
     */
    public function notifications(Request $request): JsonResponse
    {
        $user = $request->user();

        // Only logged-in users receive personal notifications
        if (! $user) {
            return response()->json([
                'unread_count' => 0,
                'notifications' => [],
            ]);
        }

        $allReadAt = session()->get('notifications_all_read_at');
        $readList = session()->get('read_notifications', []);

        // 1. Followed channels currently live
        $followedChannelIds = $user->following()->pluck('channels.id');
        $followedLive = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->whereIn('channel_id', $followedChannelIds)
            ->with('channel')
            ->orderByDesc('started_at')
            ->limit(4)
            ->get();

        // 2. Top trending live streams as announcements
        $trendingLive = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->whereNotIn('channel_id', $followedChannelIds)
            ->with('channel')
            ->orderByDesc('current_viewers')
            ->limit(3)
            ->get();

        $notifications = [];

        foreach ($followedLive as $stream) {
            $id = 'followed_' . $stream->id;
            $isUnread = ! $allReadAt && ! in_array($id, $readList);

            $notifications[] = [
                'id' => $id,
                'type' => 'followed_live',
                'title' => ($stream->channel?->name ?? 'A creator') . ' just went live!',
                'description' => $stream->title,
                'avatar' => $stream->channel?->avatar_url,
                'link' => '/stream/' . ($stream->unique_id ?: $stream->id),
                'time' => $stream->started_at ? $stream->started_at->diffForHumans() : 'Just now',
                'is_live' => true,
                'unread' => $isUnread,
            ];
        }

        foreach ($trendingLive as $stream) {
            $id = 'trending_' . $stream->id;
            $isUnread = ! $allReadAt && ! in_array($id, $readList);

            $notifications[] = [
                'id' => $id,
                'type' => 'trending_stream',
                'title' => ($stream->channel?->name ?? 'Creator') . ' is streaming live',
                'description' => $stream->title,
                'avatar' => $stream->channel?->avatar_url,
                'link' => '/stream/' . ($stream->unique_id ?: $stream->id),
                'time' => $stream->started_at ? $stream->started_at->diffForHumans() : 'Active now',
                'is_live' => true,
                'unread' => $isUnread,
            ];
        }

        // 3. Platform welcome alert
        $sysId = 'system_welcome';
        $notifications[] = [
            'id' => $sysId,
            'type' => 'system',
            'title' => 'Welcome to StreamVerse!',
            'description' => 'Explore 1080p 60fps streams, chat with communities, and start broadcasting today.',
            'avatar' => null,
            'link' => '/browse',
            'time' => 'Platform Notice',
            'is_live' => false,
            'unread' => ! $allReadAt && ! in_array($sysId, $readList),
        ];

        return response()->json([
            'unread_count' => count(array_filter($notifications, fn ($n) => $n['unread'])),
            'notifications' => array_slice($notifications, 0, 8),
        ]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        session()->put('notifications_all_read_at', now()->toIso8601String());
        return response()->json(['success' => true]);
    }

    public function markRead(Request $request, string $id): JsonResponse
    {
        $read = session()->get('read_notifications', []);
        if (! in_array($id, $read)) {
            $read[] = $id;
            session()->put('read_notifications', $read);
        }
        return response()->json(['success' => true]);
    }
}
