<?php

namespace App\Http\Controllers;

use App\Models\ChatMessage;
use App\Models\Stream;
use App\Models\StreamAnalytic;
use App\Models\ViewerSession;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/** Streamer dashboard: per-stream analytics (viewers over time, watch time, traffic sources, chat). */
class StreamAnalyticsController extends Controller
{
    public function index(Request $request): Response
    {
        $channel = $request->user()->channel ?? abort(404, 'Set up your channel first.');
        $since = now()->subDays(30);

        $streams = Stream::where('channel_id', $channel->id)
            ->whereNotNull('started_at')
            ->with('category:id,name')
            ->orderByDesc('started_at')
            ->limit(30)
            ->get(['id', 'unique_id', 'title', 'category_id', 'is_live', 'started_at', 'ended_at', 'peak_viewers', 'total_views']);

        $sessionStats = ViewerSession::whereIn('stream_id', $streams->pluck('id'))
            ->groupBy('stream_id')
            ->select('stream_id', DB::raw('SUM(watch_seconds) as watch_seconds'), DB::raw('COUNT(*) as sessions'))
            ->get()->keyBy('stream_id');
        $chatCounts = ChatMessage::whereIn('stream_id', $streams->pluck('id'))
            ->groupBy('stream_id')->select('stream_id', DB::raw('COUNT(*) as total'))
            ->pluck('total', 'stream_id');

        $rows = $streams->map(fn (Stream $s) => [
            'id' => $s->id,
            'unique_id' => $s->unique_id,
            'title' => $s->title,
            'category' => $s->category?->name,
            'is_live' => $s->is_live,
            'started_at' => $s->started_at?->toIso8601String(),
            'duration_seconds' => $this->durationSeconds($s),
            'peak_viewers' => (int) $s->peak_viewers,
            'total_views' => (int) $s->total_views,
            'watch_hours' => round(((int) ($sessionStats[$s->id]->watch_seconds ?? 0)) / 3600, 1),
            'chat_messages' => (int) ($chatCounts[$s->id] ?? 0),
        ]);

        $recentIds = Stream::where('channel_id', $channel->id)->where('started_at', '>=', $since)->pluck('id');

        return Inertia::render('Dashboard/Analytics', [
            'streams' => $rows,
            'totals' => [
                'streams' => $recentIds->count(),
                'hours_streamed' => round(Stream::whereIn('id', $recentIds)->get()->sum(fn ($s) => $this->durationSeconds($s)) / 3600, 1),
                'watch_hours' => round((int) ViewerSession::whereIn('stream_id', $recentIds)->sum('watch_seconds') / 3600, 1),
                'peak_viewers' => (int) Stream::whereIn('id', $recentIds)->max('peak_viewers'),
                'new_followers' => $channel->followers()->wherePivot('created_at', '>=', $since)->count(),
                'chat_messages' => ChatMessage::whereIn('stream_id', $recentIds)->count(),
            ],
        ]);
    }

    public function show(Request $request, int $streamId): Response
    {
        $channel = $request->user()->channel ?? abort(404, 'Set up your channel first.');
        $stream = Stream::where('channel_id', $channel->id)->with('category:id,name')->findOrFail($streamId);

        $start = $stream->started_at ?? $stream->created_at;
        $end = $stream->ended_at ?? now();

        // Viewers over time from the per-minute snapshots
        $snapshots = StreamAnalytic::where('stream_id', $stream->id)->orderBy('recorded_at')
            ->get(['viewers_count', 'chat_messages_count', 'recorded_at']);

        // Chat per bucket straight from the messages (works for streams from before snapshots existed)
        $durationMinutes = max(1, (int) ceil($start->diffInMinutes($end)));
        $bucketMinutes = $durationMinutes <= 120 ? 1 : ($durationMinutes <= 600 ? 5 : 15);
        $chatTimeline = [];
        ChatMessage::where('stream_id', $stream->id)->select('id', 'created_at')
            ->lazyById(2000)
            ->each(function ($m) use (&$chatTimeline, $start, $bucketMinutes) {
                $bucket = intdiv(max(0, (int) $start->diffInMinutes($m->created_at)), $bucketMinutes) * $bucketMinutes;
                $chatTimeline[$bucket] = ($chatTimeline[$bucket] ?? 0) + 1;
            });
        ksort($chatTimeline);

        $sessions = ViewerSession::where('stream_id', $stream->id);
        $watchedSessions = (clone $sessions)->where('watch_seconds', '>', 0);
        $totalWatch = (int) (clone $sessions)->sum('watch_seconds');
        $watchedCount = (clone $watchedSessions)->count();

        $sources = (clone $sessions)
            ->groupBy('source')->select('source', DB::raw('COUNT(*) as viewers'))
            ->orderByDesc('viewers')->get()
            ->map(fn ($r) => ['source' => $r->source ?: 'unknown', 'viewers' => (int) $r->viewers]);

        $chat = ChatMessage::where('stream_id', $stream->id);

        return Inertia::render('Dashboard/StreamAnalytics', [
            'stream' => [
                'id' => $stream->id,
                'unique_id' => $stream->unique_id,
                'title' => $stream->title,
                'category' => $stream->category?->name,
                'is_live' => $stream->is_live,
                'started_at' => $start?->toIso8601String(),
                'ended_at' => $stream->ended_at?->toIso8601String(),
                'duration_seconds' => $this->durationSeconds($stream),
            ],
            'summary' => [
                'peak_viewers' => (int) $stream->peak_viewers,
                'average_viewers' => $snapshots->isNotEmpty() ? (int) round($snapshots->avg('viewers_count')) : null,
                'total_views' => (int) $stream->total_views,
                'unique_viewers' => (int) (clone $sessions)->count(),
                'logged_in_viewers' => (int) (clone $sessions)->whereNotNull('user_id')->distinct()->count('user_id'),
                'watch_hours' => round($totalWatch / 3600, 1),
                'average_watch_seconds' => $watchedCount > 0 ? (int) round($totalWatch / $watchedCount) : 0,
                'chat_messages' => (clone $chat)->count(),
                'unique_chatters' => (clone $chat)->distinct()->count('user_id'),
                'new_followers' => $stream->started_at
                    ? $channel->followers()->wherePivotBetween('created_at', [$start, $end])->count()
                    : 0,
            ],
            'viewerTimeline' => $snapshots->map(fn ($s) => [
                'minute' => max(0, (int) $start->diffInMinutes($s->recorded_at)),
                'viewers' => (int) $s->viewers_count,
            ])->values(),
            'chatTimeline' => collect($chatTimeline)->map(fn ($count, $minute) => ['minute' => $minute, 'messages' => $count])->values(),
            'chatBucketMinutes' => $bucketMinutes,
            'sources' => $sources,
        ]);
    }

    private function durationSeconds(Stream $stream): int
    {
        if (! $stream->started_at) {
            return 0;
        }

        return (int) $stream->started_at->diffInSeconds($stream->ended_at ?? now());
    }
}
