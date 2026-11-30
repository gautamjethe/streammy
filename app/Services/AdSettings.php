<?php

namespace App\Services;

use App\Models\PlatformSetting;
use App\Models\Stream;
use App\Models\User;

/**
 * Video advertising (VAST) configuration, managed from the admin panel.
 *
 * Everything lives in one JSON platform setting so it is read and saved atomically.
 */
class AdSettings
{
    public const KEY = 'ads_config';

    public const DEFAULTS = [
        // Global on/off
        'enabled' => false,

        // Pre-roll: plays before a live stream starts
        'preroll_enabled' => true,
        'preroll_vast_url' => '',
        'preroll_cooldown_minutes' => 10,   // don't show another pre-roll to the same viewer within this time

        // Mid-roll: plays during a live stream
        'midroll_enabled' => false,
        'midroll_vast_url' => '',           // empty = reuse the pre-roll tag
        'midroll_interval_minutes' => 15,   // watch time between mid-rolls
        'midroll_max_per_view' => 4,        // cap per viewing session

        // Ad rules
        'max_ad_duration' => 30,            // seconds; longer ads are skipped
        'load_timeout' => 8,                // seconds to wait for the ad before starting the stream anyway
        'skip_mode' => 'provider',          // never | provider (follow the VAST skipoffset) | always
        'skip_after' => 5,                  // seconds before the skip button, used when skip_mode = always
    ];

    public const SKIP_MODES = ['never', 'provider', 'always'];

    /**
     * All settings, with defaults filled in.
     */
    public static function all(): array
    {
        $stored = PlatformSetting::get(self::KEY, []);

        return array_merge(self::DEFAULTS, is_array($stored) ? array_intersect_key($stored, self::DEFAULTS) : []);
    }

    public static function save(array $values): void
    {
        PlatformSetting::set(self::KEY, array_merge(self::all(), array_intersect_key($values, self::DEFAULTS)), 'json');
    }

    /**
     * What the player needs for this stream, or null when no ad should play.
     * The channel owner never gets ads on their own stream (they would only be inflating impressions).
     */
    public static function playerConfig(?Stream $stream, ?User $viewer): ?array
    {
        if (! $stream) {
            return null;
        }

        $s = self::all();
        if (! $s['enabled']) {
            return null;
        }

        if ($viewer && $stream->channel && (int) $stream->channel->user_id === (int) $viewer->id) {
            return null;
        }

        $prerollUrl = trim((string) $s['preroll_vast_url']);
        $midrollUrl = trim((string) $s['midroll_vast_url']) ?: $prerollUrl;

        $preroll = $s['preroll_enabled'] && $prerollUrl !== '';
        $midroll = $s['midroll_enabled'] && $midrollUrl !== '';

        if (! $preroll && ! $midroll) {
            return null;
        }

        return [
            'streamId' => $stream->id,
            'preroll' => $preroll ? [
                'url' => $prerollUrl,
                'cooldownMinutes' => (int) $s['preroll_cooldown_minutes'],
            ] : null,
            'midroll' => $midroll ? [
                'url' => $midrollUrl,
                'intervalMinutes' => (int) $s['midroll_interval_minutes'],
                'maxPerView' => (int) $s['midroll_max_per_view'],
            ] : null,
            'maxDuration' => (int) $s['max_ad_duration'],
            'loadTimeout' => (int) $s['load_timeout'],
            'skipMode' => $s['skip_mode'],
            'skipAfter' => (int) $s['skip_after'],
        ];
    }
}
