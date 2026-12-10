<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Channel;
use App\Models\Stream;
use App\Services\PastStreams;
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
        $tag = trim((string) $request->query('tag', ''));

        $query = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->with(['channel.user', 'category']);

        if ($categorySlug) {
            $query->whereHas('category', fn ($q) => $q->where('slug', $categorySlug));
        }

        if ($language) {
            $query->where('language', $language);
        }

        if ($tag !== '') {
            $query->where(fn ($q) => self::whereHasTag($q, $tag));
        }

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                  ->orWhereHas('channel', fn ($cq) => $cq->where('name', 'like', "%{$search}%"))
                  ->orWhere(fn ($tq) => self::whereHasTag($tq, $search));
            });
        }

        if ($sort === 'newest') {
            $query->orderByDesc('started_at');
        } else {
            $query->orderByDesc('current_viewers');
        }

        $streams = $query->paginate(12)->withQueryString();
        $categories = Category::where('is_visible', true)->orderBy('name')->get();

        [$languages, $tags] = self::liveFacets();

        // Searching also looks through past broadcasts (recordings and unrecorded ended streams)
        $pastResults = $search ? app(PastStreams::class)->search((string) $search, 12) : [];

        return Inertia::render('Browse', [
            'streams' => $streams,
            'pastResults' => $pastResults,
            'categories' => $categories,
            'languages' => $languages,
            'popularTags' => $tags,
            'filters' => [
                'category' => $categorySlug,
                'language' => $language,
                'sort' => $sort,
                'q' => $search,
                'tag' => $tag !== '' ? $tag : null,
            ],
        ]);
    }

    /**
     * Streams whose tags include $tag, ignoring upper/lower case.
     * Tags are a JSON array, so both the exact value and common casings are checked.
     */
    public static function whereHasTag($query, string $tag): void
    {
        $variants = array_unique([$tag, mb_strtolower($tag), mb_strtoupper($tag), mb_convert_case($tag, MB_CASE_TITLE)]);
        $query->where(function ($q) use ($variants) {
            foreach ($variants as $variant) {
                $q->orWhereJsonContains('tags', $variant);
            }
        });
    }

    /**
     * Languages and the most used tags among public live streams, with how many streams have each.
     *
     * @return array{0: array<int, array{code: string, count: int}>, 1: array<int, array{tag: string, count: int}>}
     */
    public static function liveFacets(): array
    {
        $live = Stream::where('is_live', true)->where('visibility', 'public')->limit(1000)->get(['language', 'tags']);

        $languages = $live->countBy(fn ($s) => strtolower($s->language ?: 'en'))
            ->map(fn ($count, $code) => ['code' => $code, 'count' => $count])
            ->sortByDesc('count')->values()->all();

        $tagCounts = [];
        $tagLabels = [];
        foreach ($live as $stream) {
            foreach (array_unique(array_map(fn ($t) => trim((string) $t), $stream->tags ?? [])) as $t) {
                if ($t === '') {
                    continue;
                }
                $key = mb_strtolower($t);
                $tagCounts[$key] = ($tagCounts[$key] ?? 0) + 1;
                $tagLabels[$key] ??= $t;
            }
        }
        arsort($tagCounts);

        $tags = [];
        foreach (array_slice($tagCounts, 0, 20, true) as $key => $count) {
            $tags[] = ['tag' => $tagLabels[$key], 'count' => $count];
        }

        return [$languages, $tags];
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
