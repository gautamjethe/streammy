// Shared types and helpers for the VAST video ads shown in the live player.

export type AdPlacement = 'preroll' | 'midroll';

export interface AdConfig {
    streamId: number;
    preroll: { url: string; cooldownMinutes: number } | null;
    midroll: { url: string; intervalMinutes: number; maxPerView: number } | null;
    maxDuration: number;
    loadTimeout: number;
    skipMode: 'never' | 'provider' | 'always';
    skipAfter: number;
}

export type AdEventName =
    | 'request'
    | 'impression'
    | 'first_quartile'
    | 'midpoint'
    | 'third_quartile'
    | 'complete'
    | 'skip'
    | 'click'
    | 'error';

// VAST error codes used when reporting problems (see the VAST spec, section "Error codes")
export const AD_ERROR = {
    REQUEST_TIMEOUT: 301,
    NO_ADS: 303,
    TOO_LONG: 202,
    NO_PLAYABLE_MEDIA: 403,
    MEDIA_TIMEOUT: 402,
    PLAYBACK_FAILED: 405,
    UNKNOWN: 900,
} as const;

const PREROLL_SHOWN_KEY = 'sv_ad_preroll_at';
const BACKOFF_KEY = 'sv_ad_backoff_until';
// After an ad fails, leave the viewer alone for a while instead of making every page load wait for a dead ad tag
const FAILURE_BACKOFF_MS = 2 * 60 * 1000;

function readNumber(key: string): number {
    try {
        return Number(window.localStorage.getItem(key)) || 0;
    } catch {
        return 0; // storage blocked (private mode): treat as "never shown"
    }
}

function writeNumber(key: string, value: number): void {
    try {
        window.localStorage.setItem(key, String(value));
    } catch {
        /* ignore */
    }
}

/** False while we are backing off after a failed ad. */
export function adsNotBackedOff(): boolean {
    return Date.now() >= readNumber(BACKOFF_KEY);
}

export function markAdFailure(): void {
    writeNumber(BACKOFF_KEY, Date.now() + FAILURE_BACKOFF_MS);
}

/** Frequency cap: has this viewer already seen a pre-roll within the cooldown? */
export function prerollAllowed(cooldownMinutes: number): boolean {
    if (!adsNotBackedOff()) return false;
    if (cooldownMinutes <= 0) return true;
    return Date.now() - readNumber(PREROLL_SHOWN_KEY) >= cooldownMinutes * 60 * 1000;
}

export function markPrerollShown(): void {
    writeNumber(PREROLL_SHOWN_KEY, Date.now());
}

/**
 * Fill in the cache-buster / page macros that ad networks put in their VAST URLs.
 * Supports [MACRO], {MACRO} and ${MACRO} spellings (case-insensitive).
 */
export function fillVastMacros(url: string, width: number, height: number): string {
    const values: Record<string, string> = {
        TIMESTAMP: String(Date.now()),
        CACHEBUSTER: String(Math.floor(Math.random() * 1e10)),
        RANDOM: String(Math.floor(Math.random() * 1e10)),
        CORRELATOR: String(Math.floor(Math.random() * 1e10)),
        PAGEURL: encodeURIComponent(window.location.href),
        REFERRER_URL: encodeURIComponent(window.location.href),
        DESCRIPTION_URL: encodeURIComponent(window.location.href),
        DOMAIN: encodeURIComponent(window.location.hostname),
        WIDTH: String(Math.round(width)),
        HEIGHT: String(Math.round(height)),
    };

    return url.replace(/(?:\[|\{|\$\{|%5B)([A-Za-z_]+)(?:\]|\}|%5D)/g, (match, name: string) => {
        const key = name.toUpperCase();
        return key in values ? values[key] : match;
    });
}

/** Tell the server what happened with an ad. Never throws: analytics must not disturb playback. */
export function reportAdEvent(
    event: AdEventName,
    placement: AdPlacement,
    streamId: number,
    extra: { errorCode?: number; message?: string } = {},
): void {
    try {
        fetch('/api/ads/event', {
            method: 'POST',
            keepalive: true,
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
            },
            body: JSON.stringify({
                event,
                placement,
                stream_id: streamId,
                error_code: extra.errorCode ?? null,
                message: extra.message ? extra.message.slice(0, 250) : null,
            }),
        }).catch(() => {});
    } catch {
        /* ignore */
    }
}
