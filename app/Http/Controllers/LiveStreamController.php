<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Channel;
use App\Models\ChatMessage;
use App\Models\Stream;
use App\Models\ViewerSession;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class LiveStreamController extends Controller
{
    /**
     * Main Live Stream Watch page.
     * Twitch-style video player with 4 independent qualities, chat, streamer profile, and recommendations.
     */
    public function watch(string $username): Response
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

        $isFollowing = $channel->isFollowedBy($user);
        $isModerator = $channel->isModeratedBy($user);

        // 4 Quality HLS URLs: 1080p, 720p, 480p, 360p
        $hlsBase = rtrim(config('services.mediamtx.hls_base_url', 'https://stream.example.com'), '/');
        $qualities = [
            '1080p' => "{$hlsBase}/{$channel->slug}_1080/index.m3u8",
            '720p' => "{$hlsBase}/{$channel->slug}_720/index.m3u8",
            '480p' => "{$hlsBase}/{$channel->slug}_480/index.m3u8",
            '360p' => "{$hlsBase}/{$channel->slug}_360/index.m3u8",
        ];

        // Demo fallback stream if local development or MediaMTX is not yet streaming
        $demoStreamUrl = 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8';

        // Initial recent chat messages (last 50)
        $initialMessages = $stream ? ChatMessage::where('stream_id', $stream->id)
            ->where('is_deleted', false)
            ->with('user:id,name,username,avatar_url')
            ->orderBy('id', 'asc')
            ->limit(50)
            ->get() : [];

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
            'demoStreamUrl' => $demoStreamUrl,
            'isFollowing' => $isFollowing,
            'isModerator' => $isModerator,
            'initialMessages' => $initialMessages,
            'relatedStreams' => $relatedStreams,
        ]);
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
        ViewerSession::updateOrCreate(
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

        // Count active viewer sessions within valid heartbeat window
        $activeCount = ViewerSession::where('stream_id', $stream->id)
            ->where('expires_at', '>', now())
            ->count();

        // Update stream model counts efficiently
        $updateData = ['current_viewers' => $activeCount];
        if ($activeCount > $stream->peak_viewers) {
            $updateData['peak_viewers'] = $activeCount;
        }
        $stream->update($updateData);

        return response()->json([
            'session_token' => $sessionToken,
            'current_viewers' => $activeCount,
        ]);
    }
}
