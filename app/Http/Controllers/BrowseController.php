<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Channel;
use App\Models\Stream;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BrowseController extends Controller
{
    public function index(Request $request): Response
    {
        $categorySlug = $request->query('category');
        $language = $request->query('language');
        $sort = $request->query('sort', 'viewers');
        $search = $request->query('q');

        $query = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->with(['channel.user', 'category']);

        if ($categorySlug) {
            $query->whereHas('category', fn ($q) => $q->where('slug', $categorySlug));
        }

        if ($language) {
            $query->where('language', $language);
        }

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                  ->orWhereHas('channel', fn ($cq) => $cq->where('name', 'like', "%{$search}%"));
            });
        }

        if ($sort === 'newest') {
            $query->orderByDesc('started_at');
        } else {
            $query->orderByDesc('current_viewers');
        }

        $streams = $query->paginate(12)->withQueryString();
        $categories = Category::where('is_visible', true)->orderBy('name')->get();

        return Inertia::render('Browse', [
            'streams' => $streams,
            'categories' => $categories,
            'filters' => [
                'category' => $categorySlug,
                'language' => $language,
                'sort' => $sort,
                'q' => $search,
            ],
        ]);
    }

    public function following(Request $request): Response
    {
        $user = $request->user();

        if ($user) {
            $followedChannelIds = $user->following()->pluck('channels.id');
            $streams = Stream::where('is_live', true)
                ->where('visibility', 'public')
                ->whereIn('channel_id', $followedChannelIds)
                ->with(['channel.user', 'category'])
                ->orderByDesc('current_viewers')
                ->paginate(12)
                ->withQueryString();

            $followedChannels = Channel::whereIn('id', $followedChannelIds)
                ->with('user')
                ->get();

            $recommendedStreams = Stream::where('is_live', true)
                ->where('visibility', 'public')
                ->whereNotIn('channel_id', $followedChannelIds)
                ->with(['channel.user', 'category'])
                ->orderByDesc('current_viewers')
                ->limit(8)
                ->get();
        } else {
            $streams = Stream::where('is_live', true)
                ->where('visibility', 'public')
                ->with(['channel.user', 'category'])
                ->orderByDesc('current_viewers')
                ->paginate(12)
                ->withQueryString();

            $followedChannels = collect();
            $recommendedStreams = $streams->items();
        }

        $categories = Category::where('is_visible', true)->orderBy('name')->get();

        return Inertia::render('Following', [
            'streams' => $streams,
            'followedChannels' => $followedChannels,
            'recommendedStreams' => $recommendedStreams,
            'categories' => $categories,
        ]);
    }
}
