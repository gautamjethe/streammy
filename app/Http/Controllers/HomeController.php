<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Channel;
use App\Models\Stream;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function index(): Response
    {
        // 1. Featured live stream (highest viewers)
        $featuredStream = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->with(['channel.user', 'category'])
            ->orderByDesc('current_viewers')
            ->first();

        // 2. Recommended live channels
        $recommendedStreams = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->when($featuredStream, fn ($q) => $q->where('id', '!=', $featuredStream->id))
            ->with(['channel.user', 'category'])
            ->orderByDesc('current_viewers')
            ->limit(8)
            ->get();

        // 3. Trending categories
        $trendingCategories = Category::where('is_visible', true)
            ->orderByDesc('total_viewers')
            ->limit(6)
            ->get();

        // 4. Popular streamers
        $popularStreamers = Channel::with('user')
            ->orderByDesc('followers_count')
            ->limit(5)
            ->get();

        // 5. Recently started streams
        $recentlyStarted = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->with(['channel.user', 'category'])
            ->orderByDesc('started_at')
            ->limit(4)
            ->get();

        return Inertia::render('Home', [
            'featuredStream' => $featuredStream,
            'recommendedStreams' => $recommendedStreams,
            'trendingCategories' => $trendingCategories,
            'popularStreamers' => $popularStreamers,
            'recentlyStarted' => $recentlyStarted,
        ]);
    }
}
