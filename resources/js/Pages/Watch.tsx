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
    Clock,
    Users,
    Square,
    Settings,
    Play,
    BadgeCheck,
} from 'lucide-react';

// Live uptime (h:mm:ss), ticking every second
function Uptime({ since }: { since: string }) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, []);
    const secs = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const sec = secs % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return <span className="tabular-nums">{h}:{pad(m)}:{pad(sec)}</span>;
}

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
        <div className="min-h-screen bg-[#0A0B0F] text-[#ECEEF3] flex flex-col font-sans">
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

                        {/* Channel row */}
                        <div className="w-full lg:w-[92%] max-w-[1280px] mx-auto space-y-5">
                            <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
                                <div className="flex items-start gap-3.5 min-w-0">
                                    <Link href={`/channel/${channel.slug}`} className="relative shrink-0">
                                        {channel.avatar_url ? (
                                            <img
                                                src={channel.avatar_url}
                                                alt={channel.name}
                                                className={`w-14 h-14 rounded-full object-cover ${isStreamLive ? 'ring-2 ring-[#DC2626] ring-offset-2 ring-offset-[#0A0B0F]' : 'border border-[#2A2F3C]'}`}
                                            />
                                        ) : (
                                            <span className={`w-14 h-14 rounded-full bg-[#2A2140] text-[#C4B5FD] text-lg font-bold flex items-center justify-center ${isStreamLive ? 'ring-2 ring-[#DC2626] ring-offset-2 ring-offset-[#0A0B0F]' : ''}`}>
                                                {channel.name.charAt(0).toUpperCase()}
                                            </span>
                                        )}
                                        {isStreamLive ? (
                                            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-px bg-[#DC2626] text-white text-[9px] font-bold uppercase tracking-wide rounded">
                                                Live
                                            </span>
                                        ) : stream?.is_scheduled ? (
                                            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-px bg-[#7C3AED] text-white text-[9px] font-bold uppercase tracking-wide rounded">
                                                Upcoming
                                            </span>
                                        ) : null}
                                    </Link>

                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <Link href={`/channel/${channel.slug}`} className="text-base font-semibold text-[#ECEEF3] hover:text-[#A78BFA] transition">
                                                {channel.name}
                                            </Link>
                                            {channel.is_verified && <BadgeCheck className="w-4 h-4 text-[#A78BFA]" aria-label="Verified" />}
                                            <span className="text-xs text-[#8A91A3]">· {followersCount.toLocaleString()} {followersCount === 1 ? 'follower' : 'followers'}</span>
                                        </div>
                                        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#ECEEF3] leading-snug">
                                            {stream?.title || channel.title || `${channel.name}'s Broadcast`}
                                        </h1>
                                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                            {stream?.category && (
                                                <Link href={`/category/${stream.category.slug}`} className="text-sm font-medium text-[#A78BFA] hover:text-[#C4B5FD] mr-1">
                                                    {stream.category.name}
                                                </Link>
                                            )}
                                            {stream?.tags?.map((tag, idx) => (
                                                <Link
                                                    key={idx}
                                                    href={`/browse?tag=${encodeURIComponent(tag)}`}
                                                    className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-[#181B23] text-[#9AA1B2] border border-[#232733] hover:text-[#ECEEF3] hover:border-[#2A2F3C] transition"
                                                >
                                                    {tag}
                                                </Link>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-col items-start xl:items-end gap-2.5 shrink-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        {!isOwner ? (
                                            <button
                                                onClick={handleToggleFollow}
                                                aria-pressed={isFollowing}
                                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition ${
                                                    isFollowing
                                                        ? 'bg-[#2A2140] text-[#C4B5FD] border border-[#7C3AED]/50 hover:bg-[#33284D]'
                                                        : 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white'
                                                }`}
                                            >
                                                <Heart className={`w-4 h-4 ${isFollowing ? 'fill-[#C4B5FD]' : ''}`} />
                                                <span>{isFollowing ? 'Following' : 'Follow'}</span>
                                            </button>
                                        ) : null}
                                        {!isOwner && isFollowing && bellOn !== null && (
                                            <FollowBell channelSlug={channel.slug} enabled={bellOn} onChange={setBellOn} />
                                        )}
                                        {isOwner && (
                                            <Link href="/dashboard/create-stream" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition bg-[#181B23] border border-[#2A2F3C] text-[#ECEEF3] hover:bg-[#1C1F28]">
                                                <Settings className="w-4 h-4" />
                                                <span>Manage stream</span>
                                            </Link>
                                        )}
                                        {isOwner && isPending && (
                                            <>
                                                <button onClick={goLiveNow} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition bg-[#7C3AED] hover:bg-[#6D28D9] text-white">
                                                    <Play className="w-4 h-4 fill-white" />
                                                    <span>Go live now</span>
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
                                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition bg-[#181B23] border border-[#DC2626]/40 hover:bg-[#2A1215] text-[#F87171]"
                                                >
                                                    <Square className="w-4 h-4" />
                                                    <span>Cancel stream</span>
                                                </button>
                                            </>
                                        )}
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
                                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition bg-[#DC2626] hover:bg-[#B91C1C] text-white"
                                            >
                                                <Square className="w-4 h-4 fill-white" />
                                                <span>End stream</span>
                                            </button>
                                        )}
                                        <button onClick={handleShare} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition bg-[#181B23] border border-[#2A2F3C] text-[#ECEEF3] hover:bg-[#1C1F28]">
                                            {copied ? <Check className="w-4 h-4 text-[#4ADE80]" /> : <Share2 className="w-4 h-4" />}
                                            <span>{copied ? 'Link copied' : 'Share'}</span>
                                        </button>
                                        <EmbedCodeButton channelSlug={channel.slug} channelName={channel.name} />
                                    </div>

                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                                        {hasEnded ? (
                                            <span className="flex items-center gap-1.5 text-[#9AA1B2]">
                                                <Eye className="w-4 h-4" />
                                                {formatCount(totalViews)} {totalViews === 1 ? 'view' : 'views'}
                                            </span>
                                        ) : isWaiting ? (
                                            <span className="flex items-center gap-1.5 text-[#9AA1B2]">
                                                <Users className="w-4 h-4" />
                                                {formatCount(currentViewers)} waiting
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-1.5 font-semibold text-[#F87171]">
                                                <Users className="w-4 h-4" />
                                                {formatCount(currentViewers)} {currentViewers === 1 ? 'viewer' : 'viewers'}
                                            </span>
                                        )}
                                        {stream?.is_scheduled && stream?.scheduled_for && !isStreamLive ? (
                                            <span className="flex items-center gap-1.5 text-[#9AA1B2]">
                                                <Clock className="w-4 h-4" />
                                                Starts {formatStreamDate(stream.scheduled_for)}
                                            </span>
                                        ) : (stream?.started_at || stream?.created_at) ? (
                                            <span className="flex items-center gap-1.5 text-[#9AA1B2]" title={`Started ${formatStreamDate(stream?.started_at || stream?.created_at)}`}>
                                                <Clock className="w-4 h-4" />
                                                {isStreamLive && stream?.started_at ? <Uptime since={stream.started_at} /> : <>Started {formatStreamDate(stream?.started_at || stream?.created_at)}</>}
                                            </span>
                                        ) : null}
                                    </div>
                                </div>
                            </div>

                            {/* About cards */}
                            {stream && (
                                <div className={`grid grid-cols-1 ${channel.description ? 'md:grid-cols-2' : ''} gap-4`}>
                                    <div className="rounded-xl border border-[#232733] bg-[#12141A] p-5">
                                        <h2 className="text-sm font-semibold text-[#ECEEF3]">About this stream</h2>
                                        <p className="mt-2 text-sm text-[#9AA1B2] leading-relaxed whitespace-pre-line">
                                            {stream.description?.trim() || 'No description provided.'}
                                        </p>
                                        {stream.unique_id && (
                                            <p className="mt-3 text-xs text-[#8A91A3]">
                                                Stream ID <span className="font-mono text-[#9AA1B2]">{stream.unique_id}</span>
                                            </p>
                                        )}
                                    </div>
                                    {channel.description && (
                                        <div className="rounded-xl border border-[#232733] bg-[#12141A] p-5">
                                            <h2 className="text-sm font-semibold text-[#ECEEF3]">About {channel.name}</h2>
                                            <p className="mt-2 text-sm text-[#9AA1B2] leading-relaxed">{channel.description}</p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Top chatters & points leaderboard */}
                        {stream && (
                            <div className="w-full lg:w-[92%] max-w-[1280px] mx-auto">
                                <CommunityLeaderboards streamId={stream.id} isLive={isStreamLive} />
                            </div>
                        )}

                        {/* Related Live Streams */}
                        {relatedStreams.length > 0 && (
                            <section className="w-full lg:w-[92%] max-w-[1280px] mx-auto space-y-4 pt-2">
                                <h2 className="text-lg font-semibold tracking-tight text-[#ECEEF3]">You might also like</h2>
                                <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-x-4 gap-y-6">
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
