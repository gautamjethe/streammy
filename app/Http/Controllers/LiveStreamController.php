<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Channel;
use App\Models\ChannelEmote;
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
            ->with(['user:id,name,username,avatar_url', 'parent.user:id,username'])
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
            // Custom emotes for this channel's chat
            'emotes' => ChannelEmote::forChannel($channel->id),
            'relatedStreams' => $relatedStreams,
            'alertsEnabled' => self::alertsEnabled($channel, $user),
            'meta' => self::shareMeta($channel, $stream),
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
            ->with(['user:id,name,username,avatar_url', 'parent.user:id,username'])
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
            // Custom emotes for this channel's chat
            'emotes' => ChannelEmote::forChannel($channel->id),
            'relatedStreams' => $relatedStreams,
            'alertsEnabled' => self::alertsEnabled($channel, $user),
            'meta' => self::shareMeta($channel, $stream),
        ]);
    }

    /**
     * Link preview for a stream page: "🔴 LIVE" while live, otherwise the title and channel.
     *
     * @return array<string, mixed>
     */
    public static function shareMeta(Channel $channel, ?Stream $stream): array
    {
        $title = $stream?->title ?: ($channel->title ?: "{$channel->name}'s stream");
        $category = $stream?->category?->name;

        if ($stream?->is_live) {
            $headline = "🔴 LIVE: {$title} - {$channel->name}";
            $description = "{$channel->name} is live".($category ? " playing {$category}" : '').'. Join the stream and chat.';
        } elseif ($stream?->is_scheduled && $stream->scheduled_for) {
            $headline = "Upcoming: {$title} - {$channel->name}";
            $description = "{$channel->name} goes live ".$stream->scheduled_for->toDayDateTimeString().' (UTC).';
        } else {
            $headline = "{$title} - {$channel->name}";
            $description = $stream?->description ?: ($channel->description ?: "Watch {$channel->name}'s streams.");
        }

        return [
            'title' => $headline,
            'description' => $description,
            'image' => $stream?->thumbnail_url ?: ($channel->banner_url ?: $channel->avatar_url),
            'type' => 'video.other',
            'noindex' => $stream && $stream->visibility !== 'public',
        ];
    }

    /** Is this viewer's go-live bell on for the channel? (null when not following) */
    public static function alertsEnabled(Channel $channel, ?\App\Models\User $user): ?bool
    {
        if (! $user) {
            return null;
        }

        $follow = $channel->followers()->where('user_id', $user->id)->first();

        return $follow ? (bool) $follow->pivot->notifications_enabled : null;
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
        return $this->recordHeartbeat($request, Stream::findOrFail($streamId), Auth::user(), $request->input('source'));
    }

    private function recordHeartbeat(Request $request, Stream $stream, ?\App\Models\User $user, mixed $source): JsonResponse
    {
        $sessionToken = $request->header('X-Viewer-Session') ?: $request->input('session_token');

        if (! $sessionToken) {
            $sessionToken = Str::random(40);
        }

        $existing = ViewerSession::where('stream_id', $stream->id)->where('session_token', $sessionToken)->first();

        // Watch time: the time since this session's previous heartbeat, capped so a laptop that slept
        // for an hour doesn't count as an hour of watching
        $watchIncrement = 0;
        if ($existing && $existing->last_heartbeat_at && $stream->is_live && $existing->expires_at?->isFuture()) {
            $watchIncrement = min(45, max(0, (int) $existing->last_heartbeat_at->diffInSeconds(now())));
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
                'watch_seconds' => ($existing->watch_seconds ?? 0) + $watchIncrement,
                // Traffic source is recorded once, when the viewer arrives
                'source' => $existing?->source ?? self::cleanSource($source),
            ]
        );

        // Each viewer session counts as one view, on its first heartbeat while the stream is live.
        // Someone who was already waiting has an older session, so compare with the start time.
        $wasOnlyWaiting = $existing && $stream->started_at && $existing->last_heartbeat_at?->lt($stream->started_at);
        if ($stream->is_live && ($session->wasRecentlyCreated || $wasOnlyWaiting)) {
            Stream::whereKey($stream->id)->increment('total_views');
        }

        // Channel points for watching live (logged-in viewers, at most once per interval per channel)
        $stream->loadMissing('channel');
        $pointsAwarded = \App\Services\ChannelPoints::awardWatchTime($stream, $user);

        // Recount viewers inside the heartbeat window (and push the new number to everyone watching)
        $activeCount = ViewerCounter::refresh($stream);

        return response()->json([
            'session_token' => $sessionToken,
            'current_viewers' => $activeCount,
            'points_awarded' => $pointsAwarded,
        ]);
    }

    /**
     * Embeddable player (/embed/{channel}) for streamers' own websites: just the video, no chat or
     * navigation. Shows the channel's live stream when it is public, otherwise an offline card.
     */
    public function embed(string $username): Response
    {
        $channel = Channel::where('slug', $username)->with('currentStream')->firstOrFail();
        $stream = $channel->currentStream;
        if (! $stream || ! $stream->is_live || $stream->visibility !== 'public') {
            $stream = null;
        }

        return Inertia::render('Embed', [
            'channel' => $channel->only(['id', 'name', 'slug', 'avatar_url', 'is_verified']),
            'stream' => $stream?->only(['id', 'unique_id', 'title', 'thumbnail_url', 'current_viewers', 'is_live']),
            'qualities' => $stream ? $this->qualitiesFor($channel, $stream) : ['1080p' => '', '720p' => '', '480p' => '', '360p' => ''],
            'watchUrl' => $stream ? url('/stream/'.$stream->unique_id) : url('/channel/'.$channel->slug),
            'meta' => ['title' => "{$channel->name} - live player", 'noindex' => true],
        ]);
    }

    /** Viewer heartbeat from the embedded player: stateless (no cookies in third-party iframes), never earns points. */
    public function embedHeartbeat(Request $request, int $streamId): JsonResponse
    {
        return $this->recordHeartbeat($request, Stream::findOrFail($streamId), null, 'embed');
    }

    /** Embedded player closed. */
    public function embedLeave(Request $request, int $streamId): JsonResponse
    {
        return $this->leave($request, $streamId);
    }

    /**
     * Normalise the traffic source the player reports: direct, home, browse, following, category,
     * search, channel, video, stream, or external:<domain>. Anything else is stored as "other".
     */
    public static function cleanSource(mixed $source): ?string
    {
        if (! is_string($source) || $source === '') {
            return 'direct';
        }

        $source = strtolower(trim($source));
        if (in_array($source, ['direct', 'home', 'browse', 'following', 'category', 'search', 'channel', 'video', 'stream', 'notification', 'embed'], true)) {
            return $source;
        }

        if (preg_match('/^external:([a-z0-9.-]{1,70})$/', $source, $m)) {
            return 'external:'.preg_replace('/^www\./', '', $m[1]);
        }

        return 'other';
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
