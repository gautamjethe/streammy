<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Channel;
use App\Models\Stream;
use App\Services\PastStreams;
use App\Services\Recommendations;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function index(): Response
    {
        // 1. Live channels (dynamically ordered by highest current viewers)
        $liveChannels = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->with(['channel.user', 'category'])
            ->orderByDesc('current_viewers')
            ->limit(8)
            ->get();

        // 1b. Upcoming streams (scheduled, not live yet), soonest first - shown below Live Channels
        $upcomingStreams = Stream::where('is_scheduled', true)
            ->where('is_live', false)
            ->whereNull('ended_at')
            ->whereNotNull('scheduled_for')
            ->where('visibility', 'public')
            ->with(['channel.user', 'category'])
            ->orderBy('scheduled_for')
            ->limit(4)
            ->get();

        // 2. Featured live stream (top live stream for the hero metadata)
        $featuredStream = $liveChannels->first();

        // 3. Featured creators (real channels ordered by highest follower count)
        $featuredCreators = Channel::where('followers_count', '>', 0)
            ->with('user')
            ->orderByDesc('followers_count')
            ->limit(6)
            ->get();

        // 4. Browse Categories (real database categories ordered by highest viewer interest)
        $categories = Category::where('is_visible', true)
            ->orderByDesc('total_viewers')
            ->limit(8)
            ->get();

        // 5. Popular streams (ordered by views, excluding the first 4 if available)
        $popularStreams = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->when($liveChannels->count() > 4, fn ($q) => $q->whereNotIn('id', $liveChannels->take(4)->pluck('id')))
            ->with(['channel.user', 'category'])
            ->orderByDesc('total_views')
            ->limit(8)
            ->get();

        if ($popularStreams->isEmpty()) {
            $popularStreams = $liveChannels;
        }

        // 6. Channels the logged-in viewer already follows (so the Follow buttons start in the right state)
        $followedChannelIds = [];
        $recommendedForYou = collect();
        $followedChannels = collect();
        if ($user = auth()->user()) {
            $followedChannelIds = $user->following()->pluck('channels.id')->map(fn ($id) => (int) $id)->all();
            // 7. "You might like": live streams matching what this viewer watches
            $recommendedForYou = app(Recommendations::class)->forUser($user);
            // 8. Followed channels for the sidebar: live ones first, with their current stream
            $followedChannels = $user->following()
                ->with(['currentStream:id,channel_id,category_id,current_viewers,unique_id,is_live', 'currentStream.category:id,name,slug'])
                ->orderByDesc('channels.is_live')
                ->orderBy('channels.name')
                ->limit(30)
                ->get(['channels.id', 'channels.name', 'channels.slug', 'channels.avatar_url', 'channels.is_live', 'channels.current_stream_id']);
        }

        // 9. Most viewed past broadcasts (recordings and unrecorded ended streams)
        $topPastStreams = app(PastStreams::class)->top(8);

        return Inertia::render('Home', [
            'topPastStreams' => $topPastStreams,
            'featuredStream' => $featuredStream,
            'liveChannels' => $liveChannels,
            'upcomingStreams' => $upcomingStreams,
            'categories' => $categories,
            'popularStreams' => $popularStreams,
            'featuredCreators' => $featuredCreators,
            'followedChannelIds' => $followedChannelIds,
            'recommendedForYou' => $recommendedForYou,
            'followedChannels' => $followedChannels,
            // Legacy / backward-compatible props:
            'recommendedStreams' => $liveChannels,
            'trendingCategories' => $categories,
            'popularStreamers' => $featuredCreators,
            'recentlyStarted' => $popularStreams,
        ]);
    }
}
