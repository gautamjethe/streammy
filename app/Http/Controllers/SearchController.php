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
}
