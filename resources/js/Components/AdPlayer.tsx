import React, { useEffect, useRef, useState } from 'react';
import { VASTClient, VASTTracker } from '@dailymotion/vast-client';
import { ExternalLink, Volume2, VolumeX } from 'lucide-react';
import {
    AD_ERROR,
    AdConfig,
    AdEventName,
    AdPlacement,
    fillVastMacros,
    markAdFailure,
    markPrerollShown,
    reportAdEvent,
} from '@/lib/ads';

interface AdPlayerProps {
    placement: AdPlacement;
    vastUrl: string;
    config: AdConfig;
    // Whether the content video was muted (e.g. autoplay fallback); the ad starts the same way
    startMuted: boolean;
    // Called exactly once when the ad is over for any reason (finished, skipped, failed, no fill)
    onFinish: () => void;
}

interface PickedAd {
    ad: any;
    creative: any;
    mediaUrl: string;
}

/** Choose the first ad with a linear creative the browser can actually play, closest in size to the player. */
function pickPlayableAd(ads: any[], playerWidth: number): PickedAd | { reason: number; message: string } {
    const probe = document.createElement('video');
    let sawLinear = false;

    for (const ad of ads) {
        for (const creative of ad.creatives ?? []) {
            if (creative.type !== 'linear') continue;
            sawLinear = true;

            const files = (creative.mediaFiles ?? []).filter((f: any) => {
                if (!f.fileURL) return false;
                if (f.apiFramework) return false; // VPAID / SIMID need a script runtime we do not provide
                const mime = String(f.mimeType || '').toLowerCase();
                return mime.startsWith('video/') && probe.canPlayType(mime) !== '';
            });
            if (files.length === 0) continue;

            files.sort(
                (a: any, b: any) => Math.abs((a.width || 0) - playerWidth) - Math.abs((b.width || 0) - playerWidth),
            );
            return { ad, creative, mediaUrl: files[0].fileURL };
        }
    }

    return sawLinear
        ? { reason: AD_ERROR.NO_PLAYABLE_MEDIA, message: 'No playable video file in the ad' }
        : { reason: AD_ERROR.NO_ADS, message: 'The ad server returned no ads' };
}

