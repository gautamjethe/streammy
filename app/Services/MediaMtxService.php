<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Channel;
use App\Models\Recording;
use App\Models\Stream;
use App\Models\StreamKey;
use Exception;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class MediaMtxService
{
    protected string $controlUrl;
    protected string $controlSecret;

    public function __construct()
    {
        $this->controlUrl = rtrim(config('services.mediamtx.control_url', 'http://127.0.0.1:9997'), '/');
        $this->controlSecret = config('services.mediamtx.control_secret', 'secret');
    }

    /**
     * Authenticate an incoming MediaMTX request (publish or read).
     *
     * MediaMTX HTTP auth sends:
     * - ip: client IP
     * - user: username / key from client
     * - password: password / stream key
     * - path: the path being accessed (e.g. "kairos_1080")
     * - protocol: rtmp, rtsp, hls, webrtc
     * - id: session ID
     * - action: "publish" or "read"
     * - query: URL query parameters (e.g. "key=live_sk_...")
     */
    public function authenticate(array $payload): array
    {
        $action = $payload['action'] ?? 'read';
        $path = $payload['path'] ?? '';
        $ip = $payload['ip'] ?? request()->ip();

        Log::info("MediaMTX Auth Request: action={$action}, path={$path}, ip={$ip}");

        // Public read access: Anyone can watch public streams
        if ($action === 'read') {
            return [
                'status' => 200,
                'allowed' => true,
                'message' => 'Read access granted.',
            ];
        }

        // Publishing requires authentication
        if ($action === 'publish') {
            return $this->authenticatePublisher($payload);
        }

        return [
            'status' => 403,
            'allowed' => false,
            'message' => 'Invalid action.',
        ];
    }

    /**
     * Authenticate publisher for {channel}_{quality} paths.
     */
    protected function authenticatePublisher(array $payload): array
    {
        $path = $payload['path'] ?? '';
        $password = $payload['password'] ?? $payload['user'] ?? '';

        // Extract key from query if passed in query string (e.g. ?key=xxx or ?psk=xxx)
        if (empty($password) && ! empty($payload['query'])) {
            parse_str($payload['query'], $queryParams);
            $password = $queryParams['key'] ?? $queryParams['psk'] ?? $queryParams['password'] ?? '';
        }

        if (empty($path)) {
            return ['status' => 400, 'allowed' => false, 'message' => 'Path missing.'];
        }

        // Parse channel slug and quality suffix (e.g. "kairos_1080" -> channel: "kairos", quality: "1080")
        $parts = explode('_', $path);
        $quality = end($parts);
        if (in_array($quality, ['1080', '720', '480', '360'])) {
            array_pop($parts);
            $channelSlug = implode('_', $parts);
        } else {
            $channelSlug = $path;
            $quality = '1080';
        }

        $channel = Channel::where('slug', $channelSlug)->with('user', 'streamKey')->first();

        if (! $channel) {
            Log::warning("MediaMTX Auth Failed: Channel '{$channelSlug}' not found.");
            return ['status' => 404, 'allowed' => false, 'message' => 'Channel not found.'];
        }

        // Check if user is suspended or banned
        if (! $channel->user || ! $channel->user->canStream()) {
            Log::warning("MediaMTX Auth Failed: User '{$channel->user?->username}' is banned or suspended.");
            return ['status' => 403, 'allowed' => false, 'message' => 'Broadcaster account is suspended or banned.'];
        }

        // Check stream key
        $streamKey = $channel->streamKey;
        if (! $streamKey || ! $streamKey->verifyKey($password)) {
            Log::warning("MediaMTX Auth Failed: Invalid stream key for channel '{$channelSlug}'.");
            return ['status' => 401, 'allowed' => false, 'message' => 'Invalid stream key.'];
        }

        // Update stream key last used
        $streamKey->update(['last_used_at' => now()]);

        // Mark channel as live and ensure an active stream model exists
        if (! $channel->is_live) {
            $channel->update(['is_live' => true]);

            $currentStream = $channel->currentStream;
            if (! $currentStream || ! $currentStream->is_live) {
                $newStream = Stream::create([
                    'channel_id' => $channel->id,
                    'category_id' => null,
                    'title' => $channel->title ?: ($channel->name . "'s Live Stream"),
                    'description' => $channel->description,
                    'language' => 'en',
                    'tags' => ['Live'],
                    'visibility' => 'public',
                    'is_live' => true,
                    'recording_enabled' => true, // default or based on channel settings
                    'current_viewers' => 1,
                    'started_at' => now(),
                ]);
                $channel->update(['current_stream_id' => $newStream->id]);
            }
        }

        // If recording is enabled and this is the 1080p stream, configure recording path
        if ($quality === '1080') {
            $currentStream = $channel->currentStream;
            if ($currentStream && $currentStream->recording_enabled) {
                $this->enablePathRecording($channelSlug, $currentStream->id);
            }
        }

        AuditLog::log('stream_published', 'channel', $channel->id, [
            'path' => $path,
            'quality' => $quality,
            'ip' => $payload['ip'] ?? null,
        ], $channel->user_id);

        return [
            'status' => 200,
            'allowed' => true,
            'message' => 'Publisher authorized.',
        ];
    }

    /**
     * Dynamically configure or notify MediaMTX to record the 1080p stream.
     */
    public function enablePathRecording(string $channelSlug, int $streamId): bool
    {
        try {
            // MediaMTX Control API v1 /config/paths/patch
            // MediaMTX allows configuring 'record' on a path
            $url = "{$this->controlUrl}/v3/config/paths/patch/{$channelSlug}_1080";

            $response = Http::timeout(3)
                ->withHeaders(['Authorization' => 'Bearer ' . $this->controlSecret])
                ->patch($url, [
                    'record' => true,
                    'recordPath' => "/var/lib/mediamtx/recordings/{$channelSlug}/{$streamId}/%Y-%m-%d_%H-%M-%S.mp4",
                    'recordFormat' => 'fmp4',
                ]);

            return $response->successful();
        } catch (Exception $e) {
            Log::info("MediaMTX Control API note (using standalone or decoupled recording): " . $e->getMessage());
            return true;
        }
    }

    /**
     * Finalize VOD when recording completes or stream unpublishes.
     */
    public function handleRecordingComplete(string $channelSlug, int $streamId, string $filePath, int $durationSeconds = 0, int $fileSizeBytes = 0): ?Recording
    {
        $channel = Channel::where('slug', $channelSlug)->first();
        if (! $channel) {
            return null;
        }

        $stream = Stream::find($streamId) ?? $channel->currentStream;

        $hlsBase = rtrim(config('services.mediamtx.hls_base_url', 'https://stream.example.com'), '/');
        $videoUrl = "{$hlsBase}/vod/{$channelSlug}/{$streamId}/index.m3u8";

        $recording = Recording::updateOrCreate(
            [
                'stream_id' => $stream?->id ?? 0,
                'channel_id' => $channel->id,
            ],
            [
                'title' => $stream?->title ? "VOD: {$stream->title}" : "Broadcast on " . now()->toFormattedDateString(),
                'description' => $stream?->description,
                'thumbnail_url' => $stream?->thumbnail_url ?: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80',
                'video_url' => $videoUrl,
                'recorded_path' => $filePath,
                'duration_seconds' => $durationSeconds ?: 3600,
                'file_size_bytes' => $fileSizeBytes ?: 1500000000,
                'status' => 'ready',
                'visibility' => 'public',
                'finalized_at' => now(),
            ]
        );

        return $recording;
    }
}
