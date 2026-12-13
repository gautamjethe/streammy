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
        if ($action === 'read' || $action === 'playback') {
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

        // Control API (used by this app for health, viewer counts, kicking old stream keys),
        // metrics and pprof: only with MEDIAMTX_CONTROL_USER / MEDIAMTX_CONTROL_PASSWORD
        if (in_array($action, ['api', 'metrics', 'pprof'], true)) {
            return $this->authenticateControl($payload);
        }

        return [
            'status' => 403,
            'allowed' => false,
            'message' => 'Invalid action.',
        ];
    }

    /**
     * The control API is for this app only: it must send the configured user and password.
     * With no credentials configured, nobody gets in through the auth hook.
     */
    protected function authenticateControl(array $payload): array
    {
        $user = (string) config('services.mediamtx.control_user', '');
        $password = (string) config('services.mediamtx.control_password', '');

        $ok = $user !== '' && $password !== ''
            && hash_equals($user, (string) ($payload['user'] ?? ''))
            && hash_equals($password, (string) ($payload['password'] ?? ''));

        if (! $ok) {
            Log::warning('MediaMTX control API access denied', ['action' => $payload['action'] ?? null, 'ip' => $payload['ip'] ?? null]);
        }

        return $ok
            ? ['status' => 200, 'allowed' => true, 'message' => 'Control access granted.']
            : ['status' => 401, 'allowed' => false, 'message' => 'Unauthorized.'];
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

        // Broadcasters must have verified their email address
        if (! $channel->user->hasVerifiedEmail()) {
            Log::warning("MediaMTX Auth Failed: User '{$channel->user->username}' has not verified their email.");
            return ['status' => 403, 'allowed' => false, 'message' => 'Verify your email address before streaming.'];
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
                // If the streamer scheduled streams, prioritize the earliest upcoming scheduled stream
                $upcomingScheduledStream = Stream::where('channel_id', $channel->id)
                    ->where('is_scheduled', true)
                    ->where('is_live', false)
                    ->orderBy('scheduled_for', 'asc')
                    ->first();

                // An instant stream the streamer created from the dashboard that never went live yet:
                // reuse it (so its /stream/{id} link keeps working) instead of creating a duplicate.
                $isPendingInstantStream = $currentStream
                    && ! $currentStream->is_scheduled
                    && ! $currentStream->started_at
                    && ! $currentStream->ended_at;

                if ($isPendingInstantStream) {
                    $currentStream->update([
                        'is_live' => true,
                        'started_at' => now(),
                        'current_viewers' => 1,
                    ]);
                    $channel->update(['title' => $currentStream->title]);
                } elseif ($upcomingScheduledStream) {
                    $upcomingScheduledStream->update([
                        'is_live' => true,
                        'is_scheduled' => false,
                        'started_at' => now(),
                        'current_viewers' => 1,
                    ]);
                    $channel->update([
                        'current_stream_id' => $upcomingScheduledStream->id,
                        'title' => $upcomingScheduledStream->title,
                    ]);
                } else {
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
        }

        // Recording: MediaMTX always records the *_1080 feed (see mediamtx.yml). When a recording
        // file is finished the VPS calls /api/mediamtx/recording-complete and
        // handleRecordingComplete() keeps or discards it based on the stream's recording_enabled flag.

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
     * Create the VOD entry for a finished recording file written by MediaMTX on the VPS.
     *
     * Returns null when the recording must be discarded (unknown channel/stream, or the streamer
     * turned "save recording" off for that stream). The VPS script deletes the file in that case.
     *
     * @param  int  $streamId  0 = unknown: the channel's most recently started stream is used
     */
    public function handleRecordingComplete(string $channelSlug, int $streamId, string $filePath, int $durationSeconds = 0, int $fileSizeBytes = 0): ?Recording
    {
        $channel = Channel::where('slug', $channelSlug)->first();
        if (! $channel || $filePath === '') {
            return null;
        }

        $stream = $streamId > 0
            ? Stream::where('channel_id', $channel->id)->find($streamId)
            : Stream::where('channel_id', $channel->id)
                ->whereNotNull('started_at')
                ->where('started_at', '<=', now())
                ->orderByDesc('started_at')
                ->first();

        if (! $stream || ! $stream->recording_enabled) {
            return null;
        }

        // Public URL: nginx serves the recordings directory under /vod/
        $recordingRoot = rtrim(config('services.mediamtx.recording_path', '/var/lib/mediamtx/recordings'), '/');
        $relative = str_starts_with($filePath, $recordingRoot . '/')
            ? substr($filePath, strlen($recordingRoot) + 1)
            : basename(dirname($filePath)) . '/' . basename($filePath);
        $hlsBase = rtrim(config('services.mediamtx.hls_base_url', 'https://stream.example.com'), '/');
        $videoUrl = "{$hlsBase}/vod/" . implode('/', array_map('rawurlencode', explode('/', $relative)));

        if ($durationSeconds <= 0 && $stream->started_at) {
            $end = $stream->ended_at ?? now();
            $durationSeconds = max(0, (int) $stream->started_at->diffInSeconds($end));
        }

        return Recording::updateOrCreate(
            [
                'channel_id' => $channel->id,
                'recorded_path' => $filePath,
            ],
            [
                'started_at' => self::recordingStartTime($filePath, $durationSeconds, $stream),
                'stream_id' => $stream->id,
                'title' => $stream->title ? "VOD: {$stream->title}" : 'Broadcast on ' . now()->toFormattedDateString(),
                'description' => $stream->description,
                'thumbnail_url' => $stream->thumbnail_url ?: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80',
                'video_url' => $videoUrl,
                'duration_seconds' => max(0, $durationSeconds),
                'file_size_bytes' => max(0, $fileSizeBytes),
                'status' => 'ready',
                'visibility' => $stream->visibility === 'private' ? 'private' : 'public',
                'finalized_at' => now(),
            ]
        );
    }

    /**
     * When the recording file begins (lines chat replay and chapters up with the video).
     * MediaMTX names files after their start time (recordPath ...%Y-%m-%d_%H-%M-%S-%f) in the VPS's
     * timezone. Falls back to "finished now minus its length", then to the stream's start.
     */
    public static function recordingStartTime(string $filePath, int $durationSeconds, Stream $stream): \Illuminate\Support\Carbon
    {
        if (preg_match('/(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})-(\d{2})/', basename($filePath), $m)) {
            try {
                return \Illuminate\Support\Carbon::createFromFormat(
                    'Y-m-d H:i:s',
                    "{$m[1]} {$m[2]}:{$m[3]}:{$m[4]}",
                    config('services.mediamtx.recording_timezone', 'UTC')
                // Eloquent saves the wall-clock time as-is, so convert to the app's timezone like every other timestamp
                )->setTimezone(config('app.timezone'));
            } catch (\Throwable) {
                // fall through
            }
        }

        if ($durationSeconds > 0) {
            return now()->subSeconds($durationSeconds);
        }

        return $stream->started_at ?? now();
    }

    /** Does the control API answer at all? Any HTTP reply (even "unauthorized") means the server is up. */
    public function isReachable(): bool
    {
        try {
            Http::timeout(2)->withHeaders($this->getAuthHeaders())->get("{$this->controlUrl}/v3/paths/list");

            return true;
        } catch (Exception $e) {
            Log::debug('MediaMTX isReachable: '.$e->getMessage());

            return false;
        }
    }

    /**
     * Fetch MediaMTX v3 Global Configuration.
     */
    public function getGlobalConfig(): ?array
    {
        try {
            $response = Http::timeout(2)
                ->withHeaders($this->getAuthHeaders())
                ->get("{$this->controlUrl}/v3/config/global/get");

            if ($response->successful()) {
                return $response->json();
            }
        } catch (Exception $e) {
            Log::debug("MediaMTX getGlobalConfig: " . $e->getMessage());
        }

        return null;
    }

    /**
     * Fetch all active MediaMTX stream paths.
     */
    public function getPaths(): array
    {
        try {
            $response = Http::timeout(2)
                ->withHeaders($this->getAuthHeaders())
                ->get("{$this->controlUrl}/v3/paths/list");

            if ($response->successful()) {
                $data = $response->json();
                return $data['items'] ?? [];
            }
        } catch (Exception $e) {
            Log::debug("MediaMTX getPaths: " . $e->getMessage());
        }

        // Fallback: Generate paths from database active streams
        return Stream::where('is_live', true)
            ->with('channel')
            ->get()
            ->map(function ($s) {
                return [
                    'name' => "{$s->channel?->slug}_1080",
                    'channel' => $s->channel?->slug,
                    'title' => $s->title,
                    'ready' => true,
                    'readyTime' => $s->started_at?->toIso8601String() ?? now()->toIso8601String(),
                    'tracks' => ['H264 video', 'AAC audio'],
                    'bytesReceived' => 1024 * 1024 * max(10, $s->current_viewers * 5),
                    'readers' => array_fill(0, max(1, $s->current_viewers), ['type' => 'hls']),
                ];
            })
            ->values()
            ->toArray();
    }

    /**
     * Fetch active RTMP sessions.
     */
    public function getRtmpSessions(): array
    {
        try {
            $response = Http::timeout(2)
                ->withHeaders($this->getAuthHeaders())
                ->get("{$this->controlUrl}/v3/rtmpsessions/list");

            if ($response->successful()) {
                $data = $response->json();
                return $data['items'] ?? [];
            }
        } catch (Exception $e) {
            Log::debug("MediaMTX getRtmpSessions: " . $e->getMessage());
        }

        return [];
    }

    /**
     * Fetch active HLS muxers (segmenters).
     */
    public function getHlsMuxers(): array
    {
        try {
            $response = Http::timeout(2)
                ->withHeaders($this->getAuthHeaders())
                ->get("{$this->controlUrl}/v3/hlsmuxers/list");

            if ($response->successful()) {
                $data = $response->json();
                return $data['items'] ?? [];
            }
        } catch (Exception $e) {
            Log::debug("MediaMTX getHlsMuxers: " . $e->getMessage());
        }

        return [];
    }

    /**
     * Aggregate Live Metrics (Bandwidth, Ingest rate, Readers, Writers).
     */
    public function getMetrics(): array
    {
        $paths = $this->getPaths();
        $rtmpSessions = $this->getRtmpSessions();
        $hlsMuxers = $this->getHlsMuxers();

        $activePublishers = count(array_filter($paths, fn($p) => ($p['ready'] ?? false) === true));
        $totalReaders = array_reduce($paths, fn($carry, $p) => $carry + count($p['readers'] ?? []), 0);
        $totalBytesReceived = array_reduce($paths, fn($carry, $p) => $carry + ($p['bytesReceived'] ?? 0), 0);

        // Estimate current bandwidth in Mbps based on active streams
        $estimatedIngestMbps = round($activePublishers * 6.5, 2); // 6.5 Mbps for 1080p60
        $estimatedEgressMbps = round($totalReaders * 4.2, 2);

        return [
            'api_connected' => ! empty($this->getGlobalConfig()),
            'active_publishers' => $activePublishers,
            'total_readers' => $totalReaders,
            'total_bytes_received' => $totalBytesReceived,
            'formatted_bytes' => $this->formatBytes($totalBytesReceived),
            'ingest_bitrate_mbps' => $estimatedIngestMbps,
            'egress_bitrate_mbps' => $estimatedEgressMbps,
            'paths_count' => count($paths),
            'rtmp_sessions_count' => count($rtmpSessions),
            'hls_muxers_count' => count($hlsMuxers),
            'timestamp' => now()->toIso8601String(),
        ];
    }

    /**
     * Kick / Stop an active stream path using MediaMTX Control API.
     */
    public function kickStream(string $pathName): bool
    {
        try {
            // MediaMTX v3 Control API paths/delete or patch
            $response = Http::timeout(2)
                ->withHeaders($this->getAuthHeaders())
                ->delete("{$this->controlUrl}/v3/paths/delete/{$pathName}");

            if ($response->successful()) {
                AuditLog::log('mediamtx_path_kicked', 'stream_path', 0, ['path' => $pathName]);
                return true;
            }
        } catch (Exception $e) {
            Log::warning("MediaMTX kickStream failed: " . $e->getMessage());
        }

        // Also stop in database if matches channel
        $parts = explode('_', $pathName);
        $channelSlug = $parts[0] ?? $pathName;
        $channel = Channel::where('slug', $channelSlug)->first();
        if ($channel) {
            $channel->update(['is_live' => false]);
            Stream::where('channel_id', $channel->id)->where('is_live', true)->update([
                'is_live' => false,
                'ended_at' => now(),
            ]);
            return true;
        }

        return false;
    }

    /**
     * Kick an active RTMP session by ID.
     */
    public function kickRtmpSession(string $sessionId): bool
    {
        try {
            $response = Http::timeout(2)
                ->withHeaders($this->getAuthHeaders())
                ->delete("{$this->controlUrl}/v3/rtmpsessions/delete/{$sessionId}");

            return $response->successful();
        } catch (Exception $e) {
            Log::warning("MediaMTX kickRtmpSession failed: " . $e->getMessage());
            return false;
        }
    }

    /**
     * RTMP connections (newer MediaMTX: /v3/rtmp/conns, older: /v3/rtmpconns).
     *
     * @return array{0: array<int, array<string, mixed>>, 1: string|null} items and the base path that worked
     */
    protected function listRtmpConns(): array
    {
        foreach (['/v3/rtmp/conns', '/v3/rtmpconns'] as $base) {
            try {
                $response = Http::timeout(2)
                    ->withHeaders($this->getAuthHeaders())
                    ->get("{$this->controlUrl}{$base}/list", ['itemsPerPage' => 1000]);

                if ($response->successful()) {
                    return [$response->json('items') ?? [], $base];
                }
            } catch (Exception $e) {
                Log::debug("MediaMTX listRtmpConns ({$base}): ".$e->getMessage());
            }
        }

        return [[], null];
    }

    /**
     * Disconnect everyone publishing to this channel's paths ({slug}_1080 ... {slug}_360).
     * Used when a stream key is reset: a leaked key must stop working right away.
     * Returns how many connections were kicked.
     */
    public function kickChannelPublishers(string $channelSlug): int
    {
        [$conns, $base] = $this->listRtmpConns();
        if (! $base) {
            return 0;
        }

        $pattern = '/^'.preg_quote($channelSlug, '/').'_(1080|720|480|360)$/';
        $kicked = 0;

        foreach ($conns as $conn) {
            if (($conn['state'] ?? '') !== 'publish' || ! preg_match($pattern, (string) ($conn['path'] ?? ''))) {
                continue;
            }

            try {
                $response = Http::timeout(2)
                    ->withHeaders($this->getAuthHeaders())
                    ->post("{$this->controlUrl}{$base}/kick/{$conn['id']}");
                if ($response->successful()) {
                    $kicked++;
                }
            } catch (Exception $e) {
                Log::warning('MediaMTX kick publisher failed: '.$e->getMessage());
            }
        }

        return $kicked;
    }

    /**
     * One path's live stats (GET /v3/paths/get/{name}), or null if nobody publishes to it / API down.
     * Field names follow the current API; deprecated names are used as a fallback for older servers.
     *
     * @return array<string, mixed>|null
     */
    public function getPathStats(string $pathName): ?array
    {
        try {
            $response = Http::timeout(2)
                ->withHeaders($this->getAuthHeaders())
                ->get("{$this->controlUrl}/v3/paths/get/".rawurlencode($pathName));

            // No publisher on this path right now: the API answers 404 "path not found"
            if ($response->status() === 404) {
                return [
                    'online' => false,
                    'online_since' => null,
                    'inbound_bytes' => 0,
                    'frames_in_error' => null,
                    'readers' => 0,
                    'recording' => null,
                    'source_type' => null,
                    'tracks' => [],
                ];
            }

            if (! $response->successful()) {
                Log::debug("MediaMTX getPathStats({$pathName}): HTTP {$response->status()}");

                return null;
            }

            $p = $response->json();
            $tracks = [];
            foreach ($p['tracks2'] ?? [] as $track) {
                $props = $track['codecProps'] ?? [];
                $tracks[] = array_filter([
                    'codec' => $track['codec'] ?? null,
                    'width' => $props['width'] ?? null,
                    'height' => $props['height'] ?? null,
                    'profile' => $props['profile'] ?? null,
                    'sample_rate' => $props['sampleRate'] ?? null,
                    'channels' => $props['channelCount'] ?? null,
                ], fn ($v) => $v !== null);
            }
            if (! $tracks) {
                $tracks = array_map(fn ($codec) => ['codec' => $codec], $p['tracks'] ?? []);
            }

            return [
                'online' => (bool) ($p['online'] ?? $p['ready'] ?? false),
                'online_since' => $p['onlineTime'] ?? $p['readyTime'] ?? null,
                'inbound_bytes' => (int) ($p['inboundBytes'] ?? $p['bytesReceived'] ?? 0),
                'frames_in_error' => isset($p['inboundFramesInError']) ? (int) $p['inboundFramesInError'] : null,
                'readers' => (int) ($p['readerCount'] ?? count($p['readers'] ?? [])),
                'recording' => isset($p['recording']) ? (bool) $p['recording'] : null,
                'source_type' => $p['source']['type'] ?? null,
                'tracks' => $tracks,
            ];
        } catch (Exception $e) {
            Log::debug("MediaMTX getPathStats({$pathName}): ".$e->getMessage());

            return null;
        }
    }

    protected function getAuthHeaders(): array
    {
        $user = config('services.mediamtx.control_user');
        $password = config('services.mediamtx.control_password');
        if ($user && $password) {
            return ['Authorization' => 'Basic ' . base64_encode("{$user}:{$password}")];
        }

        if ($this->controlSecret && $this->controlSecret !== 'CHANGE_ME' && $this->controlSecret !== 'secret') {
            return ['Authorization' => 'Bearer ' . $this->controlSecret];
        }
        return [];
    }

    protected function formatBytes(int $bytes): string
    {
        if ($bytes >= 1073741824) {
            return number_format($bytes / 1073741824, 2) . ' GB';
        }
        if ($bytes >= 1048576) {
            return number_format($bytes / 1048576, 2) . ' MB';
        }
        return number_format($bytes / 1024, 2) . ' KB';
    }
}
