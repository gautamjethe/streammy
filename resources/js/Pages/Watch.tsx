import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { PageProps, Channel, Stream, ChatMessage, Emote } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import VideoPlayer from '@/Components/VideoPlayer';
import { AdConfig } from '@/lib/ads';
import { confirmDialog } from '@/Components/ConfirmModal';
import LiveChat from '@/Components/LiveChat';
import { getEcho, joinChannel, leaveChannel } from '@/echo';
import StreamCard from '@/Components/StreamCard';
import FlashMessage from '@/Components/FlashMessage';
import StreamInteractionPanel from '@/Components/StreamInteractionPanel';
import FollowBell from '@/Components/FollowBell';
import CommunityLeaderboards from '@/Components/CommunityLeaderboards';
import EmbedCodeButton from '@/Components/EmbedCodeButton';
import { currentTrafficSource } from '@/lib/trafficSource';
import {
    Heart,
    Share2,
    Check,
    Eye,
    Radio,
    Clock,
    Tag,
    Shield,
    Users,
    ChevronDown,
    Square,
    Settings,
    Play,
} from 'lucide-react';

interface WatchProps {
    channel: Channel;
    stream: Stream | null;
    qualities: {
        '1080p': string;
        '720p': string;
        '480p': string;
        '360p': string;
    };
    demoStreamUrl?: string;
    isFollowing: boolean;
    isModerator: boolean;
    initialMessages: ChatMessage[];
    relatedStreams: Stream[];
    // Video ad rules from the admin panel (null = no ads for this viewer/stream)
    ads?: AdConfig | null;
    /** Go-live bell for this channel: true/false while following, null when not following */
    alertsEnabled?: boolean | null;
    /** The channel's custom chat emotes */
    emotes?: Emote[];
}

