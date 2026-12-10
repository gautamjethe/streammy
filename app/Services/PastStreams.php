<?php

namespace App\Services;

use App\Models\Recording;
use App\Models\Stream;
use Illuminate\Database\Eloquent\Builder;

/**
 * Public past broadcasts as one list: ready recordings (VODs) plus ended streams that have no recording.
 * Each item links to the replay when there is one, otherwise to the ended stream page.
 */
class PastStreams
{
    /** Most viewed past broadcasts. */
    public function top(int $limit = 8): array
    {
        return $this->collect(null, $limit);
    }

    /** Past broadcasts whose title (or channel name) matches $term, most viewed first. */
    public function search(string $term, int $limit = 12): array
    {
        $term = trim($term);

        return $term === '' ? [] : $this->collect($term, $limit);
    }

    private function collect(?string $term, int $limit): array
    {
        $like = $term === null ? null : '%'.addcslashes($term, '\\%_').'%';

        $recordings = Recording::query()
            ->where('status', 'ready')
            ->where('visibility', 'public')
            ->whereHas('channel')
            ->when($like, fn (Builder $q) => $this->matching($q, $like))
            ->with(['channel:id,name,slug,avatar_url', 'stream:id,category_id', 'stream.category:id,name,slug'])
            ->orderByDesc('views_count')
            ->limit($limit)
            ->get()
            ->map(fn (Recording $r) => [
                'key' => 'r'.$r->id,
                'type' => 'recording',
                'href' => '/videos/'.($r->unique_id ?: $r->id),
                'title' => $r->title,
                'thumbnail_url' => $r->thumbnail_url,
                'views' => (int) $r->views_count,
                'duration_seconds' => (int) $r->duration_seconds,
                'date' => optional($r->started_at ?? $r->created_at)->toIso8601String(),
                'channel' => $r->channel?->only(['id', 'name', 'slug', 'avatar_url']),
                'category' => $r->stream?->category?->only(['id', 'name', 'slug']),
            ]);

        $streams = Stream::query()
            ->where('is_live', false)
            ->where('visibility', 'public')
            ->whereNotNull('started_at')
            ->whereNotNull('ended_at')
            ->whereDoesntHave('recordings', fn ($q) => $q->where('status', 'ready'))
            ->whereHas('channel')
            ->when($like, fn (Builder $q) => $this->matching($q, $like))
            ->with(['channel:id,name,slug,avatar_url', 'category:id,name,slug'])
            ->orderByDesc('total_views')
            ->limit($limit)
            ->get()
            ->map(fn (Stream $s) => [
                'key' => 's'.$s->id,
                'type' => 'stream',
                'href' => '/stream/'.$s->unique_id,
                'title' => $s->title,
                'thumbnail_url' => $s->thumbnail_url,
                'views' => (int) $s->total_views,
                'duration_seconds' => max(0, (int) $s->started_at->diffInSeconds($s->ended_at)),
                'date' => $s->ended_at->toIso8601String(),
                'channel' => $s->channel?->only(['id', 'name', 'slug', 'avatar_url']),
                'category' => $s->category?->only(['id', 'name', 'slug']),
            ]);

        return $recordings->concat($streams)
            ->sortByDesc('views')
            ->take($limit)
            ->values()
            ->all();
    }

    private function matching(Builder $query, string $like): void
    {
        $query->where(function (Builder $q) use ($like) {
            $q->where('title', 'like', $like)
                ->orWhereHas('channel', fn (Builder $c) => $c->where('name', 'like', $like));
        });
    }
}
