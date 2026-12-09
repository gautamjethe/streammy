<?php

namespace App\Http\Controllers;

use App\Services\MediaMtxService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * Live ingest health for the streamer dashboard, from the MediaMTX control API.
 *
 * MediaMTX reports bytes received, frames that arrived with errors, codecs/resolution and viewer
 * counts per path. Bitrate is worked out from the change in bytes between two polls. MediaMTX does
 * not report frame rate or the keyframe interval; the keyframe interval is estimated from the HLS
 * segment lengths, because MediaMTX can only cut a segment on a keyframe.
 */
class StreamHealthController extends Controller
{
    /** Recommended video bitrate per quality (kbps), matching the OBS guide on the settings page. */
    public const TARGET_KBPS = ['1080' => 4500, '720' => 2500, '480' => 1200, '360' => 700];

    /** hlsSegmentDuration in mediamtx.yml. Longer segments mean OBS sends keyframes less often. */
    public const TARGET_SEGMENT_SECONDS = 2.0;

    public function show(Request $request, MediaMtxService $mediaMtx): JsonResponse
    {
        $channel = $request->user()->channel ?? abort(404, 'Set up your channel first.');
        $now = now()->getPreciseTimestamp(3) / 1000; // seconds, follows the app clock
        $qualities = [];
        $warnings = [];
        $apiReachable = false;

        foreach (self::TARGET_KBPS as $quality => $target) {
            $path = "{$channel->slug}_{$quality}";
            $stats = $mediaMtx->getPathStats($path);
            $apiReachable = $apiReachable || $stats !== null;

            $entry = [
                'quality' => "{$quality}p",
                'path' => $path,
                'online' => (bool) ($stats['online'] ?? false),
                'online_since' => $stats['online_since'] ?? null,
                'bitrate_kbps' => null,
                'target_kbps' => $target,
                'frames_in_error' => $stats['frames_in_error'] ?? null,
                'new_frames_in_error' => null,
                'viewers' => $stats['readers'] ?? 0,
                'tracks' => $stats['tracks'] ?? [],
            ];

            if ($entry['online']) {
                // Compare with the previous sample of this path (per streamer, kept for a minute)
                $cacheKey = "stream_health:{$path}";
                $previous = Cache::get($cacheKey);
                if ($previous && $now - $previous['t'] >= 1 && $stats['inbound_bytes'] >= $previous['bytes']) {
                    $entry['bitrate_kbps'] = (int) round(($stats['inbound_bytes'] - $previous['bytes']) * 8 / 1000 / ($now - $previous['t']));
                    if ($entry['frames_in_error'] !== null && isset($previous['errors'])) {
                        $entry['new_frames_in_error'] = max(0, $entry['frames_in_error'] - $previous['errors']);
                    }
                }
                Cache::put($cacheKey, ['bytes' => $stats['inbound_bytes'], 't' => $now, 'errors' => $entry['frames_in_error']], 60);

                if ($entry['bitrate_kbps'] !== null && $entry['bitrate_kbps'] < $target * 0.5) {
                    $warnings[] = "{$quality}p bitrate is {$entry['bitrate_kbps']} kbps, well below the recommended {$target} kbps. Your upload may be struggling.";
                }
                if ($entry['new_frames_in_error']) {
                    $warnings[] = "{$entry['new_frames_in_error']} damaged frames arrived on {$quality}p since the last check (network packet loss).";
                }
            }

            $qualities[] = $entry;
        }

        $online = array_values(array_filter($qualities, fn ($q) => $q['online']));
        if ($online && count($online) < count($qualities)) {
            $missing = array_map(fn ($q) => $q['quality'], array_filter($qualities, fn ($q) => ! $q['online']));
            $warnings[] = 'Not receiving '.implode(', ', $missing).'. Viewers who pick that quality will see nothing. Check that every OBS output is running.';
        }

        $keyframe = $online ? $this->keyframeEstimate($channel->slug, (int) rtrim($online[0]['quality'], 'p')) : null;
        if ($keyframe && $keyframe['too_long']) {
            $warnings[] = "Keyframes arrive about every {$keyframe['seconds']}s. Set the keyframe interval in OBS to 2 seconds for smooth playback.";
        }

        return response()->json([
            'api_reachable' => $apiReachable,
            'live' => (bool) $online,
            'qualities' => $qualities,
            'keyframe' => $keyframe,
            'warnings' => $warnings,
            'checked_at' => now()->toIso8601String(),
        ]);
    }

    /**
     * Estimate the keyframe interval from the newest HLS segments of one quality (cached 15s).
     *
     * @return array{seconds: float, too_long: bool, segments: int}|null
     */
    private function keyframeEstimate(string $slug, int $quality): ?array
    {
        return Cache::remember("stream_health:keyframe:{$slug}_{$quality}", 15, function () use ($slug, $quality) {
            $base = rtrim(config('services.mediamtx.hls_base_url', ''), '/');
            if ($base === '') {
                return null;
            }

            try {
                $masterUrl = "{$base}/{$slug}_{$quality}/index.m3u8";
                $master = Http::timeout(2)->get($masterUrl);
                if (! $master->successful()) {
                    return null;
                }

                $playlist = $master->body();
                // A master playlist points to the media playlist; follow the first one
                if (! str_contains($playlist, '#EXTINF')) {
                    $variant = collect(preg_split('/\r?\n/', $playlist))->first(fn ($l) => $l !== '' && ! str_starts_with($l, '#'));
                    if (! $variant) {
                        return null;
                    }
                    $variantUrl = str_starts_with($variant, 'http') ? $variant : dirname($masterUrl).'/'.ltrim($variant, '/');
                    $media = Http::timeout(2)->get($variantUrl);
                    if (! $media->successful()) {
                        return null;
                    }
                    $playlist = $media->body();
                }

                preg_match_all('/#EXTINF:([\d.]+)/', $playlist, $m);
                // The newest segment may still be cut short; use the finished ones before it
                $durations = array_map('floatval', array_slice($m[1], -6, 5));
                if (count($durations) < 2) {
                    return null;
                }

                sort($durations);
                $median = $durations[intdiv(count($durations), 2)];

                return [
                    'seconds' => round($median, 1),
                    'too_long' => $median > self::TARGET_SEGMENT_SECONDS * 1.3,
                    'segments' => count($durations),
                ];
            } catch (\Throwable) {
                return null;
            }
        });
    }
}