export default function Watch({
    channel,
    stream,
    qualities,
    isFollowing: initialFollowing,
    isModerator,
    initialMessages,
    relatedStreams,
    ads = null,
    alertsEnabled = null,
    emotes = [],
}: WatchProps) {
    const { auth, reverb } = usePage<PageProps>().props;
    const [isFollowing, setIsFollowing] = useState(initialFollowing);
    const [followersCount, setFollowersCount] = useState(channel.followers_count);
    const [copied, setCopied] = useState(false);
    const [currentViewers, setCurrentViewers] = useState(stream?.current_viewers ?? 0);
    const [bellOn, setBellOn] = useState<boolean | null>(alertsEnabled);
    // Bumped when the heartbeat earned channel points, so the points balance reloads
    const [pointsVersion, setPointsVersion] = useState(0);

    const isOwner = Boolean(
        auth?.user && (
            String(auth.user.id) === String(channel.user_id) ||
            ((auth.user as any).channel && String((auth.user as any).channel.id) === String(channel.id))
        )
    );

    // "Live" must describe THIS stream: the channel can be live with a different stream
    // while this page is an ended or upcoming one.
    const isStreamLive = stream ? Boolean(stream.is_live) : Boolean(channel.is_live);

    // Stream was created from the dashboard but OBS has not started broadcasting yet
    const isPending = Boolean(
        stream && !stream.is_live && !stream.is_scheduled && !stream.started_at && !stream.ended_at && !channel.is_live,
    );

    // Finished broadcast: show how many people watched in total instead of a live viewer count of 0
    const hasEnded = Boolean(stream && stream.ended_at && !stream.is_live);
    // Scheduled stream that hasn't gone live yet: viewers are "waiting", not watching
    const isWaiting = Boolean(stream?.is_scheduled && !isStreamLive);
    // Older streams may not have tracked total views; peak concurrent viewers is a safe lower bound
    const totalViews = Math.max(stream?.total_views ?? 0, stream?.peak_viewers ?? 0);
    const formatCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));

    const goLiveInFlight = useRef(false);
    const goLiveNow = () => {
        if (!stream || goLiveInFlight.current) return;
        goLiveInFlight.current = true;
        router.post(`/dashboard/streams/${stream.id}/start`, {}, {
            onFinish: () => {
                goLiveInFlight.current = false;
            },
        });
    };

    const formatDuration = (seconds?: number) => {
        if (!seconds) return '00:00';
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        if (h > 0) {
            return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        }
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const formatStreamDate = (dateString?: string) => {
        if (!dateString) return 'Nov 19, 2026';
        try {
            const d = new Date(dateString);
            return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        } catch {
            return 'Nov 19, 2026';
        }
    };

    // Heartbeat viewer tracking
    useEffect(() => {
        // Live streams and scheduled (waiting) streams both count viewers
        if (!stream || !(stream.is_live || stream.is_scheduled)) return;

        let sessionToken = localStorage.getItem('sp_viewer_token') || '';
        const source = currentTrafficSource();

        const sendHeartbeat = async () => {
            try {
                const res = await fetch(`/api/streams/${stream.id}/heartbeat`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Viewer-Session': sessionToken,
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    },
                    body: JSON.stringify({ session_token: sessionToken, source }),
                });

                if (res.ok) {
                    const data = await res.json();
                    if (data.session_token) {
                        sessionToken = data.session_token;
                        localStorage.setItem('sp_viewer_token', sessionToken);
                    }
                    if (typeof data.current_viewers === 'number') {
                        setCurrentViewers(data.current_viewers);
                    }
                    if (data.points_awarded > 0) {
                        setPointsVersion((v) => v + 1);
                    }
                }
            } catch (e) {
                // background heartbeat failure tolerated
            }
        };

        // Tell the server we left so the live viewer count drops immediately (sendBeacon survives page unload)
        const sendLeave = () => {
            if (!sessionToken || !navigator.sendBeacon) return;
            const body = new FormData();
            body.append('session_token', sessionToken);
            body.append('_token', document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '');
            navigator.sendBeacon(`/api/streams/${stream.id}/leave`, body);
        };

        sendHeartbeat();
        const interval = setInterval(sendHeartbeat, 30000); // Heartbeat every 30s
        window.addEventListener('pagehide', sendLeave);
        return () => {
            clearInterval(interval);
            window.removeEventListener('pagehide', sendLeave);
            sendLeave();
        };
    }, [stream?.id, stream?.is_live, stream?.is_scheduled]);

    // Live viewer count over Laravel Reverb (the 30s heartbeat above remains as the fallback)
    useEffect(() => {
        if (!stream) return;
        const echo = getEcho(reverb);
        if (!echo) return;

        const channelName = `stream.${stream.id}`;
        const room = joinChannel(echo, channelName).listen('.viewers.updated', (e: { current_viewers: number }) =>
            setCurrentViewers(e.current_viewers),
        );

        return () => {
            room.stopListening('.viewers.updated');
            leaveChannel(echo, channelName);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [stream?.id, reverb?.key, reverb?.host, reverb?.port, reverb?.scheme]);

    // Handle Follow / Unfollow
    const handleToggleFollow = async () => {
        if (!auth.user) {
            window.location.href = '/login';
            return;
        }

        try {
            const res = await fetch(`/channel/${channel.slug}/follow`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
            });

            if (res.ok) {
                const data = await res.json();
                setIsFollowing(data.following);
                setFollowersCount(data.followers_count);
                setBellOn(data.following ? data.notifications_enabled ?? true : null);
            }
        } catch (e) {
            console.error('Follow error', e);
        }
    };

    // Handle Share Stream
    const handleShare = () => {
        navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 3000);
    };

    return (
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans">
            <Head title={`${channel.name} - Live Stream`} />
            <Navbar />
            <FlashMessage />

            <div className="flex-1 flex flex-col lg:flex-row w-full max-w-[1920px] mx-auto">
                {/* Main Video & Details */}
                <div className="flex-1 p-4 lg:p-6 space-y-6 min-w-0">
                        {/* Video Player Surface */}
                        <div className="w-full lg:w-[92%] max-w-[1280px] mx-auto">
                            <VideoPlayer
                                qualities={qualities}
                                isLive={isStreamLive}
                                isPending={isPending}
                                onLiveDetected={isOwner && isPending ? goLiveNow : undefined}
                                isScheduled={Boolean(stream?.is_scheduled && !isStreamLive)}
                                scheduledFor={stream?.scheduled_for}
                                thumbnailUrl={stream?.thumbnail_url}
                                channelName={channel.name}
                                ads={ads}
                            />
                        </div>

                        {/* Streamer Profile and Primary Actions */}
                        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E9DDFB] p-4 sm:p-6 shadow-sm space-y-4">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="flex items-start gap-3 sm:gap-4">
                                    <Link href={`/channel/${channel.slug}`} className="relative shrink-0 flex flex-col items-center gap-1.5">
                                        <img
                                            src={channel.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80'}
                                            alt={channel.name}
                                            className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover ring-2 ring-[#7C3AED]"
                                        />
                                        {isStreamLive ? (
                                            <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 bg-[#EF4444] text-white text-[9px] font-extrabold uppercase rounded shadow-sm">
                                                LIVE
                                            </span>
                                        ) : stream?.is_scheduled ? (
                                            <span className="whitespace-nowrap px-1.5 py-0.5 bg-[#7C3AED] text-white text-[9px] font-extrabold uppercase rounded shadow-sm">
                                                UPCOMING
                                            </span>
                                        ) : null}
                                    </Link>

                                    <div className="space-y-1">
                                        <h1 className="text-lg sm:text-xl md:text-2xl font-extrabold text-[#211533] leading-tight">
                                            {stream?.title || channel.title || `${channel.name}'s Broadcast`}
                                        </h1>
                                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold text-[#746783]">
                                            <Link href={`/channel/${channel.slug}`} className="text-[#7C3AED] hover:underline font-bold text-xs sm:text-sm">
                                                {channel.name}
                                            </Link>
                                            {stream?.category && (
                                                <>
                                                    <span>•</span>
                                                    <Link href={`/category/${stream.category.slug}`} className="text-[#9333EA] hover:underline">
                                                        {stream.category.name}
                                                    </Link>
                                                </>
                                            )}
                                            <span>•</span>
                                            <span>{followersCount.toLocaleString()} followers</span>
                                            {stream?.is_scheduled && stream?.scheduled_for && !isStreamLive ? (
                                                <>
                                                    <span>•</span>
                                                    <span className="text-[#7C3AED] font-bold">
                                                        Scheduled for: {formatStreamDate(stream.scheduled_for)}
                                                    </span>
                                                </>
                                            ) : (
                                                <>
                                                    <span>•</span>
                                                    <span>
                                                        Started streaming: <span className="font-bold text-[#211533]">{formatStreamDate(stream?.started_at || stream?.created_at)}</span>
                                                    </span>
                                                </>
                                            )}
                                            {stream?.unique_id && (
                                                <>
                                                    <span>•</span>
                                                    <span className="px-2 py-0.5 rounded-lg bg-[#F5F0FF] border border-[#E9DDFB] text-[#7C3AED] font-mono text-[10px] sm:text-[11px] font-bold">
                                                        ID: {stream.unique_id}
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Follow, Share & Viewer Stats */}
                                <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0 pt-1 md:pt-0">
                                    {/* Viewer Count Pill with Eye Symbol matching design */}
                                    <div className="flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 bg-[#F5F0FF] border border-[#E9DDFB] rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-bold text-[#211533]">
                                        <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#A855F7]" strokeWidth={2.5} />
                                        {hasEnded ? (
                                            <span>{formatCount(totalViews)} {totalViews === 1 ? 'view' : 'views'}</span>
                                        ) : isWaiting ? (
                                            <span>{formatCount(currentViewers)} waiting</span>
                                        ) : (
                                            <span>{formatCount(currentViewers)} viewers</span>
                                        )}
                                    </div>

                                    {/* Share Button */}
                                    <button
                                        onClick={handleShare}
                                        className="flex items-center gap-1.5 px-3.5 py-1.5 sm:px-4 sm:py-2 bg-white border border-[#E9DDFB] hover:bg-[#F5F0FF] rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-bold text-[#746783] hover:text-[#7C3AED] transition shadow-sm"
                                    >
                                        {copied ? <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#16A34A]" /> : <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                                        <span>{copied ? 'Link Copied' : 'Share'}</span>
                                    </button>

                                    <EmbedCodeButton channelSlug={channel.slug} channelName={channel.name} />

                                    {/* Follow Button - only show if NOT owner */}
                                    {!isOwner ? (
                                        <button
                                            onClick={handleToggleFollow}
                                            className={`flex items-center gap-1.5 px-4 py-1.5 sm:px-5 sm:py-2 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-bold transition shadow-md ${
                                                isFollowing
                                                    ? 'bg-[#EDE3FF] text-[#7C3AED] border border-[#E9DDFB] hover:bg-[#E9DDFB]'
                                                    : 'bg-gradient-primary text-white shadow-[#7C3AED]/25 hover:opacity-95'
                                            }`}
                                        >
                                            <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isFollowing ? 'fill-[#7C3AED]' : ''}`} />
                                            <span>{isFollowing ? 'Following' : 'Follow'}</span>
                                        </button>
                                    ) : null}
                                    {!isOwner && isFollowing && bellOn !== null && (
                                        <FollowBell channelSlug={channel.slug} enabled={bellOn} onChange={setBellOn} />
                                    )}
                                    {isOwner && (
                                        <Link
                                            href="/dashboard/create-stream"
                                            className="flex items-center gap-1.5 px-4 py-1.5 sm:px-5 sm:py-2 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-bold bg-[#FAF8FF] border border-[#E9DDFB] text-[#7C3AED] hover:bg-[#EDE3FF] transition shadow-sm"
                                        >
                                            <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                            <span>Manage Stream</span>
                                        </Link>
                                    )}

                                    {/* Broadcaster: stream created but not live yet -> Go Live / Cancel */}
                                    {isOwner && isPending && (
                                        <>
                                            <button
                                                onClick={goLiveNow}
                                                className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-extrabold shadow-md shadow-purple-500/25 transition hover:scale-105"
                                            >
                                                <Play className="w-3.5 h-3.5 fill-white" />
                                                <span>Go Live Now</span>
                                            </button>
                                            <button
                                                onClick={async () => {
                                                    if (await confirmDialog({
                                                        title: 'Cancel this stream?',
                                                        message: 'It has not gone live yet. The stream will be removed.',
                                                        confirmText: 'Cancel Stream',
                                                        cancelText: 'Keep It',
                                                        variant: 'danger',
                                                    })) {
                                                        router.post('/dashboard/stream/end');
                                                    }
                                                }}
                                                className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-white border border-[#EF4444]/40 hover:bg-red-50 text-[#EF4444] text-xs font-extrabold transition"
                                            >
                                                <Square className="w-3.5 h-3.5" />
                                                <span>Cancel Stream</span>
                                            </button>
                                        </>
                                    )}

                                    {/* Broadcaster End Stream Button */}
                                    {isOwner && isStreamLive && (
                                        <button
                                            onClick={async () => {
                                                if (await confirmDialog({
                                                    title: 'End your live stream?',
                                                    message: 'Your broadcast will stop and viewers will be disconnected.',
                                                    confirmText: 'End Stream',
                                                    cancelText: 'Keep Streaming',
                                                    variant: 'danger',
                                                })) {
                                                    router.post('/dashboard/stream/end');
                                                }
                                            }}
                                            className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-extrabold shadow-md shadow-red-500/25 transition hover:scale-105"
                                        >
                                            <Square className="w-3.5 h-3.5 fill-white" />
                                            <span>End Stream</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Stream Tags */}
                            {stream?.tags && stream.tags.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#F5F0FF]">
                                    <Tag className="w-3.5 h-3.5 text-[#9B91A7] mr-1" />
                                    {stream.tags.map((tag, idx) => (
                                        <Link
                                            key={idx}
                                            href={`/browse?tag=${encodeURIComponent(tag)}`}
                                            className="px-2.5 py-0.5 text-xs font-semibold rounded-lg bg-[#FAF8FF] text-[#7C3AED] border border-[#E9DDFB] hover:bg-[#EDE3FF] transition"
                                        >
                                            {tag}
                                        </Link>
                                    ))}
                                </div>
                            )}

                            {/* Stream description */}
                            {stream && (
                                <div className="pt-2 text-xs text-[#746783] leading-relaxed">
                                    <p className="font-bold text-[#211533] mb-1">About this stream</p>
                                    <p className="whitespace-pre-line">{stream.description?.trim() || 'No description provided.'}</p>
                                </div>
                            )}

                            {/* About Broadcaster */}
                            {channel.description && (
                                <div className="pt-2 text-xs text-[#746783] leading-relaxed">
                                    <p className="font-bold text-[#211533] mb-1">About {channel.name}</p>
                                    <p>{channel.description}</p>
                                </div>
                            )}
                        </div>

                        {/* Top chatters & points leaderboard */}
                        {stream && <CommunityLeaderboards streamId={stream.id} isLive={isStreamLive} />}

                        {/* Related Live Streams */}
                        {relatedStreams.length > 0 && (
                            <section className="space-y-4 pt-4">
                                <h3 className="text-lg font-extrabold text-[#211533]">You might also like</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {relatedStreams.map((rStream) => (
                                        <StreamCard key={rStream.id} stream={rStream} />
                                    ))}
                                </div>
                            </section>
                        )}
                    </div>

                    {/* Right: Live Chat Box (sticky on desktop) */}
                    <div className="w-full lg:w-80 xl:w-96 p-4 lg:p-6 lg:pl-0 shrink-0">
                        <div className="lg:sticky lg:top-20 flex flex-col gap-3 lg:h-[calc(100vh-6rem)]">
                            {stream && (
                                <div className="shrink-0 max-h-[45vh] overflow-y-auto">
                                    <StreamInteractionPanel streamId={stream.id} isLive={isStreamLive} pointsVersion={pointsVersion} />
                                </div>
                            )}
                            <div className="h-[550px] lg:h-auto lg:flex-1 min-h-[320px]">
                                {stream && (
                                    <LiveChat
                                        streamId={stream.id}
                                        channel={channel}
                                        initialMessages={initialMessages}
                                        isModerator={isModerator}
                                        isEnded={hasEnded}
                                        emotes={emotes}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Global Footer */}
                <Footer />
            </div>
    );
}
