import React, { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import Hls from 'hls.js';
import {
    Play,
    Pause,
    Volume2,
    VolumeX,
    Maximize,
    Minimize,
    RefreshCw,
    PictureInPicture,
    Radio,
    Film,
    Users,
    Calendar,
    Clock,
    Bell,
    Check,
} from 'lucide-react';
import AdPlayer from '@/Components/AdPlayer';
import { AdConfig, AdPlacement, adsNotBackedOff, prerollAllowed } from '@/lib/ads';

interface VideoPlayerProps {
    qualities: {
        '1080p': string;
        '720p': string;
        '480p': string;
        '360p': string;
    };
    isLive?: boolean;
    // Stream was created but has not started broadcasting yet (not an ended stream)
    isPending?: boolean;
    // Called once when a pending stream starts playing live HLS (used to auto go-live for the owner)
    onLiveDetected?: () => void;
    isScheduled?: boolean;
    scheduledFor?: string | null;
    thumbnailUrl?: string | null;
    channelName?: string;
    // How many people are waiting for the broadcast to start (shown on the waiting screens)
    waitingCount?: number;
    onStreamError?: (err: string) => void;
    // Video ad (VAST) rules from the admin panel; null/undefined = no ads
    ads?: AdConfig | null;
    // VOD only: reports the playback position (seconds) as the video plays
    onTimeUpdate?: (seconds: number) => void;
    // VOD only: jump to a position. Bump `nonce` to seek to the same time again.
    seekRequest?: { time: number; nonce: number } | null;
    /** Start with the sound off (embedded players) */
    startMuted?: boolean;
}

type QualityKey = '1080p' | '720p' | '480p' | '360p';

export default function VideoPlayer({
    qualities,
    isLive = true,
    isPending = false,
    onLiveDetected,
    isScheduled = false,
    scheduledFor = null,
    thumbnailUrl = null,
    channelName = 'Streamer',
    waitingCount,
    ads = null,
    onTimeUpdate,
    seekRequest = null,
    startMuted = false,
}: VideoPlayerProps) {
    const videoRef = useRef<HTMLVideoElement | null>(null);

    const waitingLabel = waitingCount !== undefined && waitingCount > 0 && (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-[#D8B4FE] text-[11px] sm:text-xs font-bold tabular-nums">
            <Users className="w-3.5 h-3.5" />
            {waitingCount.toLocaleString()} {waitingCount === 1 ? 'person' : 'people'} waiting
        </span>
    );

    const onTimeUpdateRef = useRef(onTimeUpdate);
    onTimeUpdateRef.current = onTimeUpdate;

    // Seek when the page asks (chapter click etc.)
    useEffect(() => {
        const video = videoRef.current;
        if (!video || !seekRequest) return;
        const target = Math.max(0, seekRequest.time);
        const doSeek = () => {
            video.currentTime = target;
            video.play().catch(() => {});
        };
        // Metadata may not be loaded yet right after the page opens
        if (video.readyState >= 1) {
            doSeek();
        } else {
            video.addEventListener('loadedmetadata', doSeek, { once: true });
            return () => video.removeEventListener('loadedmetadata', doSeek);
        }
    }, [seekRequest]);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const hlsRef = useRef<Hls | null>(null);

    // Only the 1080p (HD) feed is published for now, so there is nothing to switch
    const selectedQuality: QualityKey = '1080p';
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(startMuted);
    const [volume, setVolume] = useState(1);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showControls, setShowControls] = useState(true);
    const [reminderSet, setReminderSet] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [playbackError, setPlaybackError] = useState<string | null>(null);
    // True while hls.js is actually playing a live playlist (independent of the DB flag)
    const [hlsLive, setHlsLive] = useState(false);
    // True while playback has stalled and the player is waiting for more data
    const [isBuffering, setIsBuffering] = useState(false);
    // True when the browser blocked autoplay with sound and we started muted instead
    const [autoMuted, setAutoMuted] = useState(false);

    // Live countdown timer for scheduled premiere
    const [timeLeft, setTimeLeft] = useState<{ hours: number; minutes: number; seconds: number; isPassed: boolean } | null>(null);

    useEffect(() => {
        if (!isScheduled || !scheduledFor || isLive) return;

        let hasReloaded = false;

        const updateCountdown = () => {
            const diff = new Date(scheduledFor).getTime() - Date.now();
            if (diff <= 0) {
                setTimeLeft({ hours: 0, minutes: 0, seconds: 0, isPassed: true });
                if (!hasReloaded) {
                    hasReloaded = true;
                    // Trigger refresh to switch from scheduled premiere to live stream mode
                    setTimeout(() => {
                        router.reload();
                    }, 1200);
                }
            } else {
                const hours = Math.floor(diff / (1000 * 60 * 60));
                const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                const seconds = Math.floor((diff % (1000 * 60)) / 1000);
                setTimeLeft({ hours, minutes, seconds, isPassed: false });
            }
        };

        updateCountdown();
        const interval = setInterval(updateCountdown, 1000);
        return () => clearInterval(interval);
    }, [isScheduled, scheduledFor, isLive]);

    // OBS is publishing (live HLS is playing) but the stream is still marked "pending" -> go live
    useEffect(() => {
        if (hlsLive && isPending && onLiveDetected) {
            onLiveDetected();
        }
    }, [hlsLive, isPending]);

    // Browsers block autoplay with sound until the user interacts with the page.
    // If we had to start muted, unmute (full volume) on the first click / key press / tap.
    // Set for the rest of the current event so the same click does not also pause / re-mute
    const justUnmutedRef = useRef(false);

    const unmuteFromAutoplay = () => {
        const video = videoRef.current;
        if (video) {
            video.muted = false;
            video.volume = 1;
        }
        justUnmutedRef.current = true;
        setTimeout(() => {
            justUnmutedRef.current = false;
        }, 0);
        setVolume(1);
        setIsMuted(false);
        setAutoMuted(false);
    };

    useEffect(() => {
        if (!autoMuted) return;

        const onFirstInteraction = () => unmuteFromAutoplay();
        const events: Array<keyof DocumentEventMap> = ['click', 'keydown'];
        events.forEach((e) => document.addEventListener(e, onFirstInteraction, { once: true, capture: true }));

        return () => {
            events.forEach((e) => document.removeEventListener(e, onFirstInteraction, { capture: true } as EventListenerOptions));
        };
    }, [autoMuted]);

    // Show a buffering spinner whenever playback stalls waiting for data
    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const show = () => setIsBuffering(true);
        const hide = () => setIsBuffering(false);

        // Browser events: stalled for data / seeking -> show; data available again -> hide
        video.addEventListener('waiting', show);
        video.addEventListener('seeking', show);
        video.addEventListener('playing', hide);
        video.addEventListener('canplay', hide);
        video.addEventListener('seeked', hide);
        video.addEventListener('pause', hide);
        video.addEventListener('ended', hide);
        video.addEventListener('emptied', hide);

        // Watchdog: live HLS can freeze without a reliable "waiting" event, so also treat
        // a playing video whose clock has not advanced for ~1s as buffering.
        let lastTime = video.currentTime;
        let stalledTicks = 0;
        const watchdog = setInterval(() => {
            if (video.paused || video.ended || (!video.currentSrc && !video.srcObject)) {
                stalledTicks = 0;
                lastTime = video.currentTime;
                return;
            }
            if (video.currentTime === lastTime) {
                stalledTicks += 1;
                if (stalledTicks >= 2) show();
            } else {
                stalledTicks = 0;
                lastTime = video.currentTime;
                hide();
            }
        }, 500);

        return () => {
            clearInterval(watchdog);
            video.removeEventListener('waiting', show);
            video.removeEventListener('seeking', show);
            video.removeEventListener('playing', hide);
            video.removeEventListener('canplay', hide);
            video.removeEventListener('seeked', hide);
            video.removeEventListener('pause', hide);
            video.removeEventListener('ended', hide);
            video.removeEventListener('emptied', hide);
        };
    }, []);

    const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const triedFallbackRef = useRef(false);
    const networkRetriesRef = useRef(0);
    const mediaRetriesRef = useRef(0);
    const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const currentUrl = qualities[selectedQuality] || '';

    // ---- Video ads (VAST) -------------------------------------------------------------------
    // Latest props/state for code that runs inside long-lived callbacks (hls.js events, timers)
    const adsRef = useRef<AdConfig | null>(ads ?? null);
    adsRef.current = ads ?? null;
    const liveishRef = useRef(isLive || isPending);
    liveishRef.current = isLive || isPending;
    const hlsLiveRef = useRef(hlsLive);
    hlsLiveRef.current = hlsLive;

    const [activeAd, setActiveAd] = useState<AdPlacement | null>(null);
    const adActiveRef = useRef(false);
    const prerollTriedRef = useRef(false);
    const midrollCountRef = useRef(0);
    const watchedSecondsRef = useRef(0);

    const beginAd = (placement: AdPlacement) => {
        adActiveRef.current = true;
        videoRef.current?.pause();
        setActiveAd(placement);
    };

    // Start (or resume) the live video. After an ad, jump back to the live edge instead of
    // resuming from where the video was paused, which would be minutes behind.
    const playContent = (jumpToLiveEdge: boolean) => {
        const video = videoRef.current;
        if (!video) return;

        if (jumpToLiveEdge) {
            const livePosition = hlsRef.current?.liveSyncPosition;
            if (livePosition && Number.isFinite(livePosition)) {
                video.currentTime = livePosition;
            } else if (video.seekable && video.seekable.length > 0) {
                video.currentTime = video.seekable.end(video.seekable.length - 1);
            }
        }

        video.play().then(() => setIsPlaying(true)).catch(() => {
            video.muted = true;
            setIsMuted(true);
            setAutoMuted(true);
            video.play().then(() => setIsPlaying(true)).catch(() => {});
        });
    };

    // The live feed is ready: play the pre-roll first if the admin enabled one for this viewer
    const startContent = () => {
        const preroll = adsRef.current?.preroll;
        if (preroll && liveishRef.current && !prerollTriedRef.current && !adActiveRef.current) {
            prerollTriedRef.current = true;
            if (prerollAllowed(preroll.cooldownMinutes)) {
                beginAd('preroll');
                return;
            }
        }
        if (adActiveRef.current) return;
        playContent(false);
    };

    const handleAdFinished = () => {
        adActiveRef.current = false;
        watchedSecondsRef.current = 0;
        setActiveAd(null);
        playContent(true);
    };

    // Navigating to another stream reuses this component: give the new stream its own pre-roll and mid-roll quota
    useEffect(() => {
        prerollTriedRef.current = false;
        midrollCountRef.current = 0;
        watchedSecondsRef.current = 0;
    }, [ads?.streamId]);

    // Mid-roll: count seconds of actual live playback and break for an ad every N minutes
    const hasMidroll = Boolean(ads?.midroll);
    useEffect(() => {
        if (!hasMidroll) return;

        const timer = setInterval(() => {
            const video = videoRef.current;
            const midroll = adsRef.current?.midroll;
            if (!video || !midroll || adActiveRef.current || video.paused || !hlsLiveRef.current) return;

            watchedSecondsRef.current += 1;
            if (
                watchedSecondsRef.current >= midroll.intervalMinutes * 60 &&
                midrollCountRef.current < midroll.maxPerView &&
                adsNotBackedOff()
            ) {
                watchedSecondsRef.current = 0;
                midrollCountRef.current += 1;
                beginAd('midroll');
            }
        }, 1000);

        return () => clearInterval(timer);
    }, [hasMidroll]);

    // When a live stream is not reachable yet, silently try again every 5s
    const scheduleAutoRetry = (url: string) => {
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
        retryTimerRef.current = setTimeout(() => loadStream(url), 5000);
    };

    const loadStream = (url: string) => {
        const video = videoRef.current;
        if (!video) return;

        if (retryTimerRef.current) {
            clearTimeout(retryTimerRef.current);
            retryTimerRef.current = null;
        }
        networkRetriesRef.current = 0;
        mediaRetriesRef.current = 0;

        if (!url || url.trim() === '') {
            setIsLoading(false);
            setPlaybackError(isLive ? 'Streaming Not Started Yet' : 'Video Not Available');
            return;
        }

        setIsLoading(true);
        setPlaybackError(null);
        setHlsLive(false);

        const previousTime = video.currentTime;

        if (hlsRef.current) {
            hlsRef.current.destroy();
            hlsRef.current = null;
        }

        // Recorded broadcasts (VOD) are plain MP4 files: use the browser's native player, not hls.js
        if (/\.mp4($|\?)/i.test(url)) {
            video.onloadedmetadata = () => {
                setIsLoading(false);
                setPlaybackError(null);
                if (previousTime > 0) {
                    video.currentTime = previousTime;
                }
                video.muted = isMuted;
                video.volume = volume;
                video.play().then(() => setIsPlaying(true)).catch(() => {
                    video.muted = true;
                    setIsMuted(true);
                    setAutoMuted(true);
                    video.play().then(() => setIsPlaying(true)).catch(() => {});
                });
            };
            video.onerror = () => {
                setIsLoading(false);
                setPlaybackError('Video Not Available');
            };
            video.src = url;
            video.load();
            return;
        }

        if (Hls.isSupported()) {
            const hls = new Hls({
                enableWorker: true,
                lowLatencyMode: false,
                backBufferLength: 30,
                maxBufferLength: 15,
                maxMaxBufferLength: 30,
                liveSyncDurationCount: 3,
                liveMaxLatencyDurationCount: 6,
                liveDurationInfinity: true,
                highBufferWatchdogPeriod: 2,
                manifestLoadingTimeOut: 10000,
                manifestLoadingMaxRetry: 4,
                levelLoadingTimeOut: 10000,
                levelLoadingMaxRetry: 4,
                fragLoadingTimeOut: 15000,
                fragLoadingMaxRetry: 4,
            });

            hlsRef.current = hls;
            hls.loadSource(url);
            hls.attachMedia(video);

            hls.on(Hls.Events.MANIFEST_PARSED, () => {
                setIsLoading(false);
                setPlaybackError(null);
                if (previousTime > 0 && !isLive) {
                    video.currentTime = previousTime;
                }
                video.muted = isMuted;
                video.volume = volume;
                startContent();
            });

            hls.on(Hls.Events.LEVEL_LOADED, (_, d) => {
                setHlsLive(Boolean(d.details.live));
            });

            hls.on(Hls.Events.FRAG_LOADED, () => {
                // Healthy playback: reset the recovery counters
                networkRetriesRef.current = 0;
                mediaRetriesRef.current = 0;
            });

            hls.on(Hls.Events.ERROR, (_, data) => {
                if (data.fatal) {
                    setHlsLive(false);
                    switch (data.type) {
                        case Hls.ErrorTypes.NETWORK_ERROR: {
                            // 404/401 on the playlist means the stream is not live (or the
                            // publisher dropped). Otherwise retry a limited number of times
                            // with backoff instead of hammering the server in a loop.
                            const code = data.response?.code;
                            const isManifestFailure = data.details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR;
                            if (networkRetriesRef.current < 5 && !(isManifestFailure && (code === 404 || code === 401))) {
                                networkRetriesRef.current += 1;
                                const delay = Math.min(1000 * 2 ** (networkRetriesRef.current - 1), 8000);
                                console.warn(`HLS network error (${data.details}, HTTP ${code ?? 'n/a'}), retry ${networkRetriesRef.current}/5 in ${delay}ms`);
                                if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
                                retryTimerRef.current = setTimeout(() => hls.startLoad(), delay);
                                break;
                            }
                            hls.destroy();
                            setIsLoading(false);
                            setPlaybackError(isLive ? 'Streaming Not Started Yet' : 'Video Not Available');
                            if (isLive || isPending) scheduleAutoRetry(url);
                            break;
                        }
                        case Hls.ErrorTypes.MEDIA_ERROR:
                            if (mediaRetriesRef.current < 3) {
                                mediaRetriesRef.current += 1;
                                console.warn('HLS media error, attempting recovery...', data.details);
                                hls.recoverMediaError();
                            } else {
                                hls.destroy();
                                setIsLoading(false);
                                setPlaybackError(isLive ? 'Streaming Not Started Yet' : 'Video Not Available');
                                if (isLive || isPending) scheduleAutoRetry(url);
                            }
                            break;
                        default:
                            if (data.response?.code === 404 && url.includes('_1080') && !triedFallbackRef.current) {
                                triedFallbackRef.current = true;
                                const fallbackUrl = url.replace('_1080', '');
                                hls.destroy();
                                loadStream(fallbackUrl);
                                return;
                            }
                            setIsLoading(false);
                            hls.destroy();
                            if (isLive) {
                                setPlaybackError('Streaming Not Started Yet');
                            } else {
                                setPlaybackError('Video Not Available');
                            }
                            break;
                    }
                }
            });
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            // Native Safari HLS
            video.src = url;
            video.addEventListener('loadedmetadata', () => {
                setIsLoading(false);
                setPlaybackError(null);
                startContent();
            });
            video.addEventListener('error', () => {
                if (url.includes('_1080') && !triedFallbackRef.current) {
                    triedFallbackRef.current = true;
                    loadStream(url.replace('_1080', ''));
                    return;
                }
                setIsLoading(false);
                if (isLive) {
                    setPlaybackError('Streaming Not Started Yet');
                } else {
                    setPlaybackError('Video Not Available');
                }
            });
        } else {
            setIsLoading(false);
            setPlaybackError(isLive ? 'Streaming Not Started Yet' : 'Video Not Available');
        }
    };

    // Load stream on mount and when quality changes
    useEffect(() => {
        loadStream(currentUrl);

        return () => {
            if (retryTimerRef.current) {
                clearTimeout(retryTimerRef.current);
                retryTimerRef.current = null;
            }
            if (hlsRef.current) {
                hlsRef.current.destroy();
                hlsRef.current = null;
            }
        };
    }, [currentUrl]);

    // Play / Pause Toggle
    const togglePlay = () => {
        // The click that just unmuted the stream should not also pause it
        if (justUnmutedRef.current) return;
        const video = videoRef.current;
        if (!video) return;

        if (video.paused) {
            video.play().then(() => setIsPlaying(true)).catch(() => {});
        } else {
            video.pause();
            setIsPlaying(false);
        }
    };

    // Volume & Mute Toggle
    const toggleMute = () => {
        // The click that just unmuted the stream should not also re-mute it
        if (justUnmutedRef.current) return;
        const video = videoRef.current;
        if (!video) return;

        if (isMuted) {
            video.muted = false;
            setIsMuted(false);
            video.volume = volume > 0 ? volume : 1;
        } else {
            video.muted = true;
            setIsMuted(true);
        }
    };

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newVol = parseFloat(e.target.value);
        setVolume(newVol);
        const video = videoRef.current;
        if (video) {
            video.volume = newVol;
            if (newVol === 0) {
                setIsMuted(true);
                video.muted = true;
            } else {
                setIsMuted(false);
                video.muted = false;
            }
        }
    };

    // Toggle Fullscreen
    const toggleFullscreen = () => {
        const container = containerRef.current;
        if (!container) return;

        if (!document.fullscreenElement) {
            container.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
        } else {
            document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
        }
    };

    // Toggle Picture-in-Picture
    const togglePiP = async () => {
        const video = videoRef.current;
        if (!video) return;

        if (document.pictureInPictureElement) {
            await document.exitPictureInPicture();
        } else if (document.pictureInPictureEnabled) {
            await video.requestPictureInPicture();
        }
    };

    // Auto-hide controls when mouse is inactive
    const handleMouseMove = () => {
        setShowControls(true);
        if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
        controlsTimeoutRef.current = setTimeout(() => {
            if (isPlaying) {
                setShowControls(false);
            }
        }, 3500);
    };

    return (
        <div
            ref={containerRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => isPlaying && setShowControls(false)}
            onContextMenu={(e) => e.preventDefault()}
            className={`relative w-full ${
                isScheduled && !isLive
                    ? 'min-h-[350px] sm:min-h-0 sm:aspect-video'
                    : 'aspect-video'
            } bg-[#0D0714] rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl select-none group border border-white/5`}
        >
            {/* The Video playback element */}
            <video
                ref={videoRef}
                className="w-full h-full object-contain cursor-pointer"
                onClick={togglePlay}
                onContextMenu={(e) => e.preventDefault()}
                controlsList="nodownload"
                playsInline
                muted={isMuted}
                onTimeUpdate={(e) => onTimeUpdateRef.current?.(e.currentTarget.currentTime)}
                onSeeked={(e) => onTimeUpdateRef.current?.(e.currentTarget.currentTime)}
            />

            {/* Loading Indicator */}
            {isLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm z-20">
                    <div className="w-12 h-12 rounded-full border-4 border-[#EDE3FF] border-t-[#7C3AED] animate-spin mb-3" />
                    <p className="text-white text-xs font-semibold tracking-wide">Connecting to stream...</p>
                </div>
            )}

            {/* Autoplay was blocked with sound: tell the viewer how to unmute */}
            {autoMuted && isMuted && !playbackError && !isLoading && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        unmuteFromAutoplay();
                    }}
                    className="absolute top-3 right-3 sm:top-4 sm:right-4 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 hover:bg-black/80 backdrop-blur-md border border-white/20 text-white text-xs font-bold shadow-lg transition"
                >
                    <VolumeX className="w-4 h-4 text-[#EF4444]" />
                    <span>Click to unmute</span>
                </button>
            )}

            {/* Buffering Indicator (playback stalled waiting for data) */}
            {isBuffering && !isLoading && !playbackError && (
                <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
                    <div className="flex flex-col items-center gap-2 px-5 py-4 rounded-2xl bg-black/55 backdrop-blur-sm shadow-xl">
                        <div className="w-10 h-10 rounded-full border-4 border-white/25 border-t-[#A855F7] animate-spin" />
                        <span className="text-white text-[11px] font-semibold tracking-wide">Buffering...</span>
                    </div>
                </div>
            )}

            {/* Offline, Scheduled, or Error Banner (NO fallback video, responsive and non-overlapping) */}
            {(playbackError || (isScheduled && !isLive)) && !isLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-t from-[#0A0512] via-[#0E0719] to-[#120A20] z-20 text-center px-3 py-3 sm:px-6 sm:py-6 overflow-hidden">
                    {thumbnailUrl && isScheduled && !isLive && (
                        <img
                            src={thumbnailUrl}
                            alt="Stream preview"
                            className="absolute inset-0 w-full h-full object-cover opacity-20 filter blur-sm pointer-events-none"
                        />
                    )}
                    {isPending && !isLive && !isScheduled ? (
                        <div className="flex flex-col items-center max-w-sm sm:max-w-md">
                            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center mb-2.5 sm:mb-4 text-[#A855F7] shadow-lg shadow-purple-500/10 shrink-0">
                                <Radio className="w-6 h-6 sm:w-8 sm:h-8 animate-pulse text-[#C084FC]" />
                            </div>
                            <h3 className="text-white font-extrabold text-base sm:text-xl mb-1">Waiting for Broadcast</h3>
                            <p className="text-[#9B91A7] text-[11px] sm:text-xs mb-2 leading-relaxed">
                                <span className="font-bold text-white">{channelName}</span> created this stream. It goes LIVE automatically when OBS starts streaming to your channel.
                            </p>
                            {waitingLabel}
                        </div>
                    ) : isScheduled && !isLive ? (
                        <div className="relative z-10 flex flex-col items-center max-w-sm sm:max-w-md space-y-2 sm:space-y-3.5 my-auto">
                            <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-2xl sm:rounded-3xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center text-[#C084FC] shadow-lg shadow-purple-500/20 shrink-0">
                                <Calendar className="w-5 h-5 sm:w-7 sm:h-7" />
                            </div>
                            <div className="space-y-0.5 sm:space-y-1">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-[#EDE3FF] text-[#7C3AED] text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider">
                                    <Clock className="w-3.5 h-3.5" />
                                    Upcoming Broadcast
                                </span>
                                <h3 className="text-white font-black text-base sm:text-2xl pt-0.5 sm:pt-1">
                                    Live Stream Scheduled
                                </h3>
                                <p className="text-xs sm:text-sm text-[#D8B4FE] font-bold">
                                    {scheduledFor ? new Date(scheduledFor).toLocaleString(undefined, {
                                        weekday: 'short',
                                        month: 'short',
                                        day: 'numeric',
                                        year: 'numeric',
                                        hour: 'numeric',
                                        minute: '2-digit',
                                    }) : 'Coming Soon'}
                                </p>
                                <p className="text-[#9B91A7] text-[10px] sm:text-xs leading-relaxed max-w-xs sm:max-w-sm">
                                    <span className="font-bold text-white">{channelName}</span> has scheduled this stream.
                                    <span className="hidden sm:inline"> Pre-stream chat room is open on the right!</span>
                                </p>
                            </div>

                            {/* Live Countdown Timer */}
                            {timeLeft && !timeLeft.isPassed ? (
                                <div className="flex items-center justify-center gap-1.5 sm:gap-2 py-0.5 sm:py-1">
                                    <div className="flex flex-col items-center bg-[#1F1338]/90 px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-xl sm:rounded-2xl border border-[#7C3AED]/40 min-w-[44px] sm:min-w-[52px] shadow-md">
                                        <span className="font-mono text-sm sm:text-base font-black text-white">{String(timeLeft.hours).padStart(2, '0')}</span>
                                        <span className="text-[8px] sm:text-[9px] uppercase tracking-wider text-[#C084FC] font-extrabold">Hours</span>
                                    </div>
                                    <span className="text-sm sm:text-base font-black text-[#7C3AED]">:</span>
                                    <div className="flex flex-col items-center bg-[#1F1338]/90 px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-xl sm:rounded-2xl border border-[#7C3AED]/40 min-w-[44px] sm:min-w-[52px] shadow-md">
                                        <span className="font-mono text-sm sm:text-base font-black text-white">{String(timeLeft.minutes).padStart(2, '0')}</span>
                                        <span className="text-[8px] sm:text-[9px] uppercase tracking-wider text-[#C084FC] font-extrabold">Mins</span>
                                    </div>
                                    <span className="text-sm sm:text-base font-black text-[#7C3AED]">:</span>
                                    <div className="flex flex-col items-center bg-[#1F1338]/90 px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-xl sm:rounded-2xl border border-[#7C3AED]/40 min-w-[44px] sm:min-w-[52px] shadow-md">
                                        <span className="font-mono text-sm sm:text-base font-black text-white">{String(timeLeft.seconds).padStart(2, '0')}</span>
                                        <span className="text-[8px] sm:text-[9px] uppercase tracking-wider text-[#C084FC] font-extrabold">Secs</span>
                                    </div>
                                </div>
                            ) : timeLeft?.isPassed ? (
                                <div className="px-3.5 py-1 sm:px-4 sm:py-1.5 rounded-full bg-[#16A34A]/20 border border-[#16A34A]/40 text-[#4ADE80] text-[11px] sm:text-xs font-bold animate-pulse">
                                    🔴 Scheduled time reached! Switching to LIVE broadcast...
                                </div>
                            ) : null}

                            {waitingLabel}

                            <button
                                onClick={() => setReminderSet(!reminderSet)}
                                className={`flex items-center gap-1.5 sm:gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-full text-[11px] sm:text-xs font-bold transition shadow-lg ${
                                    reminderSet
                                        ? 'bg-[#16A34A] text-white shadow-green-500/25'
                                        : 'bg-gradient-primary text-white shadow-[#7C3AED]/30 hover:opacity-95 hover:scale-105'
                                }`}
                            >
                                {reminderSet ? <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                                <span>{reminderSet ? 'Reminder Set!' : 'Notify Me (Set Reminder)'}</span>
                            </button>
                        </div>
                    ) : isLive ? (
                        <div className="flex flex-col items-center max-w-sm sm:max-w-md">
                            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center mb-2.5 sm:mb-4 text-[#A855F7] shadow-lg shadow-purple-500/10 shrink-0">
                                <Radio className="w-6 h-6 sm:w-8 sm:h-8 animate-pulse text-[#C084FC]" />
                            </div>
                            <h3 className="text-white font-extrabold text-base sm:text-xl mb-1">Streaming Not Started Yet</h3>
                            <p className="text-[#9B91A7] text-[11px] sm:text-xs mb-3 sm:mb-4 leading-relaxed line-clamp-2 sm:line-clamp-none">
                                <span className="font-bold text-white">{channelName}</span> is not currently broadcasting live. Video will start automatically when live ingest begins.
                            </p>
                            <button
                                onClick={() => loadStream(currentUrl)}
                                className="flex items-center gap-1.5 px-4 py-1.5 sm:px-5 sm:py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shadow-lg shadow-purple-500/25 transition hover:scale-105"
                            >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>Retry Connection</span>
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center max-w-sm sm:max-w-md">
                            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center mb-2.5 sm:mb-4 text-[#A855F7] shadow-lg shadow-purple-500/10 shrink-0">
                                <Film className="w-6 h-6 sm:w-8 sm:h-8 text-[#C084FC]" />
                            </div>
                            <h3 className="text-white font-extrabold text-base sm:text-xl mb-1">Video Not Available</h3>
                            <p className="text-[#9B91A7] text-[11px] sm:text-xs max-w-md mb-2 leading-relaxed">
                                This stream has ended and the broadcast was not stored or is no longer available.
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* LIVE badge (top-left): theme-colored text with a blinking filled dot */}
            {(isLive || hlsLive) && !playbackError && !isLoading && (
                <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-30 flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-[#7C3AED]/50 shadow-lg pointer-events-none">
                    <span className="live-dot-blink inline-flex w-2.5 h-2.5 rounded-full bg-[#7C3AED]" />
                    <span className="text-[#C084FC] text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider">
                        LIVE
                    </span>
                </div>
            )}

            {/* Pre-roll / mid-roll ad: covers the player, always hands control back when it ends */}
            {activeAd && ads && (activeAd === 'preroll' ? ads.preroll : ads.midroll) && (
                <AdPlayer
                    key={`${activeAd}-${midrollCountRef.current}`}
                    placement={activeAd}
                    vastUrl={(activeAd === 'preroll' ? ads.preroll : ads.midroll)!.url}
                    config={ads}
                    startMuted={isMuted}
                    onFinish={handleAdFinished}
                />
            )}

            {/* Video Controls Bar Overlay */}
            {!playbackError && (
                <div
                    className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3 sm:p-4 z-30 transition-opacity duration-300 ${
                        showControls || !isPlaying ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                    }`}
                >
                    <div className="flex items-center justify-between gap-2">
                        {/* Left Controls: Play/Pause, Volume, Live Badge */}
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                            {/* Play/Pause */}
                            <button
                                onClick={togglePlay}
                                className="p-2 sm:p-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] active:scale-95 shadow-md shadow-[#7C3AED]/40 ring-1 ring-white/20 transition text-white shrink-0"
                                aria-label={isPlaying ? 'Pause' : 'Play'}
                            >
                                {isPlaying ? <Pause className="w-4 h-4 sm:w-5 sm:h-5 fill-white" /> : <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-white ml-0.5" />}
                            </button>

                            {/* Volume & Mute with Purple Accent Sound Bar */}
                            <div className="flex items-center gap-1.5 sm:gap-2 group/volume shrink-0">
                                <button
                                    onClick={toggleMute}
                                    className="p-1.5 sm:p-2 rounded-lg hover:bg-white/20 transition text-white"
                                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                                >
                                    {isMuted || volume === 0 ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-[#EF4444]" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#C084FC]" />}
                                </button>

                                <input
                                    type="range"
                                    min="0"
                                    max="1"
                                    step="0.05"
                                    value={isMuted ? 0 : volume}
                                    onChange={handleVolumeChange}
                                    style={{
                                        background: `linear-gradient(to right, #C084FC 0%, #7C3AED ${(isMuted ? 0 : volume) * 100}%, rgba(255,255,255,0.2) ${(isMuted ? 0 : volume) * 100}%, rgba(255,255,255,0.2) 100%)`
                                    }}
                                    className="w-14 sm:w-20 h-1.5 rounded-lg appearance-none cursor-pointer accent-[#7C3AED] focus:outline-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#7C3AED] [&::-webkit-slider-thumb]:shadow-md hover:[&::-webkit-slider-thumb]:scale-125 [&::-webkit-slider-thumb]:transition-transform [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#7C3AED]"
                                />
                            </div>
                        </div>

                    {/* Right Controls: Quality Selector, PiP, Fullscreen */}
                    <div className="flex items-center gap-2 relative">
                        {/* Quality: only 1080p is published, so just show an HD tag */}
                        <span
                            className="px-2 py-1 rounded-md bg-[#7C3AED] text-white text-[10px] sm:text-[11px] font-extrabold tracking-wider shadow"
                            title="1080p"
                        >
                            HD
                        </span>

                        {/* PiP */}
                        {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
                            <button
                                onClick={togglePiP}
                                className="p-2 rounded-lg hover:bg-white/20 transition text-white"
                                title="Picture in Picture"
                            >
                                <PictureInPicture className="w-4 h-4" />
                            </button>
                        )}

                        {/* Fullscreen */}
                        <button
                            onClick={toggleFullscreen}
                            className="p-2 rounded-lg hover:bg-white/20 transition text-white"
                            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                        >
                            {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                        </button>
                    </div>
                </div>
            </div>
            )}
        </div>
    );
}
