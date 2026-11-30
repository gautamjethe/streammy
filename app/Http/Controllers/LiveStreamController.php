<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Channel;
use App\Models\ChatMessage;
use App\Models\Stream;
use App\Models\ViewerSession;
use App\Services\AdSettings;
use App\Services\ViewerCounter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class LiveStreamController extends Controller
{
    /**
     * Watch Live Stream or Ended Stream by 8-character unique alphanumeric ID (e.g. /stream/v8n2k9lq)
     */
    public function watchByCode(string $code): Response|\Illuminate\Http\RedirectResponse
    {
        $stream = Stream::where('unique_id', $code)
            ->with(['channel.user', 'category'])
            ->first();

        if (! $stream) {
            // Check if fallback to ID or channel slug
            if (is_numeric($code)) {
                $stream = Stream::with(['channel.user', 'category'])->find((int) $code);
                if ($stream && ! empty($stream->unique_id)) {
                    return redirect()->route('stream.watch.code', ['code' => $stream->unique_id]);
                }
            }
            if (! $stream) {
                $channel = Channel::where('slug', $code)->first();
                if ($channel) {
                    $activeStream = $channel->currentStream ?: Stream::where('channel_id', $channel->id)->orderByDesc('id')->first();
                    if ($activeStream && ! empty($activeStream->unique_id)) {
                        return redirect()->route('stream.watch.code', ['code' => $activeStream->unique_id]);
                    }
                    return $this->watch($channel->slug);
                }
                abort(404, 'Stream not found');
            }
        }

        $channel = $stream->channel;
        $user = Auth::user();

        // If scheduled date and time has arrived/passed, auto-activate into LIVE mode
        if ($stream->is_scheduled && ! $stream->is_live && $stream->scheduled_for && now()->greaterThanOrEqualTo($stream->scheduled_for)) {
            \App\Jobs\GoLiveScheduledStreamJob::dispatchSync($stream->id);
            $stream->refresh();
            $channel->refresh();
        }

        $isFollowing = $channel->isFollowedBy($user);
        $isModerator = $channel->isModeratedBy($user);

        // 4 Quality HLS URLs: 1080p, 720p, 480p, 360p (only for the stream that actually owns the live feed)
        $qualities = $this->qualitiesFor($channel, $stream);

        // Initial recent chat messages (last 50)
        $initialMessages = ChatMessage::where('stream_id', $stream->id)
            ->where('is_deleted', false)
            ->with('user:id,name,username,avatar_url')
            ->orderByDesc('id')
            ->limit(50)
            ->get()
            ->reverse()
            ->values();

        // Related live streams
        $relatedStreams = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->where('id', '!=', $stream->id)
            ->with(['channel.user', 'category'])
            ->limit(4)
            ->get();

        return Inertia::render('Watch', [
            'channel' => $channel,
            'stream' => $stream,
            'qualities' => $qualities,
            // Video ad (VAST) rules from the admin panel; null = play without ads
            'ads' => $stream && ! $stream->hasEnded() ? AdSettings::playerConfig($stream, $user) : null,
            'isFollowing' => $isFollowing,
            'isModerator' => $isModerator,
            'initialMessages' => $initialMessages,
            'relatedStreams' => $relatedStreams,
        ]);
    }

    /**
     * Main Live Stream Watch page.
     * Twitch-style video player with 4 independent qualities, chat, streamer profile, and recommendations.
     */
    public function watch(string $username): Response|\Illuminate\Http\RedirectResponse
    {
        $channel = Channel::where('slug', $username)
            ->with(['user', 'currentStream.category'])
            ->firstOrFail();

        $stream = $channel->currentStream;
        $user = Auth::user();

        // If no active stream, render channel offline or stream view with previous stream
        if (! $stream) {
            $stream = Stream::where('channel_id', $channel->id)
                ->orderByDesc('id')
                ->with('category')
                ->first();
        }

        // Redirect to unique stream slug (/stream/{unique-id}) so URL in browser is always canonical /stream/{unique-id}
        if ($stream && ! empty($stream->unique_id)) {
            return redirect()->route('stream.watch.code', ['code' => $stream->unique_id]);
        }

        $isFollowing = $channel->isFollowedBy($user);
        $isModerator = $channel->isModeratedBy($user);

        // 4 Quality HLS URLs: 1080p, 720p, 480p, 360p (only for the stream that actually owns the live feed)
        $qualities = $this->qualitiesFor($channel, $stream);

        // Initial recent chat messages (last 50)
        $initialMessages = $stream ? ChatMessage::where('stream_id', $stream->id)
            ->where('is_deleted', false)
            ->with('user:id,name,username,avatar_url')
            ->orderByDesc('id')
            ->limit(50)
            ->get()
            ->reverse()
            ->values() : [];

        // Related live streams
        $relatedStreams = Stream::where('is_live', true)
            ->where('visibility', 'public')
            ->where('id', '!=', $stream?->id ?? 0)
            ->with(['channel.user', 'category'])
            ->limit(4)
            ->get();

        return Inertia::render('Watch', [
            'channel' => $channel,
            'stream' => $stream,
            'qualities' => $qualities,
            // Video ad (VAST) rules from the admin panel; null = play without ads
            'ads' => $stream && ! $stream->hasEnded() ? AdSettings::playerConfig($stream, $user) : null,
            'isFollowing' => $isFollowing,
            'isModerator' => $isModerator,
            'initialMessages' => $initialMessages,
            'relatedStreams' => $relatedStreams,
        ]);
    }

    /**
     * HLS playlist URLs for the watch page.
     *
     * The playlist path is per channel, so it always carries the channel's *current* broadcast. It must
     * never be given to an ended stream's page, or to a stream that is not the live one while another
     * stream of the same channel is live - that page would otherwise play the wrong video.
     *
     * @return array<string, string>
     */
    private function qualitiesFor(Channel $channel, ?Stream $stream): array
    {
        $qualities = ['1080p' => '', '720p' => '', '480p' => '', '360p' => ''];

        $ownsLiveFeed = ! $stream
            || $stream->is_live
            || (! $stream->hasEnded() && ! $channel->is_live);

        if (! $ownsLiveFeed) {
            return $qualities;
        }

        $hlsBase = rtrim(config('services.mediamtx.hls_base_url', 'https://stream.example.com'), '/');
        foreach (array_keys($qualities) as $quality) {
            $qualities[$quality] = "{$hlsBase}/{$channel->slug}_".rtrim($quality, 'p')."/index.m3u8";
        }

        return $qualities;
    }

    /**
     * Heartbeat endpoint to maintain viewer presence and calculate real-time concurrent viewers.
     * Prevents counting raw segment downloads as viewers.
     */
    public function heartbeat(Request $request, int $streamId): JsonResponse
    {
        $stream = Stream::findOrFail($streamId);
        $user = Auth::user();
        $sessionToken = $request->header('X-Viewer-Session') ?: $request->input('session_token');

        if (! $sessionToken) {
            $sessionToken = Str::random(40);
        }

        // Upsert viewer session with 90s expiration window
        $session = ViewerSession::updateOrCreate(
            [
                'stream_id' => $stream->id,
                'session_token' => $sessionToken,
            ],
            [
                'user_id' => $user?->id,
                'ip_address' => $request->ip(),
                'last_heartbeat_at' => now(),
                'expires_at' => now()->addSeconds(90),
            ]
        );

        // A new viewer session for this stream counts as one view (only while live, not while waiting)
        if ($session->wasRecentlyCreated && $stream->is_live) {
            Stream::whereKey($stream->id)->increment('total_views');
        }

        // Recount viewers inside the heartbeat window (and push the new number to everyone watching)
        $activeCount = ViewerCounter::refresh($stream);

        return response()->json([
            'session_token' => $sessionToken,
            'current_viewers' => $activeCount,
        ]);
    }

    /**
     * A viewer closed the page or navigated away (sent with navigator.sendBeacon):
     * end their session right away so the live viewer count drops immediately.
     */
    public function leave(Request $request, int $streamId): JsonResponse
    {
        $stream = Stream::findOrFail($streamId);
        $sessionToken = $request->header('X-Viewer-Session') ?: $request->input('session_token');

        if ($sessionToken) {
            ViewerSession::where('stream_id', $stream->id)
                ->where('session_token', $sessionToken)
                ->update(['expires_at' => now()]);

            // Refresh for live and waiting (scheduled) streams; ended streams don't need it
            if (! $stream->hasEnded()) {
                ViewerCounter::refresh($stream);
            }
        }

        return response()->json(['success' => true]);
    }
}
