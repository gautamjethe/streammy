import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
    Play,
    Pause,
    Volume2,
    VolumeX,
    Maximize,
    Minimize,
    Settings,
    RefreshCw,
    AlertCircle,
    PictureInPicture,
} from 'lucide-react';

interface VideoPlayerProps {
    qualities: {
        '1080p': string;
        '720p': string;
        '480p': string;
        '360p': string;
    };
    demoStreamUrl?: string;
    isLive?: boolean;
    channelName?: string;
    onStreamError?: (err: string) => void;
}

type QualityKey = '1080p' | '720p' | '480p' | '360p';

export default function VideoPlayer({
    qualities,
    demoStreamUrl = 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    isLive = true,
    channelName = 'Streamer',
}: VideoPlayerProps) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const hlsRef = useRef<Hls | null>(null);

    const [selectedQuality, setSelectedQuality] = useState<QualityKey>('1080p');
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(true);
    const [volume, setVolume] = useState(0.8);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showControls, setShowControls] = useState(true);
    const [showQualityMenu, setShowQualityMenu] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [playbackError, setPlaybackError] = useState<string | null>(null);
    const [isUsingDemoFallback, setIsUsingDemoFallback] = useState(false);

    const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Current source URL according to selected quality
    const currentUrl = isUsingDemoFallback
        ? demoStreamUrl
        : (qualities[selectedQuality] || demoStreamUrl);

    const loadStream = (url: string) => {
        const video = videoRef.current;
        if (!video) return;

        setIsLoading(true);
        setPlaybackError(null);

        // Save current playback time for smooth switching
        const previousTime = video.currentTime;

        if (hlsRef.current) {
            hlsRef.current.destroy();
            hlsRef.current = null;
        }

        if (Hls.isSupported()) {
            const hls = new Hls({
                enableWorker: true,
                lowLatencyMode: true,
                backBufferLength: 60,
                maxBufferLength: 30,
                manifestLoadingTimeOut: 8000,
                manifestLoadingMaxRetry: 2,
            });

            hlsRef.current = hls;
            hls.loadSource(url);
            hls.attachMedia(video);

            hls.on(Hls.Events.MANIFEST_PARSED, () => {
                setIsLoading(false);
                if (previousTime > 0 && !isLive) {
                    video.currentTime = previousTime;
                }
                video.play().then(() => setIsPlaying(true)).catch(() => {
                    // Autoplay with sound might be blocked, mute and retry
                    video.muted = true;
                    setIsMuted(true);
                    video.play().then(() => setIsPlaying(true)).catch(() => {});
                });
            });

            hls.on(Hls.Events.ERROR, (_, data) => {
                if (data.fatal) {
                    switch (data.type) {
                        case Hls.ErrorTypes.NETWORK_ERROR:
                            console.warn('Network error loading stream, attempting fallback...');
                            if (!isUsingDemoFallback && demoStreamUrl) {
                                setIsUsingDemoFallback(true);
                                loadStream(demoStreamUrl);
                            } else {
                                setPlaybackError('Stream is offline or encountering network issues.');
                                setIsLoading(false);
                            }
                            break;
                        case Hls.ErrorTypes.MEDIA_ERROR:
                            console.warn('Media error encountered, recovering media...');
                            hls.recoverMediaError();
                            break;
                        default:
                            hls.destroy();
                            setPlaybackError('Stream playback error encountered.');
                            setIsLoading(false);
                            break;
                    }
                }
            });
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            // Native Safari HLS
            video.src = url;
            video.addEventListener('loadedmetadata', () => {
                setIsLoading(false);
                video.play().then(() => setIsPlaying(true)).catch(() => {});
            });
            video.addEventListener('error', () => {
                if (!isUsingDemoFallback && demoStreamUrl) {
                    setIsUsingDemoFallback(true);
                    loadStream(demoStreamUrl);
                } else {
                    setPlaybackError('Stream is currently offline.');
                    setIsLoading(false);
                }
            });
        } else {
            setPlaybackError('HLS playback is not supported in this browser.');
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadStream(currentUrl);

        return () => {
            if (hlsRef.current) {
                hlsRef.current.destroy();
                hlsRef.current = null;
            }
        };
    }, [selectedQuality, isUsingDemoFallback]);

    // Handle user quality switch
    const handleQualityChange = (quality: QualityKey) => {
        setSelectedQuality(quality);
        setShowQualityMenu(false);
    };

    // Toggle Play / Pause
    const togglePlay = () => {
        const video = videoRef.current;
        if (!video) return;

        if (video.paused) {
            video.play().then(() => setIsPlaying(true));
        } else {
            video.pause();
            setIsPlaying(false);
        }
    };

    // Toggle Mute
    const toggleMute = () => {
        const video = videoRef.current;
        if (!video) return;

        video.muted = !video.muted;
        setIsMuted(video.muted);
        if (!video.muted && volume === 0) {
            setVolume(0.8);
            video.volume = 0.8;
        }
    };

    // Volume Slider
    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const video = videoRef.current;
        const val = parseFloat(e.target.value);
        setVolume(val);
        if (video) {
            video.volume = val;
            video.muted = val === 0;
            setIsMuted(val === 0);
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
            if (isPlaying && !showQualityMenu) {
                setShowControls(false);
            }
        }, 3500);
    };

    return (
        <div
            ref={containerRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => isPlaying && !showQualityMenu && setShowControls(false)}
            className="relative w-full aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl select-none group"
        >
            {/* The Video playback element */}
            <video
                ref={videoRef}
                className="w-full h-full object-contain cursor-pointer"
                onClick={togglePlay}
                playsInline
                muted={isMuted}
            />

            {/* Loading Indicator */}
            {isLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm z-20">
                    <div className="w-12 h-12 rounded-full border-4 border-[#EDE3FF] border-t-[#7C3AED] animate-spin mb-3" />
                    <p className="text-white text-sm font-semibold tracking-wide">Connecting to stream...</p>
                </div>
            )}

            {/* Error or Offline Banner */}
            {playbackError && !isLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-t from-black via-black/90 to-black/80 z-20 text-center px-4">
                    <AlertCircle className="w-12 h-12 text-[#EF4444] mb-3 animate-pulse" />
                    <h3 className="text-white font-bold text-lg mb-1">{playbackError}</h3>
                    <p className="text-[#9B91A7] text-sm max-w-md mb-4">
                        The broadcaster is not currently transmitting on this path, or stream initialization is pending.
                    </p>
                    <button
                        onClick={() => {
                            setIsUsingDemoFallback(!isUsingDemoFallback);
                            loadStream(isUsingDemoFallback ? (qualities[selectedQuality] || demoStreamUrl) : demoStreamUrl);
                        }}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-primary text-white text-sm font-semibold shadow-lg hover:opacity-95 transition"
                    >
                        <RefreshCw className="w-4 h-4" />
                        {isUsingDemoFallback ? 'Retry Live Server' : 'Load Demo Test Stream'}
                    </button>
                </div>
            )}

            {/* Notice if viewing test stream */}
            {isUsingDemoFallback && !playbackError && (
                <div className="absolute top-4 left-4 z-20 px-3 py-1 bg-black/75 backdrop-blur-md rounded-lg text-xs font-semibold text-[#EDE3FF] border border-[#7C3AED]/40 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#A855F7] animate-ping" />
                    Playing Test Stream (MediaMTX Ingest Standby)
                </div>
            )}

            {/* Player Overlays & Controls Bar */}
            <div
                className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent p-4 z-30 transition-opacity duration-300 ${
                    showControls || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
            >
                <div className="flex items-center justify-between gap-3 text-white">
                    {/* Left Controls: Play/Pause, Volume */}
                    <div className="flex items-center gap-3">
                        <button
                            onClick={togglePlay}
                            className="p-2 rounded-lg hover:bg-white/20 transition text-white"
                            title={isPlaying ? 'Pause' : 'Play'}
                        >
                            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-white" />}
                        </button>

                        <div className="flex items-center gap-2 group/volume">
                            <button
                                onClick={toggleMute}
                                className="p-2 rounded-lg hover:bg-white/20 transition text-white"
                                title={isMuted ? 'Unmute' : 'Mute'}
                            >
                                {isMuted || volume === 0 ? (
                                    <VolumeX className="w-5 h-5 text-[#EF4444]" />
                                ) : (
                                    <Volume2 className="w-5 h-5" />
                                )}
                            </button>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.05"
                                value={isMuted ? 0 : volume}
                                onChange={handleVolumeChange}
                                className="w-20 h-1.5 bg-white/30 rounded-lg accent-[#7C3AED] cursor-pointer"
                            />
                        </div>

                        {/* LIVE Indicator */}
                        {isLive && (
                            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#EF4444] text-white text-xs font-bold uppercase tracking-wider ml-2 shadow-sm">
                                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                LIVE
                            </div>
                        )}
                    </div>

                    {/* Right Controls: Quality Selector, PiP, Fullscreen */}
                    <div className="flex items-center gap-2 relative">
                        {/* Quality Menu Button */}
                        <div className="relative">
                            <button
                                onClick={() => setShowQualityMenu(!showQualityMenu)}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold transition text-[#EDE3FF] border border-white/10"
                                title="Video Quality"
                            >
                                <Settings className="w-4 h-4 text-[#C084FC]" />
                                <span>{selectedQuality}</span>
                            </button>

                            {/* Quality Dropdown (Manual quality switching between 4 independent OBS streams) */}
                            {showQualityMenu && (
                                <div className="absolute bottom-11 right-0 w-44 bg-[#211533]/95 backdrop-blur-md border border-[#7C3AED]/40 rounded-xl shadow-2xl py-2 z-50 text-xs font-semibold animate-in fade-in zoom-in-95 duration-150">
                                    <div className="px-3 py-1 text-[11px] font-bold text-[#C084FC] uppercase tracking-wider border-b border-white/10 mb-1">
                                        OBS Stream Quality
                                    </div>
                                    {(['1080p', '720p', '480p', '360p'] as QualityKey[]).map((quality) => (
                                        <button
                                            key={quality}
                                            onClick={() => handleQualityChange(quality)}
                                            className={`w-full text-left px-3 py-1.5 flex items-center justify-between hover:bg-[#7C3AED]/30 transition ${
                                                selectedQuality === quality ? 'text-[#C084FC] font-extrabold bg-[#7C3AED]/20' : 'text-white'
                                            }`}
                                        >
                                            <span>{quality}</span>
                                            {selectedQuality === quality && (
                                                <span className="w-1.5 h-1.5 rounded-full bg-[#C084FC]" />
                                            )}
                                        </button>
                                    ))}
                                    <div className="px-3 pt-2 mt-1 border-t border-white/10 text-[10px] text-[#9B91A7] leading-tight font-normal">
                                        Manual OBS stream feed selector
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* PiP */}
                        {document.pictureInPictureEnabled && (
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
        </div>
    );
}