const formatTime = (seconds: number) => {
    const s = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export default function AdPlayer({ placement, vastUrl, config, startMuted, onFinish }: AdPlayerProps) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const trackerRef = useRef<any>(null);
    const finishedRef = useRef(false);
    const onFinishRef = useRef(onFinish);
    onFinishRef.current = onFinish;

    const [mediaUrl, setMediaUrl] = useState<string | null>(null);
    const [started, setStarted] = useState(false);
    const [muted, setMuted] = useState(startMuted);
    const [duration, setDuration] = useState(0);
    const [time, setTime] = useState(0);
    const [skipDelay, setSkipDelay] = useState<number | null>(null); // null = this ad cannot be skipped
    const [clickUrl, setClickUrl] = useState<string | null>(null);

    const report = (event: AdEventName, extra: { errorCode?: number; message?: string } = {}) =>
        reportAdEvent(event, placement, config.streamId, extra);

    // Always resolves the ad exactly once, so the stream can never be left waiting on a broken ad
    const finish = (failure?: { code: number; message: string }) => {
        if (finishedRef.current) return;
        finishedRef.current = true;

        if (failure) {
            report('error', { errorCode: failure.code, message: failure.message });
            markAdFailure();
            try {
                trackerRef.current?.errorWithCode(String(failure.code));
            } catch {
                /* ignore */
            }
        }

        const video = videoRef.current;
        if (video) {
            video.pause();
            video.removeAttribute('src');
            video.load();
        }
        onFinishRef.current();
    };

    // 1. Request the VAST document and pick a creative
    useEffect(() => {
        let cancelled = false;
        const client = new VASTClient();
        const rect = containerRef.current?.getBoundingClientRect();

        report('request');

        (async () => {
            try {
                const url = fillVastMacros(vastUrl, rect?.width ?? 640, rect?.height ?? 360);
                const response = await client.get(url, {
                    timeout: config.loadTimeout * 1000,
                    withCredentials: false,
                    wrapperLimit: 5,
                });
                if (cancelled) return;

                const picked = pickPlayableAd(response.ads ?? [], rect?.width ?? 640);
                if ('reason' in picked) {
                    finish({ code: picked.reason, message: picked.message });
                    return;
                }

                const adLength = Number(picked.creative.duration) || 0;
                if (adLength > config.maxDuration) {
                    finish({
                        code: AD_ERROR.TOO_LONG,
                        message: `Ad is ${Math.round(adLength)}s, limit is ${config.maxDuration}s`,
                    });
                    return;
                }

                const tracker = new VASTTracker(client, picked.ad, picked.creative, null, startMuted);
                trackerRef.current = tracker;

                tracker.on('firstQuartile', () => report('first_quartile'));
                tracker.on('midpoint', () => report('midpoint'));
                tracker.on('thirdQuartile', () => report('third_quartile'));
                tracker.on('clickthrough', (target: string) => {
                    if (target) window.open(target, '_blank', 'noopener,noreferrer');
                });

                // Skip rules from the admin panel
                if (config.skipMode === 'always') {
                    setSkipDelay(config.skipAfter);
                } else if (config.skipMode === 'provider' && picked.creative.skipDelay != null) {
                    setSkipDelay(Number(picked.creative.skipDelay));
                }

                if (picked.creative.videoClickThroughURLTemplate?.url) {
                    setClickUrl(picked.creative.videoClickThroughURLTemplate.url);
                }

                setDuration(adLength);
                setMediaUrl(picked.mediaUrl);
            } catch (err: any) {
                if (cancelled) return;
                const message = String(err?.message || 'VAST request failed');
                // vast-client aborts the request when the timeout hits, which surfaces as an AbortError
                const timedOut = err?.name === 'AbortError' || /timed out|timeout|abort|408/i.test(message);
                finish({ code: timedOut ? AD_ERROR.REQUEST_TIMEOUT : AD_ERROR.NO_ADS, message });
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    // 2. Play the creative. If it never starts, give up and let the stream through.
    useEffect(() => {
        const video = videoRef.current;
        if (!mediaUrl || !video) return;

        let impressed = false;

        const startTimer = setTimeout(() => {
            if (!impressed) finish({ code: AD_ERROR.MEDIA_TIMEOUT, message: 'Ad video did not start in time' });
        }, config.loadTimeout * 1000);

        const onPlaying = () => {
            if (impressed) return;
            impressed = true;
            clearTimeout(startTimer);
            setStarted(true);
            trackerRef.current?.trackImpression();
            report('impression');
            if (placement === 'preroll') markPrerollShown();
        };

        const onTimeUpdate = () => {
            trackerRef.current?.setProgress(video.currentTime);
            setTime(video.currentTime);
            if (Number.isFinite(video.duration) && video.duration > 0) setDuration(video.duration);
        };

        const onEnded = () => {
            trackerRef.current?.complete();
            report('complete');
            finish();
        };

        const onError = () => finish({ code: AD_ERROR.PLAYBACK_FAILED, message: 'Ad video failed to play' });

        // An ad that stalls mid-way should not hold the viewer hostage either
        let lastTime = -1;
        let stalledFor = 0;
        const stallWatch = setInterval(() => {
            if (video.paused || video.ended) return;
            if (video.currentTime === lastTime) {
                stalledFor += 1;
                if (stalledFor >= 10) finish({ code: AD_ERROR.PLAYBACK_FAILED, message: 'Ad video stalled' });
            } else {
                stalledFor = 0;
                lastTime = video.currentTime;
            }
        }, 1000);

        video.addEventListener('playing', onPlaying);
        video.addEventListener('timeupdate', onTimeUpdate);
        video.addEventListener('ended', onEnded);
        video.addEventListener('error', onError);

        video.muted = startMuted;
        video.src = mediaUrl;
        video.play().catch(() => {
            // Autoplay with sound was refused: retry muted, as the main player does
            video.muted = true;
            setMuted(true);
            video.play().catch(() => finish({ code: AD_ERROR.PLAYBACK_FAILED, message: 'Autoplay blocked' }));
        });

        return () => {
            clearTimeout(startTimer);
            clearInterval(stallWatch);
            video.removeEventListener('playing', onPlaying);
            video.removeEventListener('timeupdate', onTimeUpdate);
            video.removeEventListener('ended', onEnded);
            video.removeEventListener('error', onError);
        };
    }, [mediaUrl]);

    const skipIn = skipDelay === null ? null : Math.max(0, Math.ceil(skipDelay - time));
    const canSkip = skipIn === 0;
    const remaining = duration > 0 ? duration - time : null;
    const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

    const handleSkip = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!canSkip) return;
        trackerRef.current?.skip();
        report('skip');
        finish();
    };

    // The ad keeps playing while the advertiser's page opens in another tab
    const handleClick = () => {
        if (!clickUrl || !started) return;
        trackerRef.current?.click();
        report('click');
    };

    const toggleMute = (e: React.MouseEvent) => {
        e.stopPropagation();
        const video = videoRef.current;
        if (!video) return;
        video.muted = !muted;
        setMuted(!muted);
        trackerRef.current?.setMuted(!muted);
    };

    return (
        <div
            ref={containerRef}
            className="absolute inset-0 z-40 bg-black"
            onContextMenu={(e) => e.preventDefault()}
        >
            <video
                ref={videoRef}
                className={`w-full h-full object-contain ${clickUrl ? 'cursor-pointer' : ''}`}
                playsInline
                muted={muted}
                onClick={handleClick}
                onPlay={() => !finishedRef.current && trackerRef.current?.setPaused(false)}
                onPause={() => !finishedRef.current && trackerRef.current?.setPaused(true)}
            />

            {!started && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none">
                    <div className="w-10 h-10 rounded-full border-4 border-white/20 border-t-[#A855F7] animate-spin" />
                    <p className="text-white/80 text-xs font-semibold tracking-wide">Loading ad…</p>
                </div>
            )}

            {started && (
                <>
                    {/* Ad label + time left */}
                    <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/20 pointer-events-none">
                        <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#FBBF24]">Ad</span>
                        {remaining !== null && (
                            <span className="text-[10px] sm:text-[11px] font-semibold text-white tabular-nums">
                                {formatTime(remaining)}
                            </span>
                        )}
                    </div>

                    {/* Learn more */}
                    {clickUrl && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleClick();
                            }}
                            className="absolute top-3 right-3 sm:top-4 sm:right-4 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 hover:bg-black/80 backdrop-blur-md border border-white/20 text-white text-xs font-bold transition"
                        >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Learn more</span>
                        </button>
                    )}

                    {/* Mute / unmute */}
                    <button
                        type="button"
                        onClick={toggleMute}
                        className="absolute bottom-4 left-3 sm:left-4 p-2 rounded-full bg-black/65 hover:bg-black/80 backdrop-blur-md border border-white/20 text-white transition"
                        aria-label={muted ? 'Unmute ad' : 'Mute ad'}
                    >
                        {muted ? <VolumeX className="w-4 h-4 text-[#EF4444]" /> : <Volume2 className="w-4 h-4 text-[#C084FC]" />}
                    </button>

                    {/* Skip */}
                    {skipIn !== null && (
                        <button
                            type="button"
                            onClick={handleSkip}
                            disabled={!canSkip}
                            className={`absolute bottom-4 right-3 sm:right-4 px-4 py-2 rounded-lg text-xs font-bold border transition ${
                                canSkip
                                    ? 'bg-white text-black border-white hover:bg-white/90'
                                    : 'bg-black/70 text-white/80 border-white/30 cursor-default'
                            }`}
                        >
                            {canSkip ? 'Skip Ad ▸' : `Skip in ${skipIn}`}
                        </button>
                    )}

                    {/* Progress */}
                    <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15 pointer-events-none">
                        <div className="h-full bg-[#FBBF24]" style={{ width: `${progress}%` }} />
                    </div>
                </>
            )}
        </div>
    );
}
